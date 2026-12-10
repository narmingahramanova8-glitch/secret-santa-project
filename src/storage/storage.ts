import type { AppState } from "../domain/types";
import { isStoredStateV2, SCHEMA_VERSION, type StoredStateV2 } from "./schema";

/** The key keeps its "v1" suffix in every schema version; the version lives in schemaVersion. */
export const STORAGE_KEY = "secret-santa:v1";
export const PROBE_KEY = "secret-santa:probe";

export type LoadResult =
  | { kind: "empty" }
  | { kind: "ok"; state: AppState }
  | { kind: "corrupt"; raw: string }
  | { kind: "future"; raw: string }
  | { kind: "unavailable" };

/** Step n → n+1, applied in order on load (contracts/storage-schema.md › Migration). */
export const migrations: Record<number, (doc: Record<string, unknown>) => Record<string, unknown>> = {
  /** 1 → 2: add sent markers (FR-023a). */
  1: (doc) => {
    const draw = doc.draw;
    const next = typeof draw === "object" && draw !== null && !Array.isArray(draw) ? { ...draw, sent: [] } : draw;
    return { ...doc, schemaVersion: 2, draw: next };
  },
};

export function migrate(doc: Record<string, unknown>, target = SCHEMA_VERSION): Record<string, unknown> {
  let current = doc;
  let version = Number(current.schemaVersion);
  while (version < target) {
    const step = migrations[version];
    if (!step) throw new Error(`No migration from version ${version}`);
    current = step(current);
    version = Number(current.schemaVersion);
  }
  return current;
}

/** Can we read and write? Writes and removes a probe key. */
export function probe(storage: Storage | undefined): boolean {
  try {
    if (!storage) return false;
    storage.setItem(PROBE_KEY, "1");
    storage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function load(storage: Storage | undefined): LoadResult {
  let raw: string | null;
  try {
    if (!storage) return { kind: "unavailable" };
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { kind: "unavailable" };
  }
  if (raw === null) return { kind: "empty" };

  let doc: unknown;
  try {
    doc = JSON.parse(raw);
  } catch {
    return { kind: "corrupt", raw };
  }
  if (typeof doc !== "object" || doc === null || Array.isArray(doc)) return { kind: "corrupt", raw };
  const version = (doc as Record<string, unknown>).schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return { kind: "corrupt", raw };
  if (version > SCHEMA_VERSION) return { kind: "future", raw };

  let migrated: unknown;
  try {
    migrated = migrate(doc as Record<string, unknown>);
  } catch {
    return { kind: "corrupt", raw };
  }
  if (!isStoredStateV2(migrated)) return { kind: "corrupt", raw };
  const { schemaVersion: _v, ...state } = migrated;
  return { kind: "ok", state };
}

/** Returns false when the write failed (quota, disabled storage). */
export function save(storage: Storage | undefined, state: AppState): boolean {
  try {
    if (!storage) return false;
    const doc: StoredStateV2 = { schemaVersion: SCHEMA_VERSION, ...state };
    storage.setItem(STORAGE_KEY, JSON.stringify(doc));
    return true;
  } catch {
    return false;
  }
}

export function clear(storage: Storage | undefined): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // nothing to clear
  }
}

/** Calls back when another tab changes the saved event. Returns an unsubscribe function. */
export function subscribeToOtherTabs(onChange: () => void): () => void {
  const handler = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

export function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
