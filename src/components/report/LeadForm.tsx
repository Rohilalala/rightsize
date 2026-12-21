"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { saveLead } from "@/app/actions";
import { aria, Check, control, Field } from "@/components/form/Field";
import { leadSchema } from "@/schema/workload";

type Variant = "save_report" | "price_alert";
type Result = Awaited<ReturnType<typeof saveLead>>;

const COPY: Record<
  Variant,
  { heading: string; intro: string; submit: string }
> = {
  save_report: {
    heading: "Email me this report",
    intro: "We send one email with the link to this report.",
    submit: "Send me the report",
  },
  price_alert: {
    heading: "Tell me when prices drop for my stack",
    intro:
      "We email you when a provider changes prices for the models in this report.",
    submit: "Tell me when prices drop",
  },
};

const SPEND_BANDS = [
  ["", "Prefer not to say"],
  ["<1k", "Under $1,000"],
  ["1k-10k", "$1,000 to $10,000"],
  ["10k-50k", "$10,000 to $50,000"],
  ["50k+", "Over $50,000"],
] as const;

const FAILURE: Record<Extract<Result, { ok: false }>["error"], string> = {
  invalid: "Check the fields and try again.",
  rate_limited: "Too many attempts from this network. Try again in an hour.",
  server:
    "Something went wrong on our side. Your report link still works; try again in a minute.",
};

const button =
  "min-h-11 rounded-lg px-5 font-medium transition-[color,background-color] duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50";

export function LeadForm(props: {
  reportId: string;
  variant: Variant;
  offerCall: boolean;
  meetingUrl: string | null;
  // The Server Action. Replaced only to check the form without a database.
  action?: typeof saveLead;
}) {
  const { reportId, variant, offerCall, meetingUrl, action = saveLead } = props;
  const copy = COPY[variant];
  const id = useId();
  const ids = {
    heading: `${id}-heading`,
    email: `${id}-email`,
    company: `${id}-company`,
    role: `${id}-role`,
    spend: `${id}-spend`,
    call: `${id}-call`,
    honeypot: `${id}-extra`,
  };
  const [wantsCall, setWantsCall] = useState(false);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false); // state lags a fast double submit; this does not
  const [emailError, setEmailError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [done, setDone] = useState<{ call: boolean }>();
  const emailInput = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLOutputElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (done) confirmation.current?.focus();
  }, [done]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current) return;
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const email = text("email").trim();
    if (!leadSchema.shape.email.safeParse(email).success) {
      // Render the error first, so the focused field is announced with it.
      flushSync(() => {
        setEmailError("Enter a valid email address");
        setFormError(undefined);
      });
      emailInput.current?.focus();
      return;
    }
    setEmailError(undefined);
    setFormError(undefined);
    inFlight.current = true;
    setSending(true);
    const call = offerCall && wantsCall;
    let result: Result;
    try {
      result = await action({
        email,
        company: text("company"),
        role: text("role"),
        spendBand: text("spendBand") || undefined,
        kind: variant,
        wantsCall: call,
        reportId,
        website: text("rs_extra"), // the honeypot
      });
    } catch {
      result = { ok: false, error: "server" }; // offline, or the request failed
    }
    inFlight.current = false;
    setSending(false);
    if (result.ok) return setDone({ call });
    // Render the message first, so focusing it announces it.
    const message = FAILURE[result.error];
    flushSync(() => setFormError(message));
    alert.current?.focus();
  }

  return (
    <section
      id="save"
      aria-labelledby={ids.heading}
      className="relative scroll-mt-6 rounded-xl border border-hairline bg-surface p-6"
    >
      <h2 id={ids.heading} className="text-lg font-semibold">
        {copy.heading}
      </h2>
      <p className="mt-1 text-sm text-muted">{copy.intro}</p>

      {/* Always rendered, so the confirmation lands in an existing live region. */}
      <output
        ref={confirmation}
        tabIndex={done ? -1 : undefined}
        // The margin is on the focused element, so its focus ring clears the
        // intro line instead of touching it.
        className={`block rounded-lg ${done ? "mt-4" : ""}`}
      >
        {done && (
          <span className="flex flex-col gap-1 rounded-lg bg-accent-tint p-4">
            {/* One message, true whatever the email does: the answer never
                says whether the address was already stored or was emailed. */}
            <span className="font-medium">
              Saved. We are emailing you the link now. If it does not arrive,
              this page's address is your report, so keep it.
            </span>
            {done.call &&
              (meetingUrl ? (
                <a
                  href={meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center self-start font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                >
                  Pick a time for the call
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <span>We will email you to arrange the call.</span>
              ))}
          </span>
        )}
      </output>

      {!done && (
        // method="post": before hydration, or without JavaScript, the browser
        // submits the form itself; as GET it would put the email, company
        // and role in the URL, the history and request logs.
        <form
          method="post"
          noValidate
          onSubmit={submit}
          className="mt-6 flex flex-col gap-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={ids.email} label="Email" error={emailError} wide>
              <input
                {...aria(ids.email, emailError)}
                ref={emailInput}
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                className={control}
              />
            </Field>
            <Field id={ids.company} label="Company (optional)">
              <input
                {...aria(ids.company)}
                name="company"
                type="text"
                autoComplete="organization"
                maxLength={120}
                className={control}
              />
            </Field>
            <Field id={ids.role} label="Role (optional)">
              <input
                {...aria(ids.role)}
                name="role"
                type="text"
                autoComplete="organization-title"
                maxLength={120}
                className={control}
              />
            </Field>
            <Field id={ids.spend} label="Monthly LLM spend" wide>
              <select {...aria(ids.spend)} name="spendBand" className={control}>
                {SPEND_BANDS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {offerCall && (
            <Check
              id={ids.call}
              label="I would like a call with Meterline about committed capacity"
              checked={wantsCall}
              disabled={false}
              inferred={false}
              onChange={setWantsCall}
            />
          )}

          {/* Honeypot. Moved off-screen, not display:none or type="hidden":
              simple bots fill every text input in the markup but skip the
              ones hidden in those obvious ways. aria-hidden keeps it from
              screen readers, tabIndex -1 from the keyboard, and
              autoComplete off from autofill. Its name and label match no
              autofill or password-manager field ("website" could be filled
              from a saved identity); the action still receives it as
              `website`. A person never fills it. */}
          <div
            aria-hidden="true"
            className="absolute -left-[10000px] top-0 h-px w-px overflow-hidden"
          >
            <label htmlFor={ids.honeypot}>Leave this field empty</label>
            <input
              id={ids.honeypot}
              name="rs_extra"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-muted">
              Your email and company are never shown on the public report.
            </p>
            <button
              type="submit"
              disabled={sending}
              className={`${button} shrink-0 bg-accent text-white hover:bg-accent-hover`}
            >
              {sending ? "Sending…" : copy.submit}
            </button>
          </div>
          {formError && (
            <p
              ref={alert}
              role="alert"
              tabIndex={-1}
              className="rounded text-[13px] font-medium text-danger"
            >
              {formError}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
