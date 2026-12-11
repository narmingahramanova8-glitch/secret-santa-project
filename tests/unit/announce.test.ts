import { describe, expect, it } from "vitest";
import { announceMessage } from "../../src/share/announce";

describe("announce message (FR-035)", () => {
  it("names the event and carries the group link only", () => {
    const text = announceMessage("Office Party", "https://ss.example/#/e/AbCdEfGhIjKlMnOpQrStUv");
    expect(text).toContain("Office Party");
    expect(text).toContain("https://ss.example/#/e/AbCdEfGhIjKlMnOpQrStUv");
    expect(text).not.toMatch(/#\/[po]\//);
  });
  it("falls back to the app name for an empty event name", () => {
    expect(announceMessage("  ", "x")).toContain("Secret Santa");
  });
});
