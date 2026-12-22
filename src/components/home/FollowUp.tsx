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
import {
  optionsFor,
  type PartsContext,
  readReply,
  toAsk,
  withAnswer,
} from "./parts";
import { BLANK, NEEDED, SPOT_KEYS, type SpotKey, spot } from "./spot";

interface Said {
  who: "us" | "you";
  text: string;
}

// The follow-up, once the visitor presses the button and something is
// missing: a short chat that says what we understood and asks for the rest,
// one question at a time. Not an AI: the questions are the fixed list in
// app/prompt.ts, and a reply is read in the browser as an answer to the
// question on screen or turned away (`readReply`), so it cannot be asked
// anything else. Each answer writes one of our sentences into the
// description, which goes to the AI helper once, at the end.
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
  // Fixed when the chat opens: an answer never changes what else is asked.
  const [queue] = useState<SpotKey[]>(() => toAsk(text, models));
  const [at, setAt] = useState(0);
  const [reply, setReply] = useState("");
  const [state, setState] = useState<"asking" | "sending" | "failed">("asking");
  const [said, setSaid] = useState<Said[]>(() => {
    const { found, unclear, odd } = spot(text, models);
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
            odd.length > 0 && `${w.odd} ${odd.join(", ")}.`,
            queue.length === 1
              ? w.missingOne
              : w.missingMany.replace(BLANK, String(queue.length)),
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

  const key = state === "asking" ? queue[at] : undefined;
  const part = key && w.parts[key];
  const open = NEEDED.filter((k) => !spot(text, models).found[k]);

  // The newest message stays in view.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs per message
  useLayoutEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
    // And the whole box, with the place to answer.
    box.current?.scrollIntoView({ block: "nearest" });
  }, [said.length, state, at]);
  // Ready to type, except on a touch screen, where that would open the
  // keyboard over the answers: there the question itself takes focus.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs per question
  useEffect(() => {
    if (state !== "asking") return;
    const typing = matchMedia("(pointer: fine)").matches;
    (typing ? input : question).current?.focus({ preventScroll: true });
  }, [at]);

  const tell = (...more: Said[]) => setSaid((s) => [...s, ...more]);

  async function send(description: string, first: Said[]) {
    tell(...first, { who: "us", text: w.done });
    setState("sending");
    const failure = await props.onDone(description);
    if (failure === undefined) return; // the form has the lines now
    tell({ who: "us", text: failure });
    setState("failed");
  }

  // On to the next question, or, after the last one, off to be read.
  function next(description: string, ...messages: Said[]) {
    setReply("");
    setLogged(false);
    if (at + 1 >= queue.length) return void send(description, messages);
    tell(...messages);
    setAt(at + 1);
  }

  const asked = (k: SpotKey): Said[] =>
    logged ? [] : [{ who: "us", text: w.parts[k].ask }];

  function answer(sentence: string, shown: string) {
    if (!key) return;
    const several = spot(text, models).found.task?.includes("+");
    const base =
      several && !text.includes(w.forAll)
        ? `${text.trimEnd()}${/[.!?]$/.test(text.trimEnd()) ? "" : "."} ${w.forAll}`
        : text;
    const description = withAnswer(key, sentence, base, ctx);
    props.onText(description);
    const read = spot(description, models).found[key];
    next(
      description,
      ...asked(key),
      { who: "you", text: shown },
      {
        who: "us",
        text: `${w.noted} ${w.parts[key].name}: ${read}.`,
      },
    );
  }

  function onReply(e: FormEvent) {
    e.preventDefault();
    if (!key || !part || reply.trim() === "") return;
    const sentence = readReply(key, reply, text, ctx);
    if (sentence !== null) return answer(sentence, reply.trim());
    const vague = part.unclear && spot(reply, models).unclear.includes(key);
    tell(
      ...asked(key),
      { who: "you", text: reply.trim() },
      {
        who: "us",
        text: `${vague ? `${part.unclear} ${part.note}` : w.off} ${part.retry}`,
      },
    );
    setLogged(true);
    setReply("");
  }

  function skip() {
    if (!key) return;
    next(text, ...asked(key), {
      who: "us",
      text: NEEDED.includes(key) ? w.laterForm : w.laterUsual,
    });
  }

  const unclear = key !== undefined && spot(text, models).unclear.includes(key);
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
        className="flex max-h-72 flex-col gap-3 overflow-y-auto px-6 pt-6 pb-2 max-sm:px-4"
      >
        {said.map((m, i) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: only ever appended
            key={i}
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

      {key && part && (
        <div key={key} className="answers px-6 pt-3 pb-5 max-sm:px-4">
          <p
            ref={question}
            id={`${id}-ask`}
            tabIndex={-1}
            aria-live="polite"
            className="text-xl/7 font-name tracking-name outline-none"
          >
            {part.ask}
          </p>
          <p className="mt-1 mb-4 max-w-[68ch] text-muted">
            {unclear && part.unclear && (
              <span className="text-warning-ink">{part.unclear} </span>
            )}
            {part.why} {part.note}
          </p>
          <Answers
            labelledBy={`${id}-ask`}
            options={optionsFor(key, text, ctx)}
            onPick={(o) => answer(o.add, o.label)}
          />
          <form onSubmit={onReply} className="mt-3 flex gap-2">
            <label htmlFor={`${id}-reply`} className="sr-only">
              {w.reply}
            </label>
            <input
              ref={input}
              id={`${id}-reply`}
              type="text"
              value={reply}
              maxLength={300}
              autoComplete="off"
              onChange={(e) => setReply(e.target.value)}
              placeholder={`${w.reply}. ${part.retry}`}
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
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-hairline px-6 py-3 max-sm:px-4">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="flex h-7 gap-[5px]">
            {queue.map((k, i) => (
              <span
                key={k}
                className={`w-[3px] rounded-full transition-[background-color,transform] duration-300 motion-reduce:transition-none ${state !== "asking" || i < at ? "bg-ink" : i === at ? "bg-amber" : "scale-y-[0.55] bg-hairline"}`}
              />
            ))}
          </span>
          {state === "asking" && (
            <p className="text-sm tabular-nums">
              {w.step.replace(BLANK, String(at + 1))} {w.of} {queue.length}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-6">
          {state !== "sending" && (
            <button type="button" onClick={props.onEdit} className={quiet}>
              {w.edit}
            </button>
          )}
          {state === "asking" && (
            <>
              <button type="button" onClick={skip} className={quiet}>
                {w.skipOne}
              </button>
              <button
                type="button"
                onClick={() => send(text, [])}
                className={quiet}
              >
                {open.length > 0 ? w.asIs : w.now}
              </button>
            </>
          )}
          {state === "failed" && (
            <button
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
