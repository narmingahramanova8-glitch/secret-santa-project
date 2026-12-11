// Typed client for POST /api/rpc (contracts/rpc-api.md). Ids and tokens travel only in the body.
import type { Action, ActionParams, ActionResults, ClientErrorCode, ErrorCode } from "../domain/api";

export type ApiResult<A extends Action> = { ok: true; value: ActionResults[A] } | { ok: false; error: ClientErrorCode; detail?: unknown };

type FetchFn = (url: string | URL | Request, init?: RequestInit) => Promise<Response>;

const CODES: ErrorCode[] = ["invalid", "not-found", "forbidden", "taken", "not-allowed", "confirm-required", "impossible", "busy", "rate-limited", "server-error"];

export function createApi(endpoint: string, fetchFn: FetchFn = (u, i) => fetch(u, i)) {
  async function once<A extends Action>(action: A, params: ActionParams[A]): Promise<ApiResult<A>> {
    let res: Response;
    try {
      res = await fetchFn(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...params }),
        cache: "no-store",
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
    return { ok: false, error, detail: b.detail };
  }

  return {
    async call<A extends Action>(action: A, params: ActionParams[A]): Promise<ApiResult<A>> {
      const first = await once(action, params);
      return !first.ok && first.error === "busy" ? once(action, params) : first;
    },
  };
}

export const api = createApi("./api/rpc");
