// The only storage the server uses (research R2, R3). Values are whole JSON documents.

export type CasResult = "ok" | "conflict" | "missing";

export interface Store {
  get(key: string): Promise<string | null>;
  /** The values in the order of the keys, null for what is missing. */
  getMany(keys: string[]): Promise<(string | null)[]>;
  /** Write only if the key is absent; expire at a Unix time in seconds. */
  createIfAbsent(key: string, value: string, expireAtSec: number): Promise<boolean>;
  /** Replace only if the stored value is still `expected`. Keeps the expiry unless one is given. */
  compareAndSet(key: string, expected: string, value: string, expireAtSec: number | null): Promise<CasResult>;
  delete(key: string): Promise<void>;
  /** Count calls in a fixed window that starts at the first call. */
  incrWindow(key: string, windowSeconds: number): Promise<number>;
  /** Take one count back, if its window is still open. */
  decrWindow(key: string): Promise<void>;
}
