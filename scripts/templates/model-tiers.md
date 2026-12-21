# Model tiers

For each task type, every current model in the price snapshot of {{SNAPSHOT_DATE}} is placed in tier A, B or C, or marked not recommended, from public leaderboards and provider documentation. Each row links the page its tier was read from; all were read on {{TIERS_CHECKED_ON}}. Older models are priced (see `PRICING_SOURCES.md`) but never recommended, so they have no tier.

This file is generated from `src/data/tiers.ts`, `src/data/defaults.ts` and `scripts/templates/model-tiers.md` by `npm run gen:docs`. Edit those, not this file.

## What a tier means

A tier says how close a model comes, on the task's leaderboard, to the best model in this catalogue. A is close to the top. B is further off. C is adequate: on an Arena board, at or above the board's median. Not recommended means below C, vetoed by the faithfulness check (R7), or no public evidence either way. The exact thresholds are in step R3 below.

A line's quality requirement decides which tiers the engine may recommend:

| Quality requirement | Tiers allowed |
| --- | --- |
| Must stay frontier | A |
| Good enough is fine | A or B |
| Cheapest that works | A, B or C |

A model that is not recommended for a task is never recommended for it, whatever the requirement.

## How a model is placed

Each task has one primary board, and a secondary source used only for models the primary board does not list:

| Task | Primary board | Secondary source | Also applied |
| --- | --- | --- | --- |
| Chat | Arena Text | Artificial Analysis Intelligence Index | |
| Classification and extraction | Artificial Analysis Intelligence Index | Vals LegalBench, else Artificial Analysis IFBench | R5 floor |
| Summarisation | Artificial Analysis Intelligence Index | none | R5 floor, R7 veto |
| Code generation | Arena WebDev | Terminal-Bench 4.1 | |
| RAG and Q&A | Artificial Analysis Intelligence Index | none | R7 veto |
| Agentic and multi-step | Vals Index | Arena Agent Index | |

The steps below are applied to every model and task. Each row's Why column gives the evidence and names the step that set the tier.

1. **R1. One primary board per task**, as in the table above.
2. **R2. One score per model.** Boards list reasoning-effort variants (for example Max, High, Low) as separate rows, and each model is scored on one of them. On the Artificial Analysis Intelligence Index that is the provider's default effort; OpenAI states no default for GPT-6.2 Sol, so Medium is used, the effort OpenAI suggests starting it at. On the Arena boards it is the row named in the Why column, often a higher effort than the API default. The catalogue top is the best catalogue model's score on these rows, which need not be the board's #1 row.
3. **R3. Primary score to tier.**
   - Arena boards (rating points): gap = catalogue top − model score, and M = catalogue top − the median score of all models on the board. A if gap ≤ 0.25·M, B if gap ≤ 0.5·M, C if gap ≤ M; otherwise not recommended.
   - Artificial Analysis Intelligence Index and Vals Index: r = score ÷ catalogue top. A if r ≥ 0.95, B if r ≥ 0.85, C if r ≥ 0.70; otherwise not recommended.
4. **R4. Secondary source, capped at C.** Only a model the primary board does not list is placed from the task's secondary source (table above): the Arena Agent Index by the Arena rule, the Artificial Analysis Intelligence Index by the ratio rule, and Vals LegalBench by an error ratio, e = (100 − score) ÷ (100 − catalogue top), with A if e ≤ 1.25, B if e ≤ 1.75, C if e ≤ 2.5. The result is capped at C and marked as judgment, because under a higher cap, models placed by a secondary source outranked models the primary board had scored. Terminal-Bench 4.1 lists none of the models Arena WebDev lacks, so it sets no tier.
5. **R5. Provider floor (classification and summarisation only).** If the provider's own documentation recommends the model for classification, extraction, summarisation or simple high-volume work, the model is at least C on both tasks. The quote is in the Why column. A quote that names only cost, not a kind of work, does not count.
6. **R6. No public evidence.** A model with no score on the primary board, none on the secondary source, and no floor is not recommended, and the row is marked as judgment.
7. **R7. Faithfulness veto (summarisation and RAG only).** If the Vectara Hallucination Leaderboard records a hallucination rate above 15% or an answer rate below 95%, the model is not recommended for the task. The veto can only lower a tier. Where a model has no score and also a veto, the row cites the veto, because it is recorded evidence.
8. **R8. Family order.** Within one provider's family, a model with a higher list input price is never placed below a cheaper one; if it would be, it is raised to the cheaper model's tier. R8 never lowers a tier and never overrides an R7 veto. A model with no score of its own on any board for the task is raised no higher than C.
9. **R9. General index marked as judgment.** Every row on classification, summarisation and RAG is marked as judgment, because their primary board, the Artificial Analysis Intelligence Index, measures general capability rather than the task.

## Where judgment was used

The Judgment column says `yes` where a tier rests on judgment rather than on a measurement of that task:

- **Classification and extraction, summarisation, and RAG and Q&A.** No current public leaderboard measures these tasks across this catalogue. For classification, the one extraction benchmark is out of date at the frontier and run by a vendor, LegalBench covers one domain, and IFBench measures format adherence. For summarisation, quality beyond faithfulness (coverage, usefulness) has no maintained benchmark. For RAG, the candidates are agentic and out of date, or closed-book (no supplied context). The Artificial Analysis Intelligence Index, a general-capability index, stands in, and every row on these three tasks is marked.
- **Secondary-source placements (R4).** Capped at C for that reason.
- **Provider-documentation floors (R5).** A provider recommending its own model for a kind of work is a statement, not a measurement.
- **Family-order lifts (R8).** The model is placed on a cheaper sibling's evidence, not its own.
- **"Not recommended" often means "no public evidence" (R6), not "measured and found inadequate".** Where a not-recommended row's Why starts with "No public evidence", nothing public placed the model for that task; it may well be adequate.
- **The catalogue top on the Artificial Analysis index.** It is Claude Fable 5.2 at its default High effort, not the higher-effort Fable 5.2 row that tops the board. Had that row been used, no model would be A on classification, summarisation or RAG.

## Known gaps

- **RAG has the fewest recommendable models** (see the counts below), and no small model is placed for it. RAG has no secondary source and no provider floor, so every model without an Artificial Analysis index score is not recommended, and the small models that have one score below C.
- **Mistral Small 4 and Ministral 3 (3B) are not recommended for any task.** On chat, classification, code and agentic work there is no public score the rule can use. On summarisation and RAG the Vectara leaderboard vetoes both: Mistral Small 4 for an answer rate below 95%, Ministral 3 (3B) for a hallucination rate above 15% and an answer rate below 95%.
- **Scores depend on reasoning effort.** Chat and code tiers come from Arena rows, which are often a higher effort than the API default (all four GPT-6 models use their Max rows). Classification, summarisation and RAG tiers use the provider's default effort. So one model's chat and code tiers can describe a higher effort than its other tiers, and a model run below the effort shown may not reach its tier.
- **Some tiers sit close to a threshold.** The Why column gives each margin; a small change in a board's scores can move such a model by one tier.

## Placements per task

{{COUNTS_TABLE}}

## Tiers by task

{{TIER_TABLES}}

## Routing shares

For the routing lever, the engine assumes that a share of a line's requests is easy enough to send to a smaller, cheaper model. The shares below are conservative judgment, not measurements. Published routing studies report a range of shares rather than a figure per task type; the main ones use model pairs from 2023 and 2024 and judge quality automatically, and none measures this tool's traffic. Agentic is 0%: two independent evaluations of routers found that they do not reliably beat simply choosing a good single model, errors compound over the steps of an agentic task, and switching models mid-session loses prompt-cache savings.

{{ROUTING_TABLE}}

## Updating this file

Change the data in `src/data/` (`tiers.ts` for placements, `defaults.ts` for routing shares, `snapshots/` for prices) or the prose in `scripts/templates/model-tiers.md`. Then run `npm run gen:docs` and commit the regenerated `MODEL_TIERS.md` and `PRICING_SOURCES.md`. `npm test` fails while either file is out of date. When a board publishes new scores, re-apply the steps above and update `tiers.ts`.
