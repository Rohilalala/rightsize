"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { secondary } from "@/components/control";
import type { Provider } from "@/data/types";
import {
  type DraftLine,
  LIMITS,
  type TaskType,
  type WorkloadLine,
} from "@/schema/workload";
import {
  lineStatus,
  type ModelChoice,
  meterFor,
  setField,
  setTask,
} from "./draft";
import {
  aria,
  Check,
  control,
  Dot,
  Field,
  helpId,
  ModelOptions,
  NumberField,
  QualityField,
  ShareSlider,
  TaskOptions,
} from "./Field";

// React Bits' ContextMeter, loaded only when a line first shows one: it
// brings `motion`, which must stay out of the home page's first scripts. The
// placeholder is the closed meter's height (6 px panel padding around a 44 px
// toggle), so nothing moves when it arrives.
const ContextMeter = dynamic(
  () => import("@/components/reactbits/ContextMeter"),
  {
    ssr: false,
    loading: () => <div aria-hidden="true" className="h-14" />,
  },
);

// One request against the model's context window: the repeated prefix, the
// rest of the prompt, and the response, which counts only where the window
// holds input and output (schema/fit.ts counts it the same way). An emptied
// token field (NaN) counts as nothing.
function contextItems(line: DraftLine, inputOnly: boolean) {
  const input = Number.isFinite(line.inputTokens) ? line.inputTokens : 0;
  const output = Number.isFinite(line.outputTokens) ? line.outputTokens : 0;
  const prefix = Math.round(input * line.cachedPrefixShare);
  const items = [
    { label: "Repeated prefix", tokens: prefix },
    { label: "Rest of prompt", tokens: input - prefix },
  ];
  return inputOnly ? items : [...items, { label: "Response", tokens: output }];
}

// The status pill's colour; the words carry the status.
const STATUS = {
  ready: "bg-ink text-background",
  check: "bg-warning-tint text-warning-ink",
  missing: "text-muted ring-1 ring-inset ring-control",
};

export function LineEditor(props: {
  line: DraftLine;
  index: number;
  models: ModelChoice[];
  errors: Partial<Record<keyof WorkloadLine, string>>;
  showErrors: boolean;
  canRemove: boolean;
  // Open shows the fields; closed shows only the summary. `onToggle` is
  // absent when the row cannot close (the only line).
  open: boolean;
  onToggle?: () => void;
  onChange: (line: DraftLine) => void;
  onRemove: () => void;
}) {
  const { line, index, models, errors, showErrors, onChange } = props;
  const model = models.find((m) => m.id === line.modelId);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  // Seeded from the saved model, so clearing the model keeps the provider.
  const [pickedProvider, setPickedProvider] = useState<Provider | "">(
    model?.provider ?? "",
  );

  const provider = model?.provider ?? pickedProvider;
  const providers = [
    ...new Map(models.map((m) => [m.provider, m.providerLabel])),
  ];
  const inProvider = models.filter((m) => m.provider === provider);

  const id = (field: string) => `lines.${index}.${field}`;
  const error = (field: keyof WorkloadLine) =>
    showErrors || touched.has(field) ? errors[field] : undefined;
  const touch = (field: string) => () =>
    setTouched((t) => new Set(t).add(field));
  const inferred = (field: keyof WorkloadLine) => line.inferred.includes(field);
  // Every field of a line shows its own mark, so the count matches the dots.
  // With no provider there is no model to choose: the error is Provider's.
  const noProvider = provider === "" ? error("modelId") : undefined;
  const providerError = noProvider && "Choose a provider";
  const modelError = noProvider ? undefined : error("modelId");
  const toCheck = line.inferred.length;
  const set = <K extends keyof WorkloadLine>(key: K, value: DraftLine[K]) =>
    onChange(setField(line, key, value));

  const meter = model ? meterFor(model, line) : null;
  const caching = model?.caching ?? "explicit";
  const noBatch = model !== undefined && !model.batch;

  // The row's summary, in text, so nothing is lost when it is closed: the
  // label, the model, the volume, and the status in words.
  const status = lineStatus(line, errors);
  const summary = [
    line.label,
    model?.name,
    line.requestsPerMonth !== null &&
      `${line.requestsPerMonth.toLocaleString("en-US")} requests a month`,
  ].filter(Boolean);
  const { open, onToggle } = props;

  return (
    <section
      aria-labelledby={id("heading")}
      className={`rounded-row px-[13px] max-[480px]:px-3 ${open ? "pb-5" : "hover:bg-ink/6"}`}
    >
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
        {/* Never squeezed to nothing: a long status goes under it instead. */}
        <div className="min-w-24 flex-1">
          <h3 id={id("heading")} className="text-[15px] font-medium text-muted">
            Line {index + 1}
          </h3>
          {summary.length > 0 && (
            <p className="truncate text-sm font-name tracking-name">
              {summary.join(" · ")}
            </p>
          )}
        </div>
        <p
          className={`inline-flex min-h-6 items-center justify-center rounded-full px-2.5 text-center text-xs font-medium ${STATUS[status.kind]}`}
        >
          {status.text}
        </p>
        {onToggle && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id("body")}
            // As the form's other buttons (WorkloadForm's holdFocus).
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.focus();
              onToggle();
            }}
            className={`min-h-11 min-w-16 rounded-full px-4 text-center text-sm font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none ${secondary}`}
          >
            {open ? (
              <>
                Done<span className="sr-only"> with line {index + 1}</span>
              </>
            ) : (
              <>
                Edit<span className="sr-only"> line {index + 1}</span>
              </>
            )}
          </button>
        )}
      </div>
      {/* Closed, the fields are `hidden`: out of the tab order and away
          from assistive technology; their values stay in the draft. */}
      <div id={id("body")} hidden={!open} className="pt-2">
        {toCheck > 0 && (
          <p className="mb-4 flex flex-wrap items-center gap-x-1.5 text-[15px] text-muted">
            {toCheck} {toCheck === 1 ? "value" : "values"} to check, marked
            <Dot />
            <span className="sr-only">"please check"</span>
          </p>
        )}

        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2 xl:grid-cols-6">
          <Field
            id={id("label")}
            label="Label (optional)"
            inferred={inferred("label")}
            help="Shown on the public report, so leave out anything private."
          >
            <input
              {...aria(id("label"), undefined, [helpId(id("label"))])}
              type="text"
              maxLength={LIMITS.label}
              placeholder="e.g. Support bot"
              value={line.label}
              onChange={(e) => set("label", e.target.value)}
              className={control}
            />
          </Field>

          <Field id={id("provider")} label="Provider" error={providerError}>
            <select
              {...aria(id("provider"), providerError)}
              value={provider}
              onChange={(e) => {
                const next = e.target.value as Provider | "";
                setPickedProvider(next);
                if (model && model.provider !== next) set("modelId", null);
              }}
              className={control}
            >
              <option value="">Choose a provider</option>
              {providers.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>

          <Field
            id={id("modelId")}
            label="Model"
            inferred={inferred("modelId")}
            error={modelError}
          >
            <select
              {...aria(id("modelId"), modelError)}
              value={line.modelId ?? ""}
              onChange={(e) => set("modelId", e.target.value || null)}
              onBlur={touch("modelId")}
              className={control}
            >
              <option value="">
                {provider ? "Choose a model" : "Choose a provider first"}
              </option>
              <ModelOptions models={inProvider} />
            </select>
          </Field>

          <NumberField
            id={id("requestsPerMonth")}
            label="Requests per month"
            inferred={inferred("requestsPerMonth")}
            error={error("requestsPerMonth")}
            value={line.requestsPerMonth}
            max={LIMITS.requestsPerMonth}
            unit="requests a month"
            onChange={(n) => set("requestsPerMonth", n)}
            onBlur={touch("requestsPerMonth")}
          />
          {(["inputTokens", "outputTokens"] as const).map((field) => (
            <NumberField
              key={field}
              id={id(field)}
              label={`Average ${field === "inputTokens" ? "input" : "output"} tokens per request`}
              inferred={inferred(field)}
              error={error(field)}
              // One helper, under the input-token field, describes both inputs.
              help={
                field === "inputTokens"
                  ? "Roughly 750 words is 1,000 tokens."
                  : undefined
              }
              describedBy={
                field === "outputTokens" ? helpId(id("inputTokens")) : undefined
              }
              value={line[field]}
              max={LIMITS[field]}
              unit="tokens"
              // An emptied token field is NaN in the draft: an error, never 0.
              onChange={(n) => set(field, n ?? Number.NaN)}
              onBlur={touch(field)}
            />
          ))}

          {model?.contextWindow !== undefined && meter && (
            // Only when a request uses a quarter of the window or more, or is
            // over a limit (meterFor in draft.ts); below that it is not
            // rendered, so its chunk and `motion` are never fetched. The
            // owner's configuration, except that over the limit it opens, so
            // the breakdown sits beside the error (the key remounts it when
            // the line crosses the limit). The two colours are the theme's
            // surface (black) and ink (white). Left-aligned in the card.
            <div className="sm:col-span-2 xl:col-span-6">
              <p className="mb-1.5 text-[15px] text-muted">
                How much of {model.name}'s {meter.of} one request uses.
              </p>
              <ContextMeter
                key={meter.over ? "over" : "within"}
                // The limit that binds this request (the fit rule's): the
                // owner's "Context window" unless the input cap binds.
                title={`${meter.of.charAt(0).toUpperCase()}${meter.of.slice(1)}`}
                limit={meter.limit}
                items={contextItems(line, meter.inputOnly)}
                segments={48}
                defaultOpen={meter.over}
                showRemaining={true}
                surfaceColor="var(--color-surface)"
                color="var(--color-ink)"
                duration={360}
                width={320}
                radius={22}
                style={{ justifyContent: "flex-start" }}
              />
            </div>
          )}

          <Field
            id={id("task")}
            label="Task type"
            inferred={inferred("task")}
            wide
            span="xl:col-span-2"
          >
            <select
              {...aria(id("task"))}
              value={line.task}
              onChange={(e) =>
                onChange(setTask(line, e.target.value as TaskType))
              }
              className={control}
            >
              <TaskOptions />
            </select>
          </Field>

          <QualityField
            name={`quality-${line.id}`}
            value={line.quality}
            inferred={inferred("quality")}
            onChange={(q) => set("quality", q)}
          />

          <ShareSlider
            id={id("cachedPrefixShare")}
            label="Share of the prompt that repeats"
            help="A system prompt or shared context sent with every request"
            value={line.cachedPrefixShare}
            inferred={inferred("cachedPrefixShare")}
            tone="bg-teal"
            onChange={(v) => set("cachedPrefixShare", v)}
          />
          <ShareSlider
            id={id("batchableShare")}
            label="Share of requests that can wait up to 24 hours"
            value={line.batchableShare}
            inferred={inferred("batchableShare")}
            tone="bg-amber"
            onChange={(v) => set("batchableShare", v)}
          />

          {/* Disabled states show the provider's fact; the stored value is
              untouched. Pulled up to the sliders: a checkbox's 44 px row
              already leaves air above its text. */}
          <div className="-mt-3 grid gap-x-4 sm:col-span-2 sm:grid-cols-2 xl:col-span-6">
            <Check
              id={id("usesCaching")}
              label="Already using prompt caching"
              checked={
                caching === "explicit"
                  ? line.usesCaching
                  : caching === "automatic"
              }
              disabled={caching !== "explicit"}
              help={
                caching === "automatic"
                  ? "This provider caches automatically; already counted"
                  : caching === "none"
                    ? "This model has no prompt caching"
                    : undefined
              }
              inferred={inferred("usesCaching")}
              onChange={(v) => set("usesCaching", v)}
            />
            <Check
              id={id("usesBatch")}
              label="Already using batch pricing"
              checked={!noBatch && line.usesBatch}
              disabled={noBatch}
              help={noBatch ? "No batch pricing for this model" : undefined}
              inferred={inferred("usesBatch")}
              onChange={(v) => set("usesBatch", v)}
            />
          </div>
        </div>
        {props.canRemove && (
          <div className="-mb-2 flex justify-end">
            <button
              type="button"
              onClick={props.onRemove}
              aria-label={`Remove line ${index + 1}`}
              className="-mr-2 min-h-11 rounded-full px-3 text-center text-sm font-name tracking-name text-muted underline-offset-4 transition-[color,background-color] duration-150 hover:text-danger hover:underline motion-reduce:transition-none"
            >
              Remove
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
