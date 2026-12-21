"use client";

import { useState } from "react";
import type { Provider } from "@/data/types";
import type { DraftLine, TaskType, WorkloadLine } from "@/schema/workload";
import { type ModelChoice, setField, setTask } from "./draft";
import {
  aria,
  Check,
  control,
  Field,
  ModelOptions,
  NumberInput,
  QualityField,
  ShareSlider,
  TaskOptions,
} from "./Field";

export function LineEditor(props: {
  line: DraftLine;
  index: number;
  models: ModelChoice[];
  errors: Partial<Record<keyof WorkloadLine, string>>;
  showErrors: boolean;
  canRemove: boolean;
  onChange: (line: DraftLine) => void;
  onRemove: () => void;
}) {
  const { line, index, models, errors, showErrors, onChange } = props;
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [pickedProvider, setPickedProvider] = useState<Provider | "">("");

  const model = models.find((m) => m.id === line.modelId);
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
  const set = <K extends keyof WorkloadLine>(key: K, value: DraftLine[K]) =>
    onChange(setField(line, key, value));

  const caching = model?.caching ?? "explicit";
  const noBatch = model !== undefined && !model.batch;
  // One helper, shown under the input-token field, describes both token inputs.
  const tokensHelp = `${id("inputTokens")}-help`;

  return (
    <section
      aria-labelledby={id("heading")}
      className="rounded-xl border border-hairline bg-surface p-6"
    >
      <div className="mb-4 flex min-h-11 items-center justify-between gap-4">
        <h2
          id={id("heading")}
          className="text-xs font-medium uppercase tracking-wider text-muted"
        >
          Line {index + 1}
        </h2>
        {props.canRemove && (
          <button
            type="button"
            onClick={props.onRemove}
            aria-label={`Remove line ${index + 1}`}
            className="min-h-11 rounded-lg px-2 text-sm font-medium text-muted underline-offset-4 transition-[color,background-color] duration-150 hover:text-danger hover:underline motion-reduce:transition-none"
          >
            Remove
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id={id("label")}
          label="Label (optional)"
          inferred={inferred("label")}
        >
          <input
            {...aria(id("label"), undefined)}
            type="text"
            maxLength={60}
            placeholder="e.g. Support bot"
            value={line.label}
            onChange={(e) => set("label", e.target.value)}
            className={control}
          />
        </Field>

        <Field id={id("provider")} label="Provider">
          <select
            {...aria(id("provider"), undefined)}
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
          error={error("modelId")}
        >
          <select
            {...aria(id("modelId"), error("modelId"))}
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

        <Field
          id={id("requestsPerMonth")}
          label="Requests per month"
          inferred={inferred("requestsPerMonth")}
          error={error("requestsPerMonth")}
        >
          <NumberInput
            id={id("requestsPerMonth")}
            value={line.requestsPerMonth}
            error={error("requestsPerMonth")}
            onChange={(n) =>
              set("requestsPerMonth", Number.isNaN(n) ? null : n)
            }
            onBlur={touch("requestsPerMonth")}
          />
        </Field>

        {(["inputTokens", "outputTokens"] as const).map((field) => (
          <Field
            key={field}
            id={id(field)}
            label={`Average ${field === "inputTokens" ? "input" : "output"} tokens per request`}
            inferred={inferred(field)}
            error={error(field)}
            help={
              field === "inputTokens"
                ? "Roughly 750 words is 1,000 tokens."
                : undefined
            }
          >
            <NumberInput
              id={id(field)}
              value={line[field]}
              error={error(field)}
              help={tokensHelp}
              // An emptied token field is NaN in the draft: an error, never 0.
              onChange={(n) => set(field, n)}
              onBlur={touch(field)}
            />
          </Field>
        ))}

        <Field
          id={id("task")}
          label="Task type"
          inferred={inferred("task")}
          wide
        >
          <select
            {...aria(id("task"), undefined)}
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
          onChange={(v) => set("cachedPrefixShare", v)}
        />
        <ShareSlider
          id={id("batchableShare")}
          label="Share of requests that can wait up to 24 hours"
          value={line.batchableShare}
          inferred={inferred("batchableShare")}
          onChange={(v) => set("batchableShare", v)}
        />

        {/* Disabled states show the provider's fact; the stored value is untouched. */}
        <Check
          id={id("usesCaching")}
          label="Already using prompt caching"
          checked={
            caching === "explicit" ? line.usesCaching : caching === "automatic"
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
    </section>
  );
}
