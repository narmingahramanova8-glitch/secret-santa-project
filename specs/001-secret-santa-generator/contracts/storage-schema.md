# Contract: Persisted State

Covers FR-030, FR-031, FR-034 and Principle VI. Research: R5. Field rules: [data-model.md](../data-model.md).

## Key

`localStorage["secret-santa:v1"]`: the only persistent key (the startup availability probe
writes and immediately removes `secret-santa:probe`). The stand-alone reveal page (`#/r/...`)
never touches either.

The key name keeps its `v1` suffix in every schema version: it is a namespace, and the document
version lives in `schemaVersion` (research R12).

## Document (schemaVersion 2, current)

Same as version 1 below, plus `draw.sent`:

```ts
type StoredStateV2 = Omit<StoredStateV1, "schemaVersion" | "draw"> & {
  schemaVersion: 2;
  draw: null | (NonNullable<StoredStateV1["draw"]> & {
    sent: string[];                      // participant ids, FR-023a
  });
};
```

`sent` must be an array of distinct ids of current participants, like `viewed`; anything else
makes the document `corrupt`.

## Document (schemaVersion 1)

```ts
type StoredStateV1 = {
  schemaVersion: 1;
  event: {
    name: string;
    exchangeDate: string | null;   // YYYY-MM-DD
    budget: string;
    exclusionsEnabled: boolean;
    createdAt: string;             // ISO timestamp
  };
  participants: { id: string; name: string; email: string; wishlist: string }[];
  exclusions: { id: string; a: string; b: string }[];
  draw: null | {
    assignments: Record<string, string>; // giverId → recipientId
    createdAt: string;
    viewed: string[];                    // participant ids
  };
};
```

An absent key means "no event yet" → empty setup screen.

## Load outcomes

| Outcome | Condition | UI |
|---------|-----------|----|
| `empty` | key absent | Empty setup |
| `ok` | parsed, valid, version known (after migration) | Restore state |
| `corrupt` | JSON parse fails or shape invalid, including a draw that is not a valid bijection over current participants, has a self-draw (FR-012), or pairs two people in a rule while `exclusionsEnabled` is true (FR-013). Rules are not checked when `exclusionsEnabled` is false. | Recovery screen: "Your saved event couldn't be read." + "Copy saved data" + "Start fresh" (confirmation, then clears key) |
| `future` | `schemaVersion` greater than supported | Recovery screen: "Saved by a newer version of the app. Open it in that version, or start fresh." + "Copy saved data" + "Start fresh" (confirmation) |
| `unavailable` | storage access throws | Banner: "Your browser isn't saving data — don't refresh." App works in memory |

## Migration

`migrations: Record<number, (doc) => doc>` steps from version n to n+1; load applies them in
order up to the current version, then validates.

| Step | Change |
|------|--------|
| 1 → 2 | If `draw` is not null, add `draw.sent = []`. Set `schemaVersion: 2`. Nothing else changes. |

Saves always write the current version (2). A version-1 document is upgraded in memory on load
and written back as version 2 on the next save.

## Save

Write the whole document after every state change. A failed write moves the app to the
`unavailable` banner state; the app does not crash.

## Cross-tab

On `storage` events for the key, reload and re-validate immediately. Any open reveal or dialog
in this tab is closed (spec edge case "Two tabs").
