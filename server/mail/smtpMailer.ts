// SMTP through nodemailer (005 research R4). Gmail unless the environment says otherwise.
import nodemailer from "nodemailer";
import { codeMessage, type Mailer } from "./mailer.js";

export interface MailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

const GMAIL = "smtp.gmail.com";
const STEP_MS = 10_000;
/** Shorter than the time after which a code that is still "sending" counts as lost (signIn.ts). */
const TOTAL_MS = 20_000;

/** Null when no mailbox is configured. */
export function mailConfig(env: Record<string, string | undefined>): MailConfig | null {
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS;
  if (!user || !pass) return null;
  const host = env.SMTP_HOST?.trim() || GMAIL;
  return {
    host,
    port: Number(env.SMTP_PORT) || 465,
    user,
    // Google shows app passwords in groups of four; the spaces are not part of them.
    pass: host === GMAIL ? pass.replace(/\s/g, "") : pass,
    from: env.MAIL_FROM?.trim() || user,
  };
}

interface Transport {
  sendMail(message: object): Promise<unknown>;
  close(): void;
}

const openTransport = ({ host, port, user, pass }: MailConfig): Transport =>
  nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user, pass },
    connectionTimeout: STEP_MS,
    greetingTimeout: STEP_MS,
    socketTimeout: STEP_MS,
  });

export function smtpMailer(config: MailConfig, open: (config: MailConfig) => Transport = openTransport): Mailer {
  return {
    async sendCode(to, code) {
      const transport = open(config);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const late = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Object.assign(new Error("mail timeout"), { code: "ETIMEDOUT" })), TOTAL_MS);
        });
        // An address object, not a string: nothing in it can be read as a second recipient.
        const message = { from: { name: "Secret Santa", address: config.from }, to: { name: "", address: to }, ...codeMessage(code) };
        await Promise.race([transport.sendMail(message), late]);
      } finally {
        clearTimeout(timer);
        transport.close();
      }
    },
  };
}
