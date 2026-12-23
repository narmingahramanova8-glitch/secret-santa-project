import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import envelope from "../assets/storybook/scene-fox-envelope.png";
import { copy } from "../copy";
import type { ClientErrorCode, EventCard } from "../domain/api";
import { cleanCode, formatDate, normalizeEmail, validateEmail } from "../domain/validation";
import { api } from "../net/api";
import { useAccount } from "../state/account";
import { useDevice } from "../state/device";
import { usePolling } from "../state/usePolling";
import { endSignIn, pendingSignIn, secondsUntilResend, startSignIn } from "../storage/deviceEvents";
import type { PendingSignIn } from "../storage/schema";
import { ErrorNotice, errorText } from "./components/Feedback";
import { GoneScreen } from "./GoneScreen";

const waitOf = (detail: unknown) => (detail as { resendIn?: number } | undefined)?.resendIn;

/** Why no code was sent, in plain words (FR-008). */
function requestProblem(error: ClientErrorCode, detail: unknown): string {
  if (error === "mail-unavailable") return copy.errMail;
  if (error === "rate-limited") {
    const wait = waitOf(detail);
    return wait ? copy.errCodeWait(wait) : copy.errCodeLimit;
  }
  return error === "invalid" ? copy.errEmail : errorText(error);
}

/** The page someone opened from a link, still closed: what the event is, then the way in (FR-024). */
export function EventSignIn({ eventId }: { eventId: string }) {
  const { reload } = useAccount();
  const poll = usePolling(() => api.call("getEvent", { eventId }), `card/${eventId}`);
  const signedIn = poll.data?.signedIn === true;
  // Another tab has signed in meanwhile.
  useEffect(() => {
    if (signedIn) void reload();
  }, [signedIn, reload]);

  if (poll.error === "not-found") return <GoneScreen kind="gone" />;
  if (!poll.data && poll.error) return <ErrorNotice error={poll.error} onRetry={poll.refresh} />;
  if (!poll.data || poll.data.signedIn) return <p className="text-center text-ink-soft">{copy.loading}</p>;
  return <SignInScreen event={poll.data} />;
}

/** Sign in with an email address and the code sent to it (US1). It stands in for the page behind it. */
export function SignInScreen({ event }: { event?: EventCard }) {
  const { state, update } = useDevice();
  const [pending, setPending] = useState<PendingSignIn | null>(() => pendingSignIn(state, Date.now()));
  // Where saving is blocked the step lives in memory only, so it follows this state and not the storage.
  const start = (email: string, resendIn: number) => {
    const next = startSignIn(state, email, resendIn, Date.now());
    setPending(next.signIn);
    update((s) => ({ ...s, signIn: next.signIn }));
  };
  const finish = () => {
    setPending(null);
    update(endSignIn);
  };

  return (
    <div className="grid gap-3">
      {event && (
        <section className="card p-[15px] text-center">
          <p className="eyebrow">{formatDate(event.exchangeDate)}</p>
          <h2 className="mt-1 font-display text-[1.6875rem] font-semibold break-words text-evergreen">{event.name}</h2>
        </section>
      )}
      <section aria-labelledby="sign-in-heading" className="card p-[15px]">
        {pending ? (
          <CodeStep pending={pending} onSent={start} onDone={() => update(endSignIn)} onOtherEmail={finish} />
        ) : (
          <EmailStep joining={event !== undefined} onSent={start} />
        )}
      </section>
    </div>
  );
}

function EmailStep({ joining, onSent }: { joining: boolean; onSent: (email: string, resendIn: number) => void }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const bad = validateEmail(email);
    if (bad) {
      setProblem(bad);
      field.current?.focus();
      return;
    }
    setProblem(null);
    setBusy(true);
    const res = await api.call("requestCode", { email });
    setBusy(false);
    if (res.ok) onSent(normalizeEmail(email), res.value.resendIn);
    else setProblem(requestProblem(res.error, res.detail));
  };

  return (
    <form onSubmit={submit} noValidate>
      <img src={envelope} alt="" width={120} height={120} className="art mb-1" />
      <h2 id="sign-in-heading" className="section-title text-center">
        {joining ? copy.signInToJoin : copy.signInHeading}
      </h2>
      <p className="mt-1 mb-3 text-center text-[0.8125rem] text-ink-soft">{copy.signInIntro}</p>
      <label htmlFor={`${id}-email`} className="field-label">
        {copy.email}
      </label>
      <input
        ref={field}
        id={`${id}-email`}
        className="field"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={254}
        value={email}
        aria-invalid={problem ? true : undefined}
        aria-describedby={`${id}-err ${id}-note`}
        onChange={(e) => {
          setEmail(e.target.value);
          setProblem(null);
        }}
      />
      <p id={`${id}-err`} aria-live="polite" className="error-text mt-1">
        {problem ?? ""}
      </p>
      <button type="submit" className="btn-primary mt-3 min-h-[49px] w-full text-base" disabled={busy}>
        {busy ? copy.sendingCode : copy.sendCode}
      </button>
      <p id={`${id}-note`} className="mt-3 text-center text-[0.8125rem] text-ink-soft">
        {copy.emailNote}
      </p>
    </form>
  );
}

interface CodeStepProps {
  pending: PendingSignIn;
  onSent: (email: string, resendIn: number) => void;
  onDone: () => void;
  onOtherEmail: () => void;
}

function CodeStep({ pending, onSent, onDone, onOtherEmail }: CodeStepProps) {
  const id = useId();
  const { reload } = useAccount();
  const { email } = pending;
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  // The wait for the next code, counted from when the last one was asked for, also after a reload.
  const [wait, setWait] = useState(() => secondsUntilResend(pending, Date.now()));
  useEffect(() => {
    const tick = () => setWait(secondsUntilResend(pending, Date.now()));
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [pending]);

  useEffect(() => field.current?.focus(), []);

  const fail = (message: string) => {
    setNotice(null);
    setProblem(message);
    field.current?.focus();
    field.current?.select();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = cleanCode(code);
    if (!clean) return fail(copy.errCode);
    setBusy(true);
    setProblem(null);
    const res = await api.call("verifyCode", { email, code: clean });
    if (res.ok) {
      // The browser may refuse the cookie; then the code worked and nobody is signed in.
      const status = await reload();
      setBusy(false);
      if (status === "signed-out") return fail(copy.errCookies);
      return onDone();
    }
    setBusy(false);
    if (res.error === "code-wrong") {
      const left = (res.detail as { triesLeft?: number } | undefined)?.triesLeft ?? 0;
      fail(left > 0 ? copy.errCodeWrong(left) : copy.errCodeSpent);
    } else fail(res.error === "code-expired" ? copy.errCodeExpired : errorText(res.error));
  };

  const resend = async () => {
    setBusy(true);
    const res = await api.call("requestCode", { email });
    setBusy(false);
    if (!res.ok) return fail(requestProblem(res.error, res.detail));
    setCode("");
    setProblem(null);
    setNotice(copy.newCodeSent);
    onSent(email, res.value.resendIn);
    field.current?.focus();
  };

  return (
    <form onSubmit={submit} noValidate>
      <h2 id="sign-in-heading" className="section-title">
        {copy.codeHeading}
      </h2>
      <p className="mt-1 mb-3 text-[0.8125rem] text-ink-soft">
        {copy.codeSentTo} <strong className="font-semibold wrap-anywhere text-ink">{email}</strong>. {copy.codeValid}
      </p>
      <label htmlFor={`${id}-code`} className="field-label">
        {copy.code}
      </label>
      <input
        ref={field}
        id={`${id}-code`}
        className="field text-center font-mono text-xl tracking-[.3em]"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={12}
        value={code}
        aria-invalid={problem ? true : undefined}
        aria-describedby={`${id}-err`}
        onChange={(e) => {
          setCode(e.target.value);
          setProblem(null);
        }}
      />
      <p id={`${id}-err`} aria-live="polite" className={problem ? "error-text mt-1" : "mt-1 text-[0.8125rem] font-semibold text-evergreen"}>
        {problem ?? notice ?? ""}
      </p>
      <button type="submit" className="btn-primary mt-3 min-h-[49px] w-full text-base" disabled={busy}>
        {copy.signIn}
      </button>
      <p className="mt-3 text-center text-[0.8125rem] text-ink-soft">{copy.codeSpam}</p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4">
        <button type="button" className="btn-link text-sm" disabled={busy || wait > 0} onClick={resend}>
          {wait > 0 ? copy.sendCodeIn(wait) : copy.sendNewCode}
        </button>
        <button type="button" className="btn-link text-sm" disabled={busy} onClick={onOtherEmail}>
          {copy.otherEmail}
        </button>
      </div>
    </form>
  );
}
