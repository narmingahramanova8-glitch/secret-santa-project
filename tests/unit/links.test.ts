import { describe, expect, it } from "vitest";
import { groupLink, isSecret, newSecret, organizerLink, parseRoute, personalLink } from "../../src/share/links";

const ID = "AbCdEfGhIjKlMnOpQrStUv";
const TOKEN = "zyxwvutsrqponmlkjihg_-";

describe("secrets", () => {
  it("are 22 base64url characters from 16 random bytes", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const s = newSecret();
      expect(s).toMatch(/^[A-Za-z0-9_-]{22}$/);
      expect(isSecret(s)).toBe(true);
      seen.add(s);
    }
    expect(seen.size).toBe(200);
  });
  it("reject anything else", () => {
    for (const bad of ["", "short", ID + "x", "AbCdEfGhIjKlMnOpQrStU=", "AbCdEfGhIjKlMnOpQrSt/v"]) expect(isSecret(bad)).toBe(false);
  });
});

describe("links (contracts/links.md)", () => {
  const base = "https://santa.example/app/";
  it("keep everything after #", () => {
    expect(groupLink(base, ID)).toBe(`${base}#/e/${ID}`);
    expect(personalLink(base, ID, TOKEN)).toBe(`${base}#/p/${ID}/${TOKEN}`);
    expect(organizerLink(base, ID, TOKEN)).toBe(`${base}#/o/${ID}/${TOKEN}`);
  });

  it("parse every route", () => {
    expect(parseRoute("")).toEqual({ kind: "home" });
    expect(parseRoute("#/")).toEqual({ kind: "home" });
    expect(parseRoute(`#/e/${ID}`)).toEqual({ kind: "group", eventId: ID });
    expect(parseRoute(`#/p/${ID}/${TOKEN}`)).toEqual({ kind: "personal", eventId: ID, token: TOKEN });
    expect(parseRoute(`#/o/${ID}/${TOKEN}`)).toEqual({ kind: "organizer", eventId: ID, token: TOKEN });
    expect(parseRoute("#/r/eyJ2IjoxfQ")).toEqual({ kind: "old" });
    expect(parseRoute("#/new")).toEqual({ kind: "new" });
  });

  it("treat malformed ids and tokens as broken", () => {
    for (const bad of ["#/e/short", `#/p/${ID}`, `#/p/${ID}/bad`, `#/o/bad/${TOKEN}`, "#/x/1", `#/e/${ID}/extra`]) {
      expect(parseRoute(bad), bad).toEqual({ kind: "broken" });
    }
  });
});
