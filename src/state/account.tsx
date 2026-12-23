// Who is signed in (specs/005-user-accounts). The session is an HttpOnly cookie, so the server is the
// only one that knows; this keeps its last answer for every screen.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ClientErrorCode, MyEvent } from "../domain/api";
import { api } from "../net/api";
import { dropRole, leftoverRoles, roleIsSettled } from "../storage/deviceEvents";
import { useDevice } from "./device";

export type AccountState =
  | { status: "loading" }
  | { status: "failed"; error: ClientErrorCode }
  | { status: "signed-out" }
  | { status: "signed-in"; email: string; events: MyEvent[] };

interface AccountApi {
  account: AccountState;
  /** Ask the server again, keeping what is on screen meanwhile. Resolves to the answer. */
  reload: () => Promise<AccountState["status"]>;
  /** Ask the server again, clearing the screen first: whoever it was for is not signed in any more. */
  restart: () => Promise<AccountState["status"]>;
}

const AccountContext = createContext<AccountApi | null>(null);

/**
 * Who is signed in, told to the other tabs whenever it changes, because they share the cookie. Where this is
 * missing they find out at their next request.
 */
const tabs = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("secret-santa:account");

export function AccountProvider({ children }: { children: ReactNode }) {
  const { state: device, update } = useDevice();
  const [account, setAccount] = useState<AccountState>({ status: "loading" });
  const deviceRef = useRef(device);
  deviceRef.current = device;
  // Only the newest answer counts: an older one can be about someone who has signed out since.
  const turn = useRef(0);
  /** The last answer: an address, null for signed out, undefined before the first one. */
  const known = useRef<string | null | undefined>(undefined);

  const reload = useCallback(async () => {
    const mine = ++turn.current;
    let res = await api.call("getAccount", {});
    if (res.ok && mine === turn.current) {
      api.actAs(res.value.email);
      // Roles this device holds from feature 004 move to the account by themselves (FR-050).
      let moved = 0;
      for (const { eventId, role, token } of leftoverRoles(deviceRef.current)) {
        const done = await api.call("adopt", role === "organizer" ? { eventId, organizerToken: token } : { eventId, token });
        if (done.ok) moved++;
        if (roleIsSettled(done.ok ? null : done.error)) update((s) => dropRole(s, eventId, role));
      }
      if (moved) res = await api.call("getAccount", {});
    }
    const next: AccountState = res.ok
      ? { status: "signed-in", ...res.value }
      : res.error === "signed-out"
        ? { status: "signed-out" }
        : { status: "failed", error: res.error };
    if (mine === turn.current) {
      if (next.status !== "failed") {
        const email = next.status === "signed-in" ? next.email : null;
        api.actAs(email);
        if (email !== known.current) tabs?.postMessage(email);
        known.current = email;
      }
      // A failed refresh keeps what is already on screen; only a first load has nothing to keep.
      setAccount((now) => (next.status === "failed" && now.status === "signed-in" ? now : next));
    }
    return next.status;
  }, [update]);

  const restart = useCallback(() => {
    api.actAs(null);
    setAccount({ status: "loading" });
    return reload();
  }, [reload]);

  useEffect(() => {
    void reload();
  }, [reload]);
  // Signed out elsewhere, someone else signed in, deleted, or 90 days unused: any call can find out.
  useEffect(() => api.onSignedOut(() => void restart()), [restart]);
  useEffect(() => {
    const onChange = (e: MessageEvent) => {
      if (e.data !== known.current) void restart();
    };
    tabs?.addEventListener("message", onChange);
    return () => tabs?.removeEventListener("message", onChange);
  }, [restart]);

  const value = useMemo(() => ({ account, reload, restart }), [account, reload, restart]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountApi {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount outside AccountProvider");
  return value;
}
