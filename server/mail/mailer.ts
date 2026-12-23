// Sends sign-in codes (specs/005-user-accounts/contracts/mail.md). The only mail this app ever sends.

export interface Mailer {
  /** Rejects when the message was not accepted for delivery. */
  sendCode(to: string, code: string): Promise<void>;
}

/** Plain text, with nothing personal and no links (FR-009). */
export const codeMessage = (code: string) => ({
  subject: `${code} is your Secret Santa code`,
  text: `Your sign-in code for Secret Santa is:

${code}

It works for 10 minutes. If you didn't ask for it, you can ignore this email.
`,
});

/** Development without a mailbox: the code appears in the terminal. Never used in production. */
export const consoleMailer = (log: (line: string) => void = console.log): Mailer => ({
  sendCode: async (to, code) => log(`[dev] sign-in code for ${to}: ${code}`),
});
