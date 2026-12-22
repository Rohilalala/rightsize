"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { secondary } from "@/components/control";
import { DESCRIBE_EVENT } from "@/components/home/HeroDemo";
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
  // A failure is announced by a live region; `seq` changes on every attempt,
  // so the same message said twice is announced twice.
  const [failure, setFailure] = useState<{ text: string; seq: number }>();
  // A success is announced by moving focus to it, so it is not a live region.
  const [filled, setFilled] = useState("");
  // The row is closed until the visitor opens it; view state, never saved.
  const [open, setOpen] = useState(false);
  const request = useRef<AbortController | null>(null);
  const filledRef = useRef<HTMLParagraphElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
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
    setFilled("");
    const fail = (reason: IntakeFailure) =>
      setFailure((f) => ({
        text: INTAKE_MESSAGES[reason],
        seq: (f?.seq ?? 0) + 1,
      }));
    if (text.trim() === "") return fail("empty");
    if (text.length > MAX_DESCRIPTION) return fail("too_long");

    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setFailure(undefined);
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
    // Render the message, then move focus to it so it is read out once.
    flushSync(() => setFilled(filledMessage(result.lines.length, leftOut)));
    filledRef.current?.focus();
  }

  // The hero's sample sentence was pressed: open here, starting from that
  // sentence when nothing has been typed, selected so typing replaces it.
  const onDescribe = useRef<(sample: string) => void>(undefined);
  useEffect(() => {
    onDescribe.current = (sample) => {
      flushSync(() => {
        setOpen(true);
        if (text === "") change(sample);
      });
      const box = document.getElementById(`${id}-text`);
      if (!(box instanceof HTMLTextAreaElement)) return;
      box.focus({ preventScroll: true });
      if (box.value === sample) box.select();
      box.scrollIntoView({ block: "center" });
    };
  });
  useEffect(() => {
    const on = (e: Event) => onDescribe.current?.((e as CustomEvent).detail);
    window.addEventListener(DESCRIBE_EVENT, on);
    return () => window.removeEventListener(DESCRIBE_EVENT, on);
  }, []);

  // Locked only while reading: closing then would hide the live region
  // before the answer is announced. After an answer, Close dismisses it.
  const locked = open && pending;
  function toggle() {
    if (locked) return;
    if (!open) return setOpen(true);
    // The message has been announced (and a success focused); closing
    // dismisses it, so reopening shows only the typed text.
    flushSync(() => {
      setOpen(false);
      setFailure(undefined);
      setFilled("");
    });
    // Focus may have been on the message, now hidden: keep it on the toggle.
    toggleRef.current?.focus();
  }
  const length = text?.length ?? 0;
  const over = length > MAX_DESCRIPTION;
  return (
    <div
      aria-busy={pending || undefined}
      className={`rounded-row px-[13px] max-[480px]:px-3 ${open ? "pb-5" : "hover:bg-ink/6"}`}
    >
      <div className="flex min-h-14 items-center justify-between gap-3 py-1.5">
        <label
          htmlFor={`${id}-text`}
          className="block text-sm font-name tracking-name"
        >
          Describe your workload in your own words (optional)
        </label>
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          aria-disabled={locked || undefined}
          aria-describedby={locked ? `${id}-wait` : undefined}
          onClick={toggle}
          className={`min-h-11 min-w-16 shrink-0 rounded-full px-4 text-center text-sm font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none ${secondary}`}
        >
          {open ? "Close" : "Open"}
          <span className="sr-only"> the description box</span>
        </button>
      </div>
      {locked && (
        <p
          id={`${id}-wait`}
          className="-mt-1 pb-2 text-right text-[13px] text-muted"
        >
          Wait for the AI helper to finish.
        </p>
      )}
      {/* Closed, everything below is `hidden`: out of the tab order and away
          from assistive technology. Messages only follow the button in here. */}
      <div id={`${id}-body`} hidden={!open}>
        <textarea
          id={`${id}-text`}
          rows={4}
          value={text ?? ""}
          onChange={(e) => change(e.target.value)}
          placeholder="We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
          aria-invalid={over || undefined}
          aria-describedby={`${id}-help ${id}-count`}
          // Four 24 px lines plus padding and border is 114 px; 120 px leaves
          // room, so the first line is never cut off. Resizable, never below that.
          className="mt-1 block min-h-30 w-full resize-y rounded-row border border-control bg-well px-3 py-2 text-base leading-6 placeholder:text-muted aria-invalid:border-2 aria-invalid:border-danger"
        />
        <div className="mt-1.5 flex items-start justify-between gap-4 text-[13px]">
          <p id={`${id}-help`} className="text-muted">
            An AI model reads this once to fill in the form below. You check
            every field before anything is calculated.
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
          {over
            ? `Over the ${MAX_DESCRIPTION.toLocaleString("en-US")} character limit.`
            : ""}
        </span>
        <button
          type="button"
          onClick={submit}
          // aria-disabled, not disabled: the button keeps focus while waiting.
          aria-disabled={pending || undefined}
          className={`${button} ${secondary} mt-4`}
        >
          {pending ? "Reading…" : "Fill the form from this"}
        </button>
        {/* A polite live region (role status), always in the page; empty, it
          takes no space. A new key replaces the text node, which is announced
          even when the words are the same as last time. */}
        <output className="mt-3 block rounded-row bg-warning-tint px-3 py-2 text-sm text-warning-ink empty:m-0 empty:p-0">
          {failure && <span key={failure.seq}>{failure.text}</span>}
        </output>
        {filled && (
          <p
            ref={filledRef}
            tabIndex={-1}
            className="mt-3 rounded-row ring-1 ring-inset ring-control px-3 py-2 text-sm text-ink"
          >
            {filled}
          </p>
        )}
      </div>
    </div>
  );
}
