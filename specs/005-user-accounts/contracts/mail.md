# Contract: Sign-in email

```ts
interface Mailer { sendCode(to: string, code: string): Promise<void> } // rejects when not accepted
```

**Message** (plain text): subject `123456 is your Secret Santa code`; body: the code, that it works for 10
minutes, and that it can be ignored if it was not requested. Nothing else (FR-009).

## Configuration

| Variable | Needed | Value |
|----------|--------|-------|
| `AUTH_SECRET` | Yes | A random text of at least 32 characters. Never change it: every account depends on it (research R2). |
| `SMTP_USER` | Yes | The Gmail address used only for this app. |
| `SMTP_PASS` | Yes | Its app password. |
| `SMTP_HOST`, `SMTP_PORT` | No | `smtp.gmail.com`, `465`. |
| `MAIL_FROM` | No | The sender address, `SMTP_USER` by default. |

In production every request answers `server-error` while `AUTH_SECRET` is missing or shorter than 32
characters (the function log names the missing variables, never their values), and asking for a code answers
`mail-unavailable` without the SMTP pair. In development both are optional, and without them the code is printed in the terminal.

## Setting up the mailbox (owner, once; FR-048)

1. Create a new Gmail account used for nothing else. Do not share it.
2. Turn on 2-Step Verification, then create an app password (Google Account → Security → App passwords).
3. In Gmail settings, add a filter: From = `<this address> OR mailer-daemon@googlemail.com` → Delete it. The
   second one catches "address not found" replies, which repeat the address and the code. Deleted mail
   leaves the trash after 30 days.
4. In Vercel → Project → Settings → Environment Variables, add the three required variables for Production.
5. After the first real sign-in, and one try with a mistyped address, check that the sent codes and the
   "not found" reply are in the trash, not in Sent or the inbox. If the filter does
   not catch sent mail, empty the Sent folder by hand each month, and tell the developer, because FR-048
   then needs another solution.
