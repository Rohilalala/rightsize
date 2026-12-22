"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { saveLead } from "@/app/actions";
import { control } from "@/components/control";
import { aria, Check, Field } from "@/components/formParts";
import { LEAD_LIMITS } from "@/schema/leadLimits";
import {
  CALL_SAVED,
  emailProblem,
  leadFrom,
  leadOutcome,
  type Outcome,
} from "./leadOutcome";

type Variant = "save_report" | "price_alert";

const COPY: Record<
  Variant,
  { heading: string; intro: string; submit: string }
> = {
  save_report: {
    heading: "Email me this report",
    intro: "We will try to email you the link to this report.",
    submit: "Send me the report",
  },
  price_alert: {
    heading: "Tell me when prices drop for my stack",
    // A stored request: nothing sends price-change emails yet.
    intro:
      "Ask to be told when a price change would move this report. We keep your request with your email; price-change emails are not automated yet.",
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

const button =
  "min-h-11 rounded-full px-5 text-center font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50";

export function LeadForm(props: {
  reportId: string;
  variant: Variant;
  offerCall: boolean;
  meetingUrl: string | null;
  // Starts every element ID, as on the rest of the report page: Next can
  // keep two report pages alive at once. The section is `{idPrefix}-save`,
  // the target of the report's two lead links.
  idPrefix: string;
  // The Server Action. Replaced only to check the form without a database.
  action?: typeof saveLead;
}) {
  const { reportId, variant, offerCall, meetingUrl, action = saveLead } = props;
  const copy = COPY[variant];
  const id = `${props.idPrefix}-lead`;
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
  const [done, setDone] = useState<{ message: string; call: boolean }>();
  const emailInput = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLOutputElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (done) confirmation.current?.focus();
  }, [done]);

  // Shows an outcome (leadOutcome.ts). An error is rendered first, so the
  // element that then takes focus is announced with its message.
  function show(outcome: Outcome, call: boolean) {
    if (outcome.kind === "success")
      return setDone({ message: outcome.message, call });
    const toEmail = outcome.focus === "email";
    flushSync(() => {
      setEmailError(toEmail ? outcome.message : undefined);
      setFormError(toEmail ? undefined : outcome.message);
    });
    (toEmail ? emailInput : alert).current?.focus();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current) return;
    const call = offerCall && wantsCall;
    const lead = leadFrom(new FormData(e.currentTarget), {
      reportId,
      kind: variant,
      wantsCall: call,
    });
    const problem = emailProblem(lead.email);
    if (problem) return show(problem, call);
    setEmailError(undefined);
    setFormError(undefined);
    inFlight.current = true;
    setSending(true);
    const outcome = await leadOutcome(() => action(lead));
    inFlight.current = false;
    setSending(false);
    show(outcome, call);
  }

  return (
    <section
      id={`${props.idPrefix}-save`}
      aria-labelledby={ids.heading}
      data-rise=""
      className="relative rounded-surface bg-surface p-6 shadow-surface max-[480px]:p-4"
    >
      <h2 id={ids.heading} className="text-2xl font-semibold tracking-name">
        {copy.heading}
      </h2>
      <p className="mt-1 text-sm text-muted">{copy.intro}</p>
      {variant === "price_alert" && offerCall && (
        <p className="mt-1 text-sm text-muted">
          To ask for a call with Meterline, tick the box below.
        </p>
      )}

      {/* Always rendered, so the confirmation lands in an existing live region. */}
      <output
        ref={confirmation}
        tabIndex={done ? -1 : undefined}
        // The margin is on the focused element, so its focus ring clears the
        // intro line instead of touching it.
        className={`block rounded-row ${done ? "mt-4" : ""}`}
      >
        {done && (
          <span className="flex flex-col gap-1 rounded-row p-4 ring-1 ring-inset ring-control">
            <span className="font-name tracking-name">{done.message}</span>
            {done.call &&
              (meetingUrl ? (
                <a
                  href={meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center self-start font-name tracking-name underline underline-offset-4"
                >
                  Pick a time for the call
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <span>{CALL_SAVED}</span>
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
                maxLength={LEAD_LIMITS.email}
                className={control}
              />
            </Field>
            <Field id={ids.company} label="Company (optional)">
              <input
                {...aria(ids.company)}
                name="company"
                type="text"
                autoComplete="organization"
                maxLength={LEAD_LIMITS.company}
                className={control}
              />
            </Field>
            <Field id={ids.role} label="Role (optional)">
              <input
                {...aria(ids.role)}
                name="role"
                type="text"
                autoComplete="organization-title"
                maxLength={LEAD_LIMITS.role}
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
            <p className="text-[15px] text-muted">
              Your email and company are never shown on the public report.
            </p>
            <button
              type="submit"
              disabled={sending}
              className={`${button} shrink-0 bg-action text-on-action hover:bg-action-hover`}
            >
              {sending ? "Sending…" : copy.submit}
            </button>
          </div>
          <noscript>
            <p className="text-[15px] font-medium">
              Saving by email needs JavaScript. This page's address is your
              report, so you can keep that instead.
            </p>
          </noscript>
          {formError && (
            <p
              ref={alert}
              role="alert"
              tabIndex={-1}
              className="rounded text-[15px] font-medium text-danger"
            >
              {formError}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
