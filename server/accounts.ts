// Everything that reads or writes an account document (specs/005-user-accounts/data-model.md).
import type { MyEvent } from "../src/domain/api.js";
import { newSecret } from "../src/share/links.js";
import { accountDocKey, accountExpiry, addEventHint, addSession, dropSession, findSession, isAccountDoc, isClosing, newAccount, touchSession, type AccountDoc } from "./accountDoc.js";
import { eventKey, readEventDoc, type EventDoc } from "./eventDoc.js";
import { releaseAccount } from "./ops.js";
import { accountKey, hashToken } from "./secrets.js";
import { readSession } from "./session.js";
import type { Store } from "./store/store.js";

export interface AccountDeps {
  store: Store;
  authSecret: string;
}

/** A signed-in caller. `raw` and `doc` follow every write made through `update`. */
export interface Caller {
  email: string;
  secret: string;
  sessionHash: string;
  key: string;
  raw: string;
  doc: AccountDoc;
}

const ATTEMPTS = 5;
/** A hint is written before the event it points to, so a new one may be right although the event is not there yet. */
const HINT_GRACE_MS = 10 * 60_000;

function parse(raw: string): AccountDoc {
  const doc: unknown = JSON.parse(raw);
  if (!isAccountDoc(doc)) throw new Error("unreadable account");
  return doc;
}

/** The caller behind the cookie, or null when signed out. */
export async function authenticate({ store, authSecret }: AccountDeps, headers: Headers, nowIso: string): Promise<Caller | null> {
  const session = readSession(headers);
  if (!session) return null;
  const key = accountDocKey(await accountKey(authSecret, session.email));
  const sessionHash = await hashToken(session.secret);
  const raw = await store.get(key);
  if (raw === null) return null;
  const doc = parse(raw);
  return findSession(doc, sessionHash, nowIso) ? { ...session, sessionHash, key, raw, doc } : null;
}

type Updated = "ok" | "unchanged" | "signed-out" | "busy";

/** Change the caller's account with compare-and-set, starting again from the stored one when it moved on. */
async function update(store: Store, caller: Caller, nowIso: string, change: (doc: AccountDoc) => AccountDoc | null): Promise<Updated> {
  for (let i = 0; i < ATTEMPTS; i++) {
    const changed = change(caller.doc);
    if (!changed) return "unchanged";
    const doc = { ...changed, rev: caller.doc.rev + 1 };
    const raw = JSON.stringify(doc);
    if ((await store.compareAndSet(caller.key, caller.raw, raw, accountExpiry(doc))) === "ok") {
      Object.assign(caller, { raw, doc });
      return "ok";
    }
    const current = await store.get(caller.key);
    if (current === null) return "signed-out";
    Object.assign(caller, { raw: current, doc: parse(current) });
    if (!findSession(caller.doc, caller.sessionHash, nowIso)) return "signed-out";
  }
  return "busy";
}

/** Keep a session alive while it is used, at most one write a day. True when the cookie must be renewed too. */
export const touch = async (store: Store, caller: Caller, nowIso: string): Promise<boolean> =>
  (await update(store, caller, nowIso, (doc) => touchSession(doc, caller.sessionHash, nowIso))) === "ok";

/** Start a session, creating the account on first use. Returns the secret for the cookie, or null when busy. */
export async function openSession({ store, authSecret }: AccountDeps, email: string, nowIso: string): Promise<string | null> {
  const key = accountDocKey(await accountKey(authSecret, email));
  const secret = newSecret();
  const hash = await hashToken(secret);
  for (let i = 0; i < ATTEMPTS; i++) {
    const raw = await store.get(key);
    if (raw === null) {
      const doc = addSession(newAccount(newSecret(), nowIso), hash, nowIso);
      if (await store.createIfAbsent(key, JSON.stringify(doc), accountExpiry(doc))) return secret;
      continue;
    }
    const before = parse(raw);
    const doc = { ...addSession(before, hash, nowIso), rev: before.rev + 1 };
    if ((await store.compareAndSet(key, raw, JSON.stringify(doc), accountExpiry(doc))) === "ok") return secret;
  }
  return null;
}

export const closeSession = (store: Store, caller: Caller, nowIso: string): Promise<Updated> =>
  update(store, caller, nowIso, (doc) => dropSession(doc, caller.sessionHash));

/** Make sure "My events" can find this event. Called before the event gives the account a role (research R3). */
export async function rememberEvent(store: Store, caller: Caller, eventId: string, expiresAt: string, nowIso: string): Promise<Updated | "full"> {
  const add = async (): Promise<Updated | "full"> => {
    let refused: "full" | "signed-out" | null = null;
    const done = await update(store, caller, nowIso, (doc) => {
      const hint = addEventHint(doc, eventId, expiresAt, nowIso);
      refused = isClosing(doc, nowIso) ? "signed-out" : hint.kind === "full" ? "full" : null;
      return refused === null && hint.kind === "changed" ? hint.doc : null;
    });
    return refused ?? done;
  };
  const done = await add();
  if (done !== "full") return done;
  await listEvents(store, caller, nowIso); // lets go of events that are over
  return add();
}

/**
 * Asked right after an event gave the account a role. False when the account was deleted meanwhile, and
 * then the role has to be taken back: a deletion only looks at the events listed when it began.
 */
export async function stillThere(store: Store, caller: Caller, nowIso: string): Promise<boolean> {
  const raw = await store.get(caller.key);
  const doc = raw === null ? null : parse(raw);
  return doc !== null && doc.id === caller.doc.id && !isClosing(doc, nowIso);
}

function tryRead(raw: string): EventDoc | null {
  try {
    return readEventDoc(raw);
  } catch {
    return null;
  }
}

/** The caller's events, newest first. The events decide the roles; hints that no longer hold are dropped. */
export async function listEvents(store: Store, caller: Caller, nowIso: string): Promise<MyEvent[]> {
  const hints = caller.doc.events;
  const raws = await store.getMany(hints.map((h) => eventKey(h.eventId)));
  const list: MyEvent[] = [];
  const stale = new Set<string>();
  /** Where the organizer has moved the event since: the account must live as long as its events (FR-044). */
  const ends = new Map<string, string>();
  hints.forEach((hint, i) => {
    const raw = raws[i] ?? null;
    const doc = raw === null ? null : tryRead(raw);
    if (raw !== null && doc === null) return; // unreadable: say nothing about it, and keep the hint
    const organizer = doc?.ownerId === caller.doc.id;
    const participant = doc?.participants.some((p) => p.accountId === caller.doc.id) ?? false;
    if (doc && (organizer || participant)) {
      list.push({ eventId: hint.eventId, name: doc.details.name, exchangeDate: doc.details.exchangeDate, organizer, participant });
      if (doc.expiresAt !== hint.expiresAt) ends.set(hint.eventId, doc.expiresAt);
    } else if (Date.parse(nowIso) - Date.parse(hint.addedAt) > HINT_GRACE_MS) {
      stale.add(hint.eventId);
    }
  });
  if (stale.size || ends.size) {
    await update(store, caller, nowIso, (doc) => ({
      ...doc,
      events: doc.events.filter((e) => !stale.has(e.eventId)).map((e) => ({ ...e, expiresAt: ends.get(e.eventId) ?? e.expiresAt })),
    }));
  }
  return list;
}

type Left = "ok" | "busy" | "unnamed";

/** Take the account out of one event: delete it if they organize it, otherwise let go of their name. */
async function leaveEvent(store: Store, accountId: string, eventId: string, named: ReadonlySet<string>): Promise<Left> {
  const key = eventKey(eventId);
  for (let i = 0; i < ATTEMPTS; i++) {
    const raw = await store.get(key);
    const doc = raw === null ? null : tryRead(raw);
    if (raw === null || doc === null) return "ok";
    if (doc.ownerId === accountId) {
      if (!named.has(eventId)) return "unnamed";
      await store.delete(key);
      return "ok";
    }
    const released = releaseAccount(doc, accountId).doc;
    if (!released) return "ok";
    if ((await store.compareAndSet(key, raw, JSON.stringify({ ...released, rev: doc.rev + 1 }), null)) !== "conflict") return "ok";
  }
  return "busy";
}

/**
 * Delete the account and everything it owns (FR-043). `named` are the events the person was told would be
 * deleted; with any other one in the list nothing happens ("unnamed"). Stopping half-way is safe: this
 * session can do it again.
 */
export async function deleteAccount(store: Store, caller: Caller, named: ReadonlySet<string>, nowIso: string): Promise<Left> {
  if ((await listEvents(store, caller, nowIso)).some((e) => e.organizer && !named.has(e.eventId))) return "unnamed";
  // From here on the account takes no new roles, so the list is complete, and other devices are out.
  const closing = await update(store, caller, nowIso, (doc) => ({ ...doc, closingAt: nowIso, sessions: doc.sessions.filter((s) => s.hash === caller.sessionHash) }));
  if (closing === "signed-out") return "ok";
  if (closing === "busy") return "busy";
  for (const { eventId } of caller.doc.events) {
    const left = await leaveEvent(store, caller.doc.id, eventId, named);
    if (left === "ok") continue;
    await update(store, caller, nowIso, ({ closingAt: _, ...doc }) => doc);
    return left;
  }
  await store.delete(caller.key);
  return "ok";
}
