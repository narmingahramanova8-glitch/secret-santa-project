import { describe, expect, it } from "vitest";
import { accountKey, hashToken, keyedHash, sameHash } from "../../../server/secrets";

describe("token hashing", () => {
  it("is SHA-256 hex", async () => {
    expect(await hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("compares equal and unequal hashes", async () => {
    const a = await hashToken("one");
    expect(sameHash(a, await hashToken("one"))).toBe(true);
    expect(sameHash(a, await hashToken("two"))).toBe(false);
    expect(sameHash(a, a.slice(1))).toBe(false);
    expect(sameHash(a, null)).toBe(false);
  });
});

describe("keyed hashes (research R2, R7)", () => {
  it("is HMAC-SHA256 hex and depends on the secret", async () => {
    // RFC 4231 test case 2.
    expect(await keyedHash("Jefe", "what do ya want for nothing?")).toBe("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    expect(await keyedHash("other", "what do ya want for nothing?")).not.toBe(await keyedHash("Jefe", "what do ya want for nothing?"));
  });
  it("gives one address one 22-character key that does not contain it", async () => {
    const k = await accountKey("s", "ana@example.com");
    expect(k).toMatch(/^[\w-]{22}$/);
    expect(await accountKey("s", "ana@example.com")).toBe(k);
    expect(await accountKey("s", "ben@example.com")).not.toBe(k);
    expect(await accountKey("t", "ana@example.com")).not.toBe(k);
  });
});
