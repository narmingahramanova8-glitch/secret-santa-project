import { describe, expect, it } from "vitest";
import { createApi } from "../../src/net/api";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe("API client", () => {
  it("posts the action and params as JSON and returns the result", async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const api = createApi("./api/rpc", async (url, init) => ((seen = { url: String(url), init: init! }), json(200, { ok: true, rev: 3 })));
    const res = await api.call("updateDetails", {
      eventId: "e",
      details: { name: "x", exchangeDate: null, budget: "", exclusionsEnabled: false },
    });
    expect(res).toEqual({ ok: true, value: { rev: 3 } });
    expect(seen!.url).toBe("./api/rpc");
    expect(seen!.init.method).toBe("POST");
    expect(JSON.parse(String(seen!.init.body))).toMatchObject({ action: "updateDetails", eventId: "e" });
  });

  it("returns server errors with their detail", async () => {
    const api = createApi("./api/rpc", async () => json(409, { ok: false, error: "taken" }));
    expect(await api.call("claim", { eventId: "e", participantId: "p" })).toEqual({ ok: false, error: "taken", detail: undefined });
  });

  it("maps network failures to offline and odd replies to server-error", async () => {
    const offline = createApi("./api/rpc", async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await offline.call("getEvent", { eventId: "e" })).toMatchObject({ ok: false, error: "offline" });
    const odd = createApi("./api/rpc", async () => new Response("<html>", { status: 502 }));
    expect(await odd.call("getEvent", { eventId: "e" })).toMatchObject({ ok: false, error: "server-error" });
  });

  it("knows every error code of the contract", async () => {
    for (const error of ["signed-out", "code-wrong", "code-expired", "mail-unavailable", "not-found", "forbidden"]) {
      const api = createApi("./api/rpc", async () => json(400, { ok: false, error }));
      expect(await api.call("getAccount", {})).toMatchObject({ ok: false, error });
    }
  });

  it("says which account the page is open for, once it is known", async () => {
    const sent: Record<string, unknown>[] = [];
    const api = createApi("./api/rpc", async (_u, init) => (sent.push(JSON.parse(String(init!.body))), json(200, { ok: true })));
    await api.call("getEvent", { eventId: "e" });
    api.actAs("ana@example.com");
    await api.call("getEvent", { eventId: "e" });
    // These ask who is signed in, or change it, so they must work for anyone.
    await api.call("getAccount", {});
    await api.call("requestCode", { email: "ben@example.com" });
    await api.call("verifyCode", { email: "ben@example.com", code: "123456" });
    api.actAs(null);
    await api.call("getEvent", { eventId: "e" });
    expect(sent.map((b) => b.account)).toEqual([undefined, "ana@example.com", undefined, undefined, undefined, undefined]);
  });

  it("reports the end of the session from any call, until nobody listens (005 FR-006)", async () => {
    const api = createApi("./api/rpc", async () => json(401, { ok: false, error: "signed-out" }));
    let n = 0;
    const stop = api.onSignedOut(() => n++);
    await api.call("getMe", { eventId: "e" });
    expect(n).toBe(0); // nobody was signed in, so nothing ended
    api.actAs("ana@example.com");
    await api.call("getMe", { eventId: "e" });
    expect(n).toBe(1);
    stop();
    await api.call("getMe", { eventId: "e" });
    expect(n).toBe(1);
  });

  it("ignores a late answer for an account that has left the page", async () => {
    let answer!: (r: Response) => void;
    const api = createApi("./api/rpc", () => new Promise<Response>((r) => (answer = r)));
    let n = 0;
    api.onSignedOut(() => n++);
    api.actAs("ana@example.com");
    const late = api.call("getMe", { eventId: "e" });
    api.actAs("ben@example.com");
    answer(json(401, { ok: false, error: "signed-out" }));
    await late;
    expect(n).toBe(0);
  });

  it("retries busy once", async () => {
    let n = 0;
    const api = createApi("./api/rpc", async () => (++n === 1 ? json(503, { ok: false, error: "busy" }) : json(200, { ok: true, rev: 1 })));
    expect(await api.call("draw", { eventId: "e" })).toEqual({ ok: true, value: { rev: 1 } });
    expect(n).toBe(2);
  });
});
