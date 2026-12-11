import { describe, expect, it } from "vitest";
import { createHandler } from "../../../server/handler";
import type { Store } from "../../../server/store/store";
import { harness } from "./harness";

describe("RPC plumbing (contracts/rpc-api.md)", () => {
  it("only accepts POST", async () => {
    const h = harness();
    const res = await h.raw({ method: "GET" });
    expect(res.status).toBe(405);
  });

  it("refuses bad JSON, unknown actions and bodies over 64 KB", async () => {
    const h = harness();
    expect((await h.raw({ body: "{not json" })).status).toBe(400);
    expect((await h.call({ action: "nope" })).body).toEqual({ ok: false, error: "invalid" });
    const big = await h.raw({ body: JSON.stringify({ action: "getEvent", pad: "x".repeat(70_000) }) });
    expect(big.status).toBe(400);
  });

  it("answers not-found for an unknown event and invalid for a malformed id", async () => {
    const h = harness();
    expect(await h.call({ action: "getEvent", eventId: "AbCdEfGhIjKlMnOpQrStUv" })).toEqual({ status: 404, body: { ok: false, error: "not-found" } });
    expect((await h.call({ action: "getEvent", eventId: "short" })).body.error).toBe("invalid");
  });

  it("maps a store failure to server-error without echoing the request", async () => {
    const failing: Store = {
      get: async () => {
        throw new Error("down");
      },
      createIfAbsent: async () => false,
      compareAndSet: async () => "missing",
      delete: async () => {},
      incrWindow: async () => 1,
    };
    const handler = createHandler({ store: failing, now: () => 0, rng: () => 0, salt: "s" });
    const res = await handler(new Request("http://x/api/rpc", { method: "POST", body: JSON.stringify({ action: "getEvent", eventId: "AbCdEfGhIjKlMnOpQrStUv" }) }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: "server-error" });
  });

  it("answers rate-limited after too many calls from one IP", async () => {
    const h = harness();
    let last = 0;
    for (let i = 0; i < 301; i++) last = (await h.call({ action: "getEvent", eventId: "AbCdEfGhIjKlMnOpQrStUv" }, "7.7.7.7")).status;
    expect(last).toBe(429);
    expect((await h.call({ action: "getEvent", eventId: "AbCdEfGhIjKlMnOpQrStUv" }, "8.8.8.8")).status).toBe(404);
  });
});
