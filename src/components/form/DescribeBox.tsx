"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
// Client-safe contract only: no prompt, model schema, or server code.
import {
  INTAKE_MESSAGES,
  type IntakeFailure,
  type IntakeResponse,
  MAX_DESCRIPTION,
  readIntakeResponse,
} from "@/intake/shared";
import type { DraftLine } from "@/schema/workload";
import { filledMessage } from "./merge";
import { button } from "./WorkloadForm";

const DESCRIBE_KEY = "describe:v1";

// The optional AI helper: the visitor describes the workload, the server reads
// it once, and the returned lines go into the form for the visitor to check.
// Every failure leaves the form and the typed text as they were.
export function DescribeBox(props: {
  // Puts the lines into the form; returns how many did not fit.
  onFill: (lines: DraftLine[]) => number;
}) {
  const id = useId();
  // null until local storage has been read; nothing is written before that.
  const [text, setText] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const request = useRef<AbortController | null>(null);
  const status = useRef<HTMLOutputElement>(null);
  // The answer arrives seconds later; fill the form as it is then, not as it
  // was when the button was pressed.
  const onFill = useRef(props.onFill);
  useEffect(() => {
    onFill.current = props.onFill;
  });

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(DESCRIBE_KEY);
    } catch {
      // Storage blocked by the browser: start empty.
    }
    setText(saved ?? "");
    return () => request.current?.abort();
  }, []);

  function change(value: string) {
    if (text === null) return;
    setText(value);
    try {
      localStorage.setItem(DESCRIBE_KEY, value);
    } catch {
      // Storage full or blocked: the text just won't persist.
    }
  }

  async function submit() {
    if (request.current || text === null) return; // one request at a time
    const fail = (reason: IntakeFailure) =>
      setMessage({ ok: false, text: INTAKE_MESSAGES[reason] });
    if (text.trim() === "") return fail("empty");
    if (text.length > MAX_DESCRIPTION) return fail("too_long");

    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setMessage(undefined);
    let result: IntakeResponse;
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text }),
        signal: controller.signal,
      });
      result = readIntakeResponse(await response.json().catch(() => null));
    } catch {
      result = { ok: false, reason: "gateway_error" };
    } finally {
      request.current = null;
    }
    if (controller.signal.aborted) return; // unmounted
    setPending(false);
    if (!result.ok) return fail(result.reason);

    const leftOut = onFill.current(result.lines);
    // Render the message, then move focus to it so it is read out.
    flushSync(() =>
      setMessage({
        ok: true,
        text: filledMessage(result.lines.length, leftOut),
      }),
    );
    status.current?.focus();
  }

  const length = text?.length ?? 0;
  const over = length > MAX_DESCRIPTION;
  return (
    <div
      aria-busy={pending || undefined}
      className="rounded-xl border border-hairline bg-surface p-6"
    >
      <label htmlFor={`${id}-text`} className="block text-sm font-medium">
        Or describe your workload in your own words
      </label>
      <textarea
        id={`${id}-text`}
        rows={4}
        value={text ?? ""}
        onChange={(e) => change(e.target.value)}
        placeholder="We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
        aria-invalid={over || undefined}
        aria-describedby={`${id}-help ${id}-count`}
        className="mt-1.5 block min-h-28 w-full resize-y rounded-lg border border-control bg-surface px-3 py-2 text-base placeholder:text-muted aria-invalid:border-2 aria-invalid:border-danger"
      />
      <div className="mt-1.5 flex items-start justify-between gap-4 text-[13px]">
        <p id={`${id}-help`} className="text-muted">
          An AI model reads this once to fill in the form below. You check every
          field before anything is calculated.
        </p>
        <p
          id={`${id}-count`}
          className={`shrink-0 font-mono tabular-nums ${over ? "font-medium text-danger" : "text-muted"}`}
        >
          {length.toLocaleString("en-US")} /{" "}
          {MAX_DESCRIPTION.toLocaleString("en-US")}
        </p>
      </div>
      {/* Changes only when the limit is crossed, so it is read out once. */}
      <span aria-live="polite" className="sr-only">
        {over ? "Over the 2,000 character limit." : ""}
      </span>
      <button
        type="button"
        onClick={submit}
        // aria-disabled, not disabled: the button keeps focus while waiting.
        aria-disabled={pending || undefined}
        className={`${button} mt-4 border border-accent bg-surface text-accent hover:bg-accent-tint aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-surface`}
      >
        {pending ? "Reading…" : "Fill the form from this"}
      </button>
      {/* A polite live region (role status), always in the page so each new
          message is read out; empty, it takes no space. */}
      <output
        ref={status}
        tabIndex={-1}
        className={`mt-3 block rounded-lg px-3 py-2 text-sm empty:m-0 empty:p-0 ${message?.ok ? "bg-accent-tint text-ink" : "bg-warning-tint text-warning-ink"}`}
      >
        {message?.text}
      </output>
    </div>
  );
}
