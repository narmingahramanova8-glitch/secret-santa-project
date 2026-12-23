import { describe, expect, it } from "vitest";
import { codeMessage, consoleMailer } from "../../../server/mail/mailer";
import { mailConfig, smtpMailer } from "../../../server/mail/smtpMailer";

describe("the code email (contracts/mail.md, FR-009)", () => {
  it("has the app name, the code, how long it works and the ignore line, and nothing else", () => {
    const m = codeMessage("012345");
    expect(m.subject).toBe("012345 is your Secret Santa code");
    expect(m.text).toContain("012345");
    expect(m.text).toContain("10 minutes");
    expect(m.text).toMatch(/ignore/i);
    expect(m.text).not.toMatch(/https?:/);
  });

  it("is printed in the terminal in development", async () => {
    const lines: string[] = [];
    await consoleMailer((l) => lines.push(l)).sendCode("ana@example.com", "012345");
    expect(lines).toEqual(["[dev] sign-in code for ana@example.com: 012345"]);
  });
});

describe("SMTP configuration", () => {
  it("defaults to Gmail and needs a user and a password", () => {
    expect(mailConfig({})).toBeNull();
    expect(mailConfig({ SMTP_USER: "santa@gmail.com" })).toBeNull();
    expect(mailConfig({ SMTP_USER: "santa@gmail.com", SMTP_PASS: "abcd efgh ijkl mnop" })).toEqual({
      host: "smtp.gmail.com", port: 465, user: "santa@gmail.com", pass: "abcdefghijklmnop", from: "santa@gmail.com",
    });
  });
  it("can move to another sender by configuration alone", () => {
    expect(mailConfig({ SMTP_USER: "resend", SMTP_PASS: "key", SMTP_HOST: "smtp.resend.com", SMTP_PORT: "587", MAIL_FROM: "santa@example.org" })).toEqual({
      host: "smtp.resend.com", port: 587, user: "resend", pass: "key", from: "santa@example.org",
    });
  });
  it("sends one message to exactly one address", async () => {
    const sent: any[] = [];
    const config = mailConfig({ SMTP_USER: "santa@gmail.com", SMTP_PASS: "x" })!;
    await smtpMailer(config, () => ({ sendMail: async (m: unknown) => void sent.push(m), close: () => {} })).sendCode("ana@example.com", "012345");
    expect(sent).toEqual([{ from: { name: "Secret Santa", address: "santa@gmail.com" }, to: { name: "", address: "ana@example.com" }, ...codeMessage("012345") }]);
  });
});
