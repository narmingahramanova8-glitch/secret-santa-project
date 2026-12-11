import { describe, expect, it } from "vitest";
import { createApi } from "../../src/net/api";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe("API client", () => {
  it("posts the action and params as JSON and returns the result", async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const api = createApi("./api/rpc", async (url, init) => ((seen = { url: String(url), init: init! }), json(200, { ok: true, rev: 3 })));
    const res = await api.call("updateDetails", {
      eventId: "e",
      organizerToken: "t",
      details: { name: "x", exchangeDate: null, budget: "", exclusionsEnabled: false },
    });
    expect(res).toEqual({ ok: true, value: { rev: 3 } });
    expect(seen!.url).toBe("./api/rpc");
    expect(seen!.init.method).toBe("POST");
    expect(JSON.parse(String(seen!.init.body))).toMatchObject({ action: "updateDetails", eventId: "e" });
  });

  it("returns server errors with their detail", async () => {
    const api = createApi("./api/rpc", async () => json(409, { ok: false, error: "taken" }));
    expect(await api.call("claim", { eventId: "e", participantId: "p", token: "t" })).toEqual({ ok: false, error: "taken", detail: undefined });
  });

  it("maps network failures to offline and odd replies to server-error", async () => {
    const offline = createApi("./api/rpc", async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await offline.call("getEvent", { eventId: "e" })).toMatchObject({ ok: false, error: "offline" });
    const odd = createApi("./api/rpc", async () => new Response("<html>", { status: 502 }));
    expect(await odd.call("getEvent", { eventId: "e" })).toMatchObject({ ok: false, error: "server-error" });
  });

  it("retries busy once", async () => {
    let n = 0;
    const api = createApi("./api/rpc", async () => (++n === 1 ? json(503, { ok: false, error: "busy" }) : json(200, { ok: true, rev: 1 })));
    expect(await api.call("draw", { eventId: "e", organizerToken: "t" })).toEqual({ ok: true, value: { rev: 1 } });
    expect(n).toBe(2);
  });
});
