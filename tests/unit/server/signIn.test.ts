import { describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

const ANA = "ana@example.com";
const ask = (h: Harness, email = ANA, ip?: string) => h.send({ action: "requestCode", email }, "phone", ip);
const enter = (h: Harness, code: string, email = ANA, device = "phone") => h.send({ action: "verifyCode", email, code }, device);
const wrong = (h: Harness) => (h.lastCode(ANA) === "000000" ? "000001" : "000000");

describe("signing in with a code (US1)", () => {
  it("sends a 6-digit code, and the right code signs in (FR-002)", async () => {
    const h = harness({ secure: true });
    expect((await ask(h)).body).toEqual({ ok: true, resendIn: 60 });
    expect(h.mail).toEqual([{ to: ANA, code: expect.stringMatching(/^\d{6}$/) }]);
    expect((await h.send({ action: "getAccount" }, "phone")).body.error).toBe("signed-out");
    const r = await enter(h, h.lastCode(ANA));
    expect(r.body).toEqual({ ok: true, email: ANA });
    expect(r.cookie).toMatch(/HttpOnly.*Secure/);
    expect((await h.send({ action: "getAccount" }, "phone")).body).toEqual({ ok: true, email: ANA, events: [] });
  });

  it("ignores capitals and spaces in the address, and spaces in the code (FR-005, FR-011)", async () => {
    const h = harness();
    await ask(h, "  Ana@Example.COM ");
    expect(h.mail[0]!.to).toBe(ANA);
    const c = h.lastCode(ANA);
    expect((await enter(h, `${c.slice(0, 3)} ${c.slice(3)}`, "ANA@example.com")).body).toEqual({ ok: true, email: ANA });
  });

  it("refuses things that are not one address, before sending anything", async () => {
    const h = harness();
    for (const email of ["", "ana", "ana@", "@example.com", "ana@example", "a b@example.com", "ana@example.com, ben@example.com", "ana@example.com\nBcc: x@y.z", "<ana@example.com>", `${"a".repeat(250)}@example.com`, 5, null]) {
      expect((await h.send({ action: "requestCode", email })).body.error, String(email)).toBe("invalid");
    }
    expect(h.mail).toEqual([]);
  });

  it("answers the same for a new and a known address (FR-010)", async () => {
    const h = harness();
    await h.signIn(ANA);
    h.tick(60_000);
    const known = await ask(h, ANA);
    const fresh = await ask(h, "new@example.com");
    expect({ ...known, cookie: null }).toEqual({ ...fresh, cookie: null });
    const badKnown = await enter(h, "abc", ANA, "x");
    const badFresh = await enter(h, "abc", "new@example.com", "x");
    expect(badKnown).toEqual(badFresh);
    expect((await enter(h, wrong(h), "nobody@example.com", "x")).body.error).toBe("code-expired");
  });

  it("keeps devices apart: signing out ends one session only (FR-045)", async () => {
    const h = harness();
    await h.signIn(ANA, "phone");
    await h.signIn(ANA, "laptop");
    const stolen = h.jar.get("phone")!;
    expect((await h.send({ action: "signOut" }, "phone")).body).toEqual({ ok: true });
    h.jar.set("phone", stolen); // the cookie itself is worthless now
    expect((await h.send({ action: "getAccount" }, "phone")).status).toBe(401);
    expect((await h.send({ action: "getAccount" }, "laptop")).status).toBe(200);
    expect((await h.send({ action: "signOut" }, "nobody")).body).toEqual({ ok: true });
  });

  it("stays signed in while used, and for 90 days without use (FR-006)", async () => {
    const h = harness();
    await h.signIn(ANA, "phone");
    for (let i = 0; i < 3; i++) {
      h.tick(80 * 86_400_000);
      const r = await h.send({ action: "getAccount" }, "phone");
      expect(r.status).toBe(200);
      expect(r.cookie).toMatch(/Max-Age=7776000/); // the browser's 90 days start again too
    }
    h.tick(91 * 86_400_000);
    expect((await h.send({ action: "getAccount" }, "phone")).status).toBe(401);
  });
});

describe("codes that must not work (FR-003, SC-006)", () => {
  it("wrong, five times; then even the right one is refused", async () => {
    const h = harness();
    await ask(h);
    for (const triesLeft of [4, 3, 2, 1, 0]) {
      expect((await enter(h, wrong(h))).body).toEqual({ ok: false, error: "code-wrong", detail: { triesLeft } });
    }
    expect((await enter(h, h.lastCode(ANA))).body.error).toBe("code-expired");
  });

  it("no more than five tries even when they arrive together", async () => {
    const h = harness();
    await ask(h);
    await Promise.all(Array.from({ length: 12 }, () => enter(h, wrong(h))));
    for (let i = 0; i < 5; i++) await enter(h, wrong(h));
    expect((await enter(h, h.lastCode(ANA))).body.error).toBe("code-expired");
  });

  it("expired after 10 minutes", async () => {
    const h = harness();
    await ask(h);
    h.tick(10 * 60_000 + 1);
    expect((await enter(h, h.lastCode(ANA))).body.error).toBe("code-expired");
  });

  it("used once already, also when two devices enter it together", async () => {
    const h = harness();
    await ask(h);
    const code = h.lastCode(ANA);
    const both = await Promise.all([enter(h, code, ANA, "a"), enter(h, code, ANA, "b")]);
    expect(both.filter((r) => r.body.ok)).toHaveLength(1);
    expect((await enter(h, code, ANA, "c")).body.error).toBe("code-expired");
  });

  it("replaced by a newer one", async () => {
    const h = harness({ seed: 3 });
    await ask(h);
    const old = h.lastCode(ANA);
    h.tick(60_000);
    await ask(h);
    expect(h.lastCode(ANA)).not.toBe(old);
    expect((await enter(h, old)).body.error).toBe("code-wrong");
    expect((await enter(h, h.lastCode(ANA))).body.ok).toBe(true);
  });

  it("belonging to another address", async () => {
    const h = harness();
    await ask(h);
    expect((await enter(h, h.lastCode(ANA), "ben@example.com")).body.error).toBe("code-expired");
  });
});

describe("sending (FR-007, FR-008, FR-061)", () => {
  it("asking again within 60 seconds sends nothing and says how long to wait", async () => {
    const h = harness();
    await ask(h);
    h.tick(20_000);
    expect((await ask(h)).body).toEqual({ ok: true, resendIn: 40 });
    expect(h.mail).toHaveLength(1);
  });

  it("never pretends a code is on its way when the last one is already spent", async () => {
    const h = harness();
    await h.signIn(ANA);
    h.tick(20_000);
    expect((await ask(h)).body).toEqual({ ok: false, error: "rate-limited", detail: { resendIn: 40 } });
    h.tick(40_000);
    expect((await ask(h)).body.ok).toBe(true);
  });

  it("allows 5 codes an hour for one address", async () => {
    const h = harness();
    for (let i = 0; i < 5; i++) {
      expect((await ask(h)).body.ok).toBe(true);
      h.tick(60_000);
    }
    expect((await ask(h)).body.error).toBe("rate-limited");
    expect((await ask(h, "ben@example.com")).body.ok).toBe(true);
  });

  it("stops at 240 a day in total, saying mail is unavailable; signed-in people carry on", async () => {
    const h = harness();
    await h.signIn("early@example.com");
    for (let i = 1; i < 240; i++) expect((await ask(h, `x${i}@example.com`, `10.0.0.${i % 5}`)).body.ok, String(i)).toBe(true);
    expect((await ask(h, ANA, "10.0.0.9")).body.error).toBe("mail-unavailable");
    expect((await h.call({ action: "getAccount", as: "early@example.com" })).status).toBe(200);
  });

  it("a failed send is reported and can be tried again at once", async () => {
    const h = harness();
    h.mailbox.fail = true;
    expect(await ask(h)).toMatchObject({ status: 503, body: { ok: false, error: "mail-unavailable" } });
    h.mailbox.fail = false;
    expect((await ask(h)).body).toEqual({ ok: true, resendIn: 60 });
    expect((await enter(h, h.lastCode(ANA))).body.ok).toBe(true);
  });
});

describe("a mail outage", () => {
  it("does not use up the codes of an address or of the day", async () => {
    const h = harness();
    h.mailbox.fail = true;
    // More failures than one address (5 an hour) or the whole app (240 a day) may send.
    for (let i = 0; i < 250; i++) await ask(h, i < 10 ? ANA : `x${i}@example.com`, `10.0.0.${i % 25}`);
    h.mailbox.fail = false;
    expect((await ask(h)).body).toEqual({ ok: true, resendIn: 60 });
  });
  it("still limits one network, so it cannot hammer the mail server", async () => {
    const h = harness();
    h.mailbox.fail = true;
    for (let i = 0; i < 150; i++) expect((await ask(h, `x${i}@example.com`)).body.error).toBe("mail-unavailable");
    expect((await ask(h, "y@example.com")).body.error).toBe("rate-limited");
  });
});

describe("what is stored (FR-046, SC-007)", () => {
  it("no address, code or session secret, in keys or values", async () => {
    const h = harness();
    const seen: string[] = [];
    for (const name of ["createIfAbsent", "compareAndSet", "incrWindow"] as const) {
      const real = h.store[name] as (...a: unknown[]) => unknown;
      (h.store as any)[name] = (...a: unknown[]) => (seen.push(JSON.stringify(a)), real(...a));
    }
    await ask(h);
    const code = h.lastCode(ANA);
    await enter(h, code);
    const cookieSecret = h.jar.get("phone")!.split("=")[1]!.split(".")[0]!;
    expect(seen.length).toBeGreaterThan(4);
    for (const s of seen) {
      expect(s).not.toMatch(/ana|example/i);
      expect(s).not.toContain(`"${code}"`);
      expect(s).not.toContain(cookieSecret);
    }
  });
});
