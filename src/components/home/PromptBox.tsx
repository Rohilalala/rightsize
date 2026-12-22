"use client";

import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { PROMPT_WORDS } from "@/app/prompt";
import { secondary } from "@/components/control";
import { useFill } from "@/components/form/fill";
import { RollingWord } from "@/components/motion/RollingWord";
import { RollLabel } from "@/components/motion/RollLabel";
// Client-safe contract only: no prompt, model schema, or server code.
import {
  INTAKE_MESSAGES,
  type IntakeFailure,
  type IntakeResponse,
  MAX_DESCRIPTION,
  readIntakeResponse,
} from "@/intake/shared";
import {
  BLANK,
  NEEDED,
  SPOT_KEYS,
  type SpotKey,
  type SpotModel,
  spot,
} from "./spot";

const DESCRIBE_KEY = "describe:v1";

// The first thing on the home page: write what you run in plain English. On
// submit the server reads it once with AI and the lines go into the form
// below for the visitor to check; nothing is calculated before that. Every
// failure leaves the text and the form as they were. While the visitor
// types, a checklist shows what the text already covers (spot.ts: patterns
// in the browser, no AI, no request); pressing a missing part adds a
// sentence with a gap to fill.
export function PromptBox(props: {
  words: typeof PROMPT_WORDS;
  cta: string;
  note: string;
  examples: { label: string; text: string }[];
  models: SpotModel[];
}) {
  const { words: w, examples } = props;
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  // null until local storage has been read; nothing is written before that.
  const [text, setText] = useState<string | null>(null);
  const [checked, setChecked] = useState("");
  const [pending, setPending] = useState(false);
  // A failure is announced by a live region; `seq` changes on every attempt,
  // so the same message said twice is announced twice.
  const [failure, setFailure] = useState<{ text: string; seq: number }>();
  const request = useRef<AbortController | null>(null);
  const fill = useFill();

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(DESCRIBE_KEY);
    } catch {
      // Storage blocked by the browser: start empty.
    }
    // Typed before the page's scripts ran: that wins.
    setText(box.current?.value || saved || "");
    return () => request.current?.abort();
  }, []);

  // The checklist follows a short pause in typing, so it does not flicker
  // through every digit of a number.
  useEffect(() => {
    const timer = setTimeout(() => setChecked(text ?? ""), 180);
    return () => clearTimeout(timer);
  }, [text]);

  function change(value: string) {
    if (text === null) return;
    setText(value);
    setFailure(undefined);
    try {
      localStorage.setItem(DESCRIBE_KEY, value);
    } catch {
      // Storage full or blocked: the text just won't persist.
    }
  }

  async function submit() {
    if (request.current || text === null) return; // one request at a time
    const fail = (reason: IntakeFailure) =>
      setFailure((f) => ({
        text: INTAKE_MESSAGES[reason],
        seq: (f?.seq ?? 0) + 1,
      }));
    if (text.trim() === "") {
      box.current?.focus();
      return fail("empty");
    }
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
    fill.current?.(result.lines);
  }

  // Enter sends, Shift+Enter starts a new line; never while an input method
  // is composing a character.
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  }

  function put(value: string, select?: string) {
    flushSync(() => change(value));
    const el = box.current;
    if (!el) return;
    el.focus();
    const at = select ? value.lastIndexOf(select) : -1;
    if (at >= 0 && select) el.setSelectionRange(at, at + select.length);
    else el.setSelectionRange(value.length, value.length);
  }
  const add = (key: SpotKey) =>
    put(`${(text ?? "").trimEnd()} ${w.parts[key].add}`.trimStart(), BLANK);

  const { found, vagueModel } = spot(checked, props.models);
  const missing = NEEDED.filter((k) => !found[k]);
  const covered = SPOT_KEYS.filter((k) => found[k]).length;
  const status =
    checked.trim() === ""
      ? w.start
      : missing.length > 0
        ? `${w.still} ${missing.map((k) => w.parts[k].name.toLowerCase()).join(` ${w.and} `)}`
        : covered === SPOT_KEYS.length
          ? w.complete
          : w.enough;

  const value = text ?? "";
  const over = value.length > MAX_DESCRIPTION;
  // The visitor's own words are never replaced by an example.
  const own = value.trim() !== "" && !examples.some((e) => e.text === value);

  return (
    <div id="describe" className="w-full scroll-mt-28">
      <div
        className="prompt-box text-left"
        data-reading={pending ? "" : undefined}
        aria-busy={pending || undefined}
      >
        <label htmlFor={`${id}-text`} className="sr-only">
          {w.label}
        </label>
        <textarea
          ref={box}
          id={`${id}-text`}
          rows={3}
          value={value}
          onChange={(e) => change(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={w.placeholder}
          aria-invalid={over || undefined}
          aria-describedby={`${id}-status`}
          className="block max-h-80 min-h-28 w-full resize-none bg-transparent px-6 pt-6 text-xl/8 outline-none [field-sizing:content] placeholder:text-muted max-sm:px-4 max-sm:pt-4 max-sm:text-lg/7"
        />

        <ul
          aria-label={w.checklist}
          // One row that scrolls sideways on a phone, so the button stays in
          // view.
          className="flex flex-wrap gap-2 px-5 pt-2 pb-4 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-3 max-sm:[scrollbar-width:none]"
        >
          {SPOT_KEYS.map((key) => {
            const { name } = w.parts[key];
            const is = found[key];
            const needed = NEEDED.includes(key);
            return (
              <li key={key} className="shrink-0 whitespace-nowrap">
                {is ? (
                  <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-4 text-sm font-name tracking-name text-on-action">
                    <Glyph d="M3 8.5l3.2 3.2L13 5" />
                    {name}
                    <span className="sr-only">: </span>
                    <RollingWord value={is} className="font-normal" />
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => add(key)}
                    className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-dashed px-4 text-sm font-name tracking-name transition-[color,background-color] duration-150 hover:bg-action hover:text-on-action motion-reduce:transition-none ${needed ? "border-amber text-warning-ink" : "border-control text-muted"}`}
                  >
                    <Glyph d="M8 3.5v9M3.5 8h9" />
                    {name}
                    {key === "model" && vagueModel && (
                      <span className="font-normal">{w.which}</span>
                    )}
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex items-center justify-between gap-4 border-t border-hairline px-5 py-4 max-sm:flex-col max-sm:items-stretch max-sm:px-3">
          <div className="flex min-w-0 items-center gap-4">
            <span aria-hidden="true" className="flex h-7 shrink-0 gap-[5px]">
              {SPOT_KEYS.map((key, i) => (
                <span
                  key={key}
                  className={`w-[3px] rounded-full transition-[background-color,transform] duration-300 motion-reduce:transition-none ${i < covered ? "bg-ink" : "scale-y-[0.55] bg-hairline"}`}
                />
              ))}
            </span>
            <p id={`${id}-status`} aria-live="polite" className="text-sm">
              {status}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-4 max-sm:justify-between">
            {value.length > MAX_DESCRIPTION * 0.8 && (
              <p
                className={`text-sm tabular-nums ${over ? "font-medium text-danger" : "text-muted"}`}
              >
                {value.length.toLocaleString("en-US")} /{" "}
                {MAX_DESCRIPTION.toLocaleString("en-US")}
              </p>
            )}
            <button
              type="button"
              onClick={submit}
              // aria-disabled, not disabled: the button keeps focus while
              // waiting.
              aria-disabled={pending || undefined}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-action px-6 text-center font-name tracking-name text-on-action transition-[color,background-color] duration-150 hover:bg-action-hover motion-reduce:transition-none max-sm:flex-1"
            >
              <RollLabel>{pending ? w.reading : props.cta}</RollLabel>
              <Glyph d="M8 13V3.5M3.5 8L8 3.5 12.5 8" />
            </button>
          </div>
        </div>
      </div>

      {/* A polite live region (role status), always in the page; empty, it
          takes no space. A new key replaces the text node, which is announced
          even when the words are the same as last time. */}
      <output className="mt-3 block rounded-row px-4 py-3 text-left text-warning-ink ring-1 ring-inset ring-amber empty:m-0 empty:p-0 empty:ring-0">
        {failure && <span key={failure.seq}>{failure.text}</span>}
      </output>

      <div
        className={`mt-5 flex flex-wrap items-center justify-center gap-2 ${own ? "invisible" : ""}`}
      >
        <p className="mr-2 text-sm text-muted max-sm:w-full">{w.tryOne}</p>
        {examples.map((e) => (
          <button
            key={e.label}
            type="button"
            onClick={() => put(e.text)}
            className={`min-h-11 cursor-pointer rounded-full px-4 text-center text-sm font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none ${secondary}`}
          >
            {e.label}
          </button>
        ))}
      </div>
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-6 text-sm text-muted">
        <span>{props.note}</span>
        <span>{w.local}</span>
        <a
          href="#workload"
          className="inline-flex min-h-11 items-center text-ink underline underline-offset-4"
        >
          {w.manual}
        </a>
      </p>
    </div>
  );
}

function Glyph({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4 shrink-0 fill-none stroke-current"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}
