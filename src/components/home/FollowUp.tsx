"use client";

import {
  type FormEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Answers } from "./Answers";
import { Glyph } from "./Glyph";
import { ModelPicker } from "./ModelPicker";
import {
  type Ask,
  optionsFor,
  type PartsContext,
  readName,
  readReply,
  readSplit,
  splitAnswer,
  toAsk,
  withAnswer,
  withName,
} from "./parts";
import { addSentence, BLANK, NEEDED, SPOT_KEYS, spot } from "./spot";

interface Said {
  who: "us" | "you";
  text: string;
}
const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

// The follow-up, once the visitor presses the button and something is
// missing or unclear: a short chat that says what we understood and asks for
// the rest, one question at a time. Not an AI: the questions are the fixed
// list in app/prompt.ts, and a reply is read in the browser as an answer to
// the question on screen or turned away (parts.ts), so it cannot be asked
// anything else. Each answer writes one of our sentences, or one of our model
// names, into the description, which goes to the AI helper once, at the end.
export function FollowUp(props: {
  ctx: PartsContext;
  text: string;
  onText: (text: string) => void;
  // Sends the description; the message to show if that failed.
  onDone: (text: string) => Promise<string | undefined>;
  onEdit: () => void;
}) {
  const { ctx, text } = props;
  const { words: w, models } = ctx;
  const id = useId();
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [done, setDone] = useState(0);
  const [reply, setReply] = useState("");
  const [state, setState] = useState<"asking" | "sending" | "failed">("asking");
  const left = toAsk(text, models).filter((a) => !skipped.has(a.id));
  const ask = state === "asking" ? left[0] : undefined;
  const [said, setSaid] = useState<Said[]>(() => {
    const { found, unclear } = spot(text, models);
    const got = SPOT_KEYS.flatMap((k) => {
      const v = found[k];
      if (!v || k === "repeats" || k === "wait") return [];
      const size = k === "input" || k === "output";
      return size ? `${w.parts[k].name.toLowerCase()} ${v}` : v;
    });
    const opening =
      got.length === 0 && unclear.length === 0
        ? w.none
        : [
            got.length > 0 && `${w.got} ${got.join(", ")}.`,
            left.length === 1
              ? w.missingOne
              : w.missingMany.replace(BLANK, String(left.length)),
            found.task?.includes("+") && w.several,
          ]
            .filter(Boolean)
            .join(" ");
    return [
      { who: "you", text },
      { who: "us", text: opening },
    ];
  });
  // The question on screen is already in the chat (after a reply that was
  // not an answer).
  const [logged, setLogged] = useState(false);
  const box = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const asking = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const again = useRef<HTMLButtonElement>(null);

  // The newest message stays in view, and the whole box with the place to
  // answer.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs per message
  useLayoutEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
    if (!ask) box.current?.scrollIntoView({ block: "nearest" });
  }, [said.length, state, ask?.id]);
  // With a question up, what must be on screen is it and the place to answer,
  // on a short window too.
  // Ready to type, except on a touch screen, where that would open the
  // keyboard over the answers: there the question itself takes focus.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs per question
  useEffect(() => {
    if (!ask) return;
    const typing = matchMedia("(pointer: fine)").matches;
    (typing ? input : question).current?.focus({ preventScroll: true });
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wrapper = asking.current;
    if (!wrapper) return;
    // The answers grow in from no height (globals.css, ".answers"): measure
    // once they have.
    Promise.allSettled(
      wrapper.getAnimations({ subtree: true }).map((a) => a.finished),
    ).then(() =>
      wrapper.scrollIntoView({
        block: "nearest",
        behavior: still ? "auto" : "smooth",
      }),
    );
  }, [ask?.id]);

  // The questions and their controls go once the text is sent: focus waits on
  // the last message ("Reading it now…"), then on "Try again".
  useEffect(() => {
    if (state === "sending") status.current?.focus({ preventScroll: true });
    if (state === "failed") again.current?.focus();
  }, [state]);

  const tell = (...more: Said[]) => setSaid((s) => [...s, ...more]);

  async function send(description: string, first: Said[]) {
    tell(...first, { who: "us", text: w.done });
    setState("sending");
    const failure = await props.onDone(description);
    if (failure === undefined) return; // the form has the lines now
    tell({ who: "us", text: failure });
    setState("failed");
  }

  // On to the next question, or, with none left, off to be read.
  function next(
    description: string,
    without: ReadonlySet<string>,
    ...messages: Said[]
  ) {
    setReply("");
    setLogged(false);
    setDone(done + 1);
    if (toAsk(description, models).every((a) => without.has(a.id)))
      return void send(description, messages);
    tell(...messages);
  }

  const words = ask && wording(ask);
  function wording(a: Ask): {
    ask: string;
    why: string;
    note?: string;
    warn?: string;
    retry: string;
  } {
    if (a.kind === "split")
      return {
        ask: w.splitAsk.replace(BLANK, String(a.models.length)),
        why: w.splitWhy,
        retry: w.splitRetry,
      };
    if (a.kind === "name") {
      const { said: written, gone, options } = a.name;
      return gone
        ? {
            ask: w.goneNow,
            warn: `${w.goneName.replace(BLANK, gone.name)} ${day(gone.on)}.`,
            why: `${w.goneHint} ${gone.instead}.`,
            retry: w.retryName,
          }
        : {
            ask: w.whichName.replace(BLANK, written),
            why: options.length > 0 ? w.whyName : w.notOurs,
            retry: w.retryName,
          };
    }
    const part = w.parts[a.key];
    const vague = spot(text, models).unclear.includes(a.key);
    return {
      ask: part.ask,
      why: part.why,
      note: part.note,
      warn: vague ? part.unclear : undefined,
      retry: part.retry,
    };
  }
  const asked = (): Said[] =>
    logged || !words
      ? []
      : [
          {
            who: "us",
            text: words.warn ? `${words.warn} ${words.ask}` : words.ask,
          },
        ];

  function settle(description: string, shown: string, noted: string) {
    props.onText(description);
    next(
      description,
      skipped,
      ...asked(),
      { who: "you", text: shown },
      {
        who: "us",
        text: `${w.noted} ${noted.charAt(0).toUpperCase()}${noted.slice(1)}.`,
      },
    );
  }
  function name(a: Ask & { kind: "name" }, full: string, shown: string) {
    settle(withName(text, a.name.said, full), shown, full);
  }
  function write(sentence: string, shown: string) {
    if (ask?.kind === "split")
      return settle(
        addSentence(text, splitAnswer(sentence, ask.models)),
        shown,
        shown.toLowerCase(),
      );
    if (ask?.kind !== "part") return;
    const several = spot(text, models).found.task?.includes("+");
    const base =
      several && !text.includes(w.forAll) ? addSentence(text, w.forAll) : text;
    const description = withAnswer(ask.key, sentence, base, ctx);
    const read = spot(description, models).found[ask.key];
    settle(
      description,
      shown,
      read ? `${w.parts[ask.key].name}: ${read}` : shown,
    );
  }

  function onReply(e: FormEvent) {
    e.preventDefault();
    const typed = reply.trim();
    if (!ask || !words || typed === "") return;
    if (ask.kind === "name") {
      const full = readName(typed, ask.name, models);
      if (full) return name(ask, full, typed);
    } else if (ask.kind === "split") {
      const option = readSplit(typed, ctx);
      if (option) return write(option.add, typed);
    } else {
      const sentence = readReply(ask.key, typed, text, ctx);
      if (sentence !== null) return write(sentence, typed);
    }
    const part = ask.kind === "part" ? w.parts[ask.key] : undefined;
    const vague =
      part?.unclear &&
      ask.kind === "part" &&
      spot(typed, models).unclear.includes(ask.key);
    const elsewhere = typed.includes("?") || typed.split(/\s+/).length > 8;
    const refusal = vague
      ? [part.unclear, part.note]
      : [w.off, words.retry, elsewhere && w.onlyHere];
    tell(
      ...asked(),
      { who: "you", text: typed },
      {
        who: "us",
        text: [...refusal, vague && words.retry].filter(Boolean).join(" "),
      },
    );
    setLogged(true);
    setReply("");
  }

  function skip() {
    if (!ask) return;
    const without = new Set(skipped).add(ask.id);
    setSkipped(without);
    const inForm =
      ask.kind !== "part" || NEEDED.includes(ask.key)
        ? w.laterForm
        : w.laterUsual;
    next(text, without, ...asked(), { who: "us", text: inForm });
  }

  const { found, names } = spot(text, models);
  const ready = NEEDED.every((k) => found[k]) && names.length === 0;
  const quiet =
    "min-h-11 cursor-pointer underline underline-offset-4 hover:no-underline";

  return (
    <section
      ref={box}
      aria-label={w.chat}
      className="flex scroll-mt-24 scroll-mb-6 flex-col"
    >
      <div
        ref={log}
        role="log"
        aria-label={w.chat}
        className="relative flex max-h-72 flex-col gap-3 overflow-y-auto scroll-auto px-6 pt-6 pb-2 max-sm:px-4"
      >
        {said.map((m, i) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: only ever appended
            key={i}
            ref={i === said.length - 1 ? status : undefined}
            tabIndex={-1}
            className={
              m.who === "you"
                ? "said max-w-[85%] self-end whitespace-pre-wrap rounded-[22px] rounded-br-md bg-action px-5 py-3 text-on-action [overflow-wrap:anywhere]"
                : "said max-w-[85%] self-start"
            }
          >
            {m.text}
          </p>
        ))}
      </div>

      {ask && words && (
        <div ref={asking} className="scroll-mb-4">
          {/* Mounted from question to question, so each new one is announced. */}
          <p
            ref={question}
            id={`${id}-ask`}
            tabIndex={-1}
            aria-live="polite"
            className="px-6 pt-3 text-xl/7 font-name tracking-name outline-none max-sm:px-4"
          >
            {words.ask}
          </p>
          <div key={ask.id} className="answers px-6 pb-5 max-sm:px-4">
            <p className="mt-1 mb-4 max-w-[68ch] text-muted">
              {words.warn && (
                <span className="text-warning-ink">{words.warn} </span>
              )}
              {words.why} {words.note}
            </p>
            {ask.kind === "name" ? (
              <ModelPicker
                words={w}
                models={
                  ask.name.gone
                    ? models.filter(
                        (m) => m.providerLabel === ask.name.gone?.provider,
                      )
                    : models
                }
                only={
                  !ask.name.gone && ask.name.options.length > 0
                    ? ask.name.options
                    : undefined
                }
                labelledBy={`${id}-ask`}
                onPick={(full) => name(ask, full, full)}
              />
            ) : ask.kind === "part" && ask.key === "model" ? (
              <ModelPicker
                words={w}
                models={models}
                only={optionsFor("model", text, ctx).map((o) => o.label)}
                labelledBy={`${id}-ask`}
                onPick={(full) => write(w.modelIs.replace(BLANK, full), full)}
              />
            ) : (
              <Answers
                labelledBy={`${id}-ask`}
                options={
                  ask.kind === "split"
                    ? w.splitOptions
                    : optionsFor(ask.key, text, ctx)
                }
                onPick={(o) => write(o.add, o.label)}
              />
            )}
            <form onSubmit={onReply} className="mt-3 flex gap-2">
              <label htmlFor={`${id}-reply`} className="sr-only">
                {w.reply}
              </label>
              <input
                ref={input}
                id={`${id}-reply`}
                aria-describedby={`${id}-ask`}
                type="text"
                value={reply}
                maxLength={300}
                autoComplete="off"
                onChange={(e) => setReply(e.target.value)}
                placeholder={`${w.reply}. ${words.retry}`}
                className="min-h-12 min-w-0 flex-1 rounded-full border border-control bg-transparent px-5 text-ellipsis placeholder:text-muted"
              />
              <button
                type="submit"
                className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-action text-on-action transition-[color,background-color] duration-150 hover:bg-action-hover motion-reduce:transition-none"
              >
                <Glyph d="M8 13V3.5M3.5 8L8 3.5 12.5 8" />
                <span className="sr-only">{w.send}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-hairline px-6 py-3 max-sm:px-4">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="flex h-7 gap-[5px]">
            {Array.from({ length: done + left.length }, (_, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: a tick per question
                key={i}
                className={`w-[3px] rounded-full transition-[background-color,transform] duration-300 motion-reduce:transition-none ${state !== "asking" || i < done ? "bg-ink" : i === done ? "bg-amber" : "scale-y-[0.55] bg-hairline"}`}
              />
            ))}
          </span>
          {ask && (
            <p className="text-sm tabular-nums">
              {w.left.replace(BLANK, String(left.length))}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-6">
          {state !== "sending" && (
            <button type="button" onClick={props.onEdit} className={quiet}>
              {w.edit}
            </button>
          )}
          {ask && (
            <>
              <button type="button" onClick={skip} className={quiet}>
                {w.skipOne}
              </button>
              <button
                type="button"
                onClick={() => send(text, [])}
                className={quiet}
              >
                {ready ? w.now : w.asIs}
              </button>
            </>
          )}
          {state === "failed" && (
            <button
              ref={again}
              type="button"
              onClick={() => send(text, [])}
              className={quiet}
            >
              {w.again}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
