import { describe, expect, it } from "vitest";
import { clearSessionCookie, readSession, sessionCookie } from "../../../server/session";
import { secret } from "./harness";

const headers = (cookie: string) => new Headers({ cookie });
const session = { secret: secret(1), email: "ana+x@example.com" };

describe("session cookie (research R1)", () => {
  it("round-trips through a browser that has other cookies too", () => {
    const pair = sessionCookie(session, true).split(";")[0]!;
    expect(readSession(headers(`a=1; ${pair}; b=2`))).toEqual(session);
  });
  it("is HttpOnly, SameSite=Lax, for 90 days, and Secure in production", () => {
    const c = sessionCookie(session, true);
    expect(c).toMatch(/; HttpOnly/);
    expect(c).toMatch(/; SameSite=Lax/);
    expect(c).toMatch(/; Path=\/(;|$)/);
    expect(c).toMatch(/; Max-Age=7776000/);
    expect(c).toMatch(/; Secure/);
    expect(sessionCookie(session, false)).not.toMatch(/Secure/); // plain http on the LAN in development
  });
  it("clears", () => {
    expect(clearSessionCookie(true)).toMatch(/^ss_session=;.*Max-Age=0/);
  });
  it("treats a missing or malformed cookie as signed out", () => {
    expect(readSession(new Headers())).toBeNull();
    for (const v of ["", "x", "short.YQ", `${secret(1)}.`, `${secret(1)}.***`, `${secret(1)}.${btoa("not an address")}`, `${secret(1)}.${btoa("Ana@Example.com")}`]) {
      expect(readSession(headers(`ss_session=${v}`)), v).toBeNull();
    }
  });
});
