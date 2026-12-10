# Contract: Intro Marker Storage

Module: `src/storage/intro.ts` (pure; takes the `Storage` to use, like `src/storage/storage.ts`).

## Key and values

| Key | Value written | Read as "seen" when |
|---|---|---|
| `secret-santa:intro:v1` | `"seen"` | the stored value is exactly `"seen"` |

The key is independent of `secret-santa:v1`. A future change to what the marker means uses a new
suffix (`:v2`); old keys are then ignored, which simply shows the intro once more.

## Functions

```ts
export const INTRO_KEY = "secret-santa:intro:v1";

/** True only if storage is readable and holds exactly "seen". Never throws. */
export function hasSeenIntro(storage: Storage | undefined): boolean;

/** Writes "seen". Returns false if storage is missing or the write throws. Never throws. */
export function markIntroSeen(storage: Storage | undefined): boolean;
```

## Rules (each is a unit test)

1. Empty storage → `hasSeenIntro` is `false`.
2. After `markIntroSeen` → `hasSeenIntro` is `true`, and only `INTRO_KEY` was written.
3. A value other than `"seen"` (for example `"1"` or `"true"`) → `false`.
4. `undefined` storage, or a storage whose `getItem` throws → `false`, no exception.
5. A storage whose `setItem` throws → `markIntroSeen` returns `false`, no exception.
6. `markIntroSeen` never reads, writes or removes `secret-santa:v1`; an existing event document
   is byte-for-byte unchanged.
7. `clear()` from `src/storage/storage.ts` (used by "Start fresh") leaves `INTRO_KEY` in place.
