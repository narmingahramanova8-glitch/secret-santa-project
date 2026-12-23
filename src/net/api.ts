// Typed client for POST /api/rpc (specs/005-user-accounts/contracts/rpc-api.md). Ids and tokens travel
// only in the body; the session is a cookie the browser adds by itself.
import type { Action, ActionParams, ActionResults, ClientErrorCode, ErrorCode } from "../domain/api";

export type ApiResult<A extends Action> = { ok: true; value: ActionResults[A] } | { ok: false; error: ClientErrorCode; detail?: unknown };

type FetchFn = (url: string | URL | Request, init?: RequestInit) => Promise<Response>;

const CODES: ErrorCode[] = ["invalid", "not-found", "forbidden", "taken", "not-allowed", "confirm-required", "impossible", "busy", "rate-limited", "server-error", "signed-out", "code-wrong", "code-expired", "mail-unavailable"];

/** These find out or change who is signed in, so they are not tied to an account. */
const ANYONE: Action[] = ["getAccount", "requestCode", "verifyCode"];

export function createApi(endpoint: string, fetchFn: FetchFn = (u, i) => fetch(u, i)) {
  let signedOut: (() => void) | null = null;
  let actingAs: string | null = null;

  async function once<A extends Action>(action: A, params: ActionParams[A]): Promise<ApiResult<A>> {
    const account = ANYONE.includes(action) ? null : actingAs;
    let res: Response;
    try {
      res = await fetchFn(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...params, ...(account !== null && { account }) }),
        cache: "no-store",
        credentials: "same-origin",
      });
    } catch {
      return { ok: false, error: "offline" };
    }
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return { ok: false, error: "server-error" };
    }
    if (typeof body !== "object" || body === null) return { ok: false, error: "server-error" };
    const b = body as { ok?: boolean; error?: unknown; detail?: unknown };
    if (b.ok === true && res.ok) {
      const { ok: _ok, ...value } = b as Record<string, unknown>;
      return { ok: true, value: value as unknown as ActionResults[A] };
    }
    const error = CODES.includes(b.error as ErrorCode) ? (b.error as ErrorCode) : "server-error";
    // Not for a late answer to a page that is already gone.
    if (error === "signed-out" && account !== null && account === actingAs) signedOut?.();
    return { ok: false, error, detail: b.detail };
  }

  return {
    async call<A extends Action>(action: A, params: ActionParams[A]): Promise<ApiResult<A>> {
      const first = await once(action, params);
      return !first.ok && first.error === "busy" ? once(action, params) : first;
    },
    /**
     * The address the page is open for, sent with every request. All tabs share one cookie, so without it a
     * tab could show or change another person's event after someone else signed in next to it.
     */
    actAs(email: string | null): void {
      actingAs = email;
    },
    /** Told when the session of that account has ended. Returns a function that stops it. */
    onSignedOut(listener: () => void): () => void {
      signedOut = listener;
      return () => {
        if (signedOut === listener) signedOut = null;
      };
    },
  };
}

export const api = createApi("./api/rpc");
