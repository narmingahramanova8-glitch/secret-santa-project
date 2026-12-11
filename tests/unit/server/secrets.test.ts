import { describe, expect, it } from "vitest";
import { hashToken, sameHash } from "../../../server/secrets";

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
