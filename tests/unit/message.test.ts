import { describe, expect, it } from "vitest";
import { buildMailto, buildMessage, isLongLink } from "../../src/share/message";
import { isLocalOnly } from "../../src/share/locality";
import type { SharePayloadV1 } from "../../src/share/shareLink";

const p: SharePayloadV1 = { v: 1, e: "Office Party", d: "2026-12-20", b: "$25", g: "Casey", r: "Dana", w: "Socks", t: "2026-12-08" };

describe("result message", () => {
  it("includes the result, details and link", () => {
    const m = buildMessage(p, "https://santa.example/#/r/abc");
    expect(m).toContain("Hi Casey! You're the Secret Santa for… Dana!");
    expect(m).toContain("Budget: $25");
    expect(m).toMatch(/Gift exchange: Sun, Dec 20, 2026/);
    expect(m).toContain("Dana's wishlist: Socks");
    expect(m).toContain("Open your reveal: https://santa.example/#/r/abc");
  });
  it("drops empty fields and the link when local-only", () => {
    const m = buildMessage({ ...p, b: "", d: null, w: "" }, null);
    expect(m).not.toMatch(/Budget|Gift exchange|wishlist|Open your reveal/);
    expect(m).not.toMatch(/\n{3,}/);
    expect(m).toContain("Dana");
  });
});

describe("mailto", () => {
  it("contains only a greeting and the link, never the result", () => {
    const link = "https://santa.example/#/r/abc";
    const url = buildMailto("casey@x.io", p, link);
    expect(url.startsWith("mailto:casey%40x.io?subject=")).toBe(true);
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain("Your Secret Santa for Office Party");
    expect(decoded).toContain(`Hi Casey! Open your Secret Santa reveal: ${link}`);
    expect(decoded).not.toContain("Dana");
    expect(decoded).not.toContain("Socks");
  });
  it("flags links over 2,000 characters", () => {
    expect(isLongLink("x".repeat(2000))).toBe(false);
    expect(isLongLink("x".repeat(2001))).toBe(true);
  });
});

describe("isLocalOnly", () => {
  const at = (hostname: string, protocol = "http:") => isLocalOnly({ hostname, protocol });
  it("treats this-machine addresses as local-only", () => {
    for (const h of ["localhost", "127.0.0.1", "[::1]", "0.0.0.0", "app.localhost"]) expect(at(h)).toBe(true);
    expect(at("", "file:")).toBe(true);
  });
  it("treats LAN, mDNS and public hosts as reachable", () => {
    for (const h of ["192.168.1.20", "my-mac.local", "santa.example.com"]) expect(at(h)).toBe(false);
  });
});
