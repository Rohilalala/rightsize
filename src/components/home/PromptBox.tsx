"use client";

import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { PROMPT_WORDS } from "@/app/prompt";
import { secondary } from "@/components/control";
import { useFill } from "@/components/form/fill";
import { RollingWord } from "@/components/motion/RollingWord";
import { RollLabel } from "@/components/motion/RollLabel";
import type { TOKEN_DEFAULTS } from "@/data/defaults";
// Client-safe contract only: no prompt, model schema, or server code.
import {
  INTAKE_MESSAGES,
  type IntakeResponse,
  MAX_DESCRIPTION,
  readIntakeResponse,
} from "@/intake/shared";
import { Answers } from "./Answers";
import { FollowUp } from "./FollowUp";
import { Glyph } from "./Glyph";
import { ModelPicker } from "./ModelPicker";
import {
  optionsFor,
  type PartsContext,
  toAsk,
  withAnswer,
  written,
} from "./parts";
import {
  BLANK,
  dropGaps,
  NEEDED,
  SPOT_KEYS,
  type SpotKey,
  type SpotModel,
  spot,
} from "./spot";

const DESCRIBE_KEY = "describe:v1";
// The chat adds our own sentences to the text: above this they could push it
// past the limit after every question, so it is sent as it is instead.
const CHAT_UP_TO = MAX_DESCRIPTION - 400;

// The first thing on the home page: write what you run in plain English. If
// something is missing when the button is pressed, a short chat asks for it
// (FollowUp.tsx). Then the server reads it once with AI and the lines go into the form
// below for the visitor to check; nothing is calculated before that. Every
// failure leaves the text and the form as they were. While the visitor
// types, a checklist shows what the text already covers (spot.ts: patterns
// in the browser, no AI, no request); pressing a part shows the answers the
// calculator can use, and picking one writes a sentence into the text.
export function PromptBox(props: {
  words: typeof PROMPT_WORDS;
  cta: string;
  note: string;
  examples: { label: string; text: string }[];
  models: SpotModel[];
  sizes: typeof TOKEN_DEFAULTS;
}) {
  const { words: w, examples } = props;
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  // null until local storage has been read; nothing is written before that.
  const [text, setText] = useState<string | null>(null);
  const [checked, setChecked] = useState("");
  // The part whose answers are showing.
  const [asking, setAsking] = useState<SpotKey | null>(null);
  // The follow-up questions are showing in place of the text.
  const [chatting, setChatting] = useState(false);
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
    setText(box.current?.value || dropGaps(saved ?? ""));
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

  // Sends the description to the AI helper once and puts its lines into the
  // form; the message to show when that failed.
  async function send(description: string): Promise<string | undefined> {
    if (description.length > MAX_DESCRIPTION) return INTAKE_MESSAGES.too_long;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    let result: IntakeResponse;
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
        signal: controller.signal,
      });
      result = readIntakeResponse(await response.json().catch(() => null));
    } catch {
      result = { ok: false, reason: "gateway_error" };
    } finally {
      request.current = null;
    }
    setPending(false);
    // Left the page while it read: Next keeps the page and only runs the
    // cleanup, so put the box back to its editable text for the return.
    if (controller.signal.aborted) {
      setChatting(false);
      return undefined;
    }
    if (!result.ok) return INTAKE_MESSAGES[result.reason];
    setChatting(false);
    fill.current?.(result.lines);
    return undefined;
  }

  async function submit() {
    if (request.current || text === null) return; // one request at a time
    const fail = (message: string) =>
      setFailure((f) => ({ text: message, seq: (f?.seq ?? 0) + 1 }));
    const description = dropGaps(text);
    if (description !== text) change(description);
    if (description.trim() === "") {
      box.current?.focus();
      return fail(INTAKE_MESSAGES.empty);
    }
    if (description.length > MAX_DESCRIPTION)
      return fail(INTAKE_MESSAGES.too_long);
    setFailure(undefined);
    setAsking(null);
    if (
      description.length <= CHAT_UP_TO &&
      toAsk(description, props.models).length > 0
    )
      return setChatting(true);
    const failed = await send(description);
    if (failed) fail(failed);
  }

  function edit() {
    flushSync(() => setChatting(false));
    const el = box.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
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

  const value = text ?? "";
  const { found, unclear, names } = spot(checked, props.models);
  const ctx: PartsContext = {
    words: w,
    models: props.models,
    sizes: props.sizes,
  };
  function pick(key: SpotKey, sentence: string) {
    // Each part is written once: a new pick replaces the last one, and
    // picking the same answer again takes it out.
    // A gap to fill in is only selected again.
    const gap = sentence.includes(BLANK);
    const again = !gap && written(key, value, ctx) === sentence;
    const next = withAnswer(key, again ? "" : sentence, value, ctx);
    setAsking(null);
    if (gap) return put(next, BLANK);
    // Focus returns to the part, not the text: on a phone that would open the
    // keyboard after every pick.
    flushSync(() => {
      change(next);
      setChecked(next);
    });
    document.getElementById(`${id}-${key}`)?.focus();
  }
  function close() {
    const key = asking;
    flushSync(() => setAsking(null));
    if (key) document.getElementById(`${id}-${key}`)?.focus();
  }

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
        {chatting ? (
          <FollowUp
            ctx={ctx}
            text={value}
            onText={(next) => {
              change(next);
              setChecked(next);
            }}
            onDone={send}
            onEdit={edit}
          />
        ) : (
          <>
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
              className="block max-h-80 min-h-28 w-full resize-none bg-transparent px-6 pt-6 pb-3 text-xl/8 outline-none [field-sizing:content] placeholder:text-muted max-sm:px-4 max-sm:pt-4 max-sm:text-lg/7"
            />

            <ul
              aria-label={w.checklist}
              // One row that scrolls sideways on a phone, so the button stays in
              // view.
              className="flex flex-wrap gap-2 px-5 pt-2 pb-4 max-sm:relative max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-3 max-sm:[scrollbar-width:none]"
            >
              {SPOT_KEYS.map((key) => {
                const { name } = w.parts[key];
                const is = found[key];
                const needed = NEEDED.includes(key);
                return (
                  <li key={key} className="shrink-0 whitespace-nowrap">
                    {is && !written(key, value, ctx) ? (
                      <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-4 text-sm font-name tracking-name text-on-action">
                        <Glyph d="M3 8.5l3.2 3.2L13 5" />
                        {name}
                        <span className="sr-only">: </span>
                        <RollingWord value={is} className="font-normal" />
                      </span>
                    ) : (
                      <button
                        id={`${id}-${key}`}
                        type="button"
                        aria-expanded={asking === key}
                        aria-controls={
                          asking === key ? `${id}-answers` : undefined
                        }
                        onClick={() => setAsking(asking === key ? null : key)}
                        onKeyDown={(e) => e.key === "Escape" && close()}
                        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none ${
                          is
                            ? "bg-action text-on-action hover:bg-action-hover"
                            : `border border-dashed hover:bg-action hover:text-on-action ${asking === key ? "border-ink text-ink" : needed || unclear.includes(key) ? "border-amber text-warning-ink" : "border-control text-muted"}`
                        }`}
                      >
                        <Glyph
                          d={is ? "M3 8.5l3.2 3.2L13 5" : "M8 3.5v9M3.5 8h9"}
                        />
                        {name}
                        {is && (
                          <>
                            <span className="sr-only">: </span>
                            <RollingWord value={is} className="font-normal" />
                            <Glyph d="M4.5 6.5L8 10l3.5-3.5" />
                          </>
                        )}
                        {!is && unclear.includes(key) && (
                          <span className="font-normal">{w.which}</span>
                        )}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            {asking && (
              // biome-ignore lint/a11y/noStaticElementInteractions: Escape only, for the buttons inside
              <div
                id={`${id}-answers`}
                onKeyDown={(e) => e.key === "Escape" && close()}
                className="answers border-t border-hairline px-6 py-5 max-sm:px-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p
                      id={`${id}-ask`}
                      className="text-lg font-name tracking-name"
                    >
                      {w.parts[asking].ask}
                    </p>
                    {w.parts[asking].note && (
                      <p className="mt-0.5 max-w-[60ch] text-[15px]/[22px] text-muted">
                        {w.parts[asking].note}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    className="-mt-2 -mr-3 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[color,background-color] duration-150 hover:bg-action hover:text-on-action motion-reduce:transition-none"
                  >
                    <Glyph d="M4 4l8 8M12 4l-8 8" />
                    <span className="sr-only">{w.close}</span>
                  </button>
                </div>
                <div className="mt-3">
                  {asking === "model" ? (
                    <ModelPicker
                      words={w}
                      models={props.models}
                      only={optionsFor("model", value, ctx).map((o) => o.label)}
                      picked={found.model}
                      labelledBy={`${id}-ask`}
                      onPick={(name) =>
                        pick("model", w.modelIs.replace(BLANK, name))
                      }
                    />
                  ) : (
                    <Answers
                      labelledBy={`${id}-ask`}
                      options={optionsFor(asking, value, ctx)}
                      picked={(o) => value.includes(o.add)}
                      onPick={(o) => pick(asking, o.add)}
                    />
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-6 text-[15px] text-muted">
                  {w.parts[asking].gap && (
                    <button
                      type="button"
                      onClick={() => pick(asking, w.parts[asking].gap ?? "")}
                      className="min-h-11 cursor-pointer text-ink underline underline-offset-4"
                    >
                      {w.exact}
                    </button>
                  )}
                  {!NEEDED.includes(asking) && <p className="py-2">{w.skip}</p>}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 border-t border-hairline px-5 py-4 max-sm:flex-col max-sm:items-stretch max-sm:px-3">
              <div className="flex min-w-0 items-center gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-7 shrink-0 gap-[5px]"
                >
                  {SPOT_KEYS.map((key, i) => (
                    <span
                      key={key}
                      className={`w-[3px] rounded-full transition-[background-color,transform] duration-300 motion-reduce:transition-none ${i < covered ? "bg-ink" : "scale-y-[0.55] bg-hairline"}`}
                    />
                  ))}
                </span>
                <p id={`${id}-status`} aria-live="polite" className="text-sm">
                  {status}
                  {names.length > 0 && (
                    <span className="block text-warning-ink">
                      {w.odd} {names.map((n) => n.said).join(", ")}
                    </span>
                  )}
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
          </>
        )}
      </div>

      {/* A polite live region (role status), always in the page; empty, it
          takes no space. A new key replaces the text node, which is announced
          even when the words are the same as last time. */}
      <output className="mt-3 block rounded-row px-4 py-3 text-left text-warning-ink ring-1 ring-inset ring-amber empty:m-0 empty:p-0 empty:ring-0">
        {failure && <span key={failure.seq}>{failure.text}</span>}
      </output>

      <div
        className={`mt-5 flex flex-wrap items-center justify-center gap-2 ${own || chatting ? "invisible" : ""}`}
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
