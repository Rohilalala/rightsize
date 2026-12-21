# Model tiers

For each task type, every current model in the price snapshot of 2026-12-20 is placed in tier A, B or C, or marked not recommended, from public leaderboards and provider documentation. Each row links the page its tier was read from; all were read on 2026-12-20. Older models are priced (see `PRICING_SOURCES.md`) but never recommended, so they have no tier.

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

| Task | A | B | C | Not recommended |
| --- | --- | --- | --- | --- |
| Chat | 5 | 5 | 6 | 4 |
| Classification and extraction | 3 | 2 | 9 | 6 |
| Summarisation | 3 | 2 | 8 | 7 |
| Code generation | 1 | 6 | 8 | 5 |
| RAG and Q&A | 3 | 2 | 2 | 13 |
| Agentic and multi-step | 6 | 3 | 4 | 7 |

## Tiers by task

### Chat

| Model | Tier | Judgment | Source | Why |
| --- | --- | --- | --- | --- |
| GPT-6.3 Astra (`gpt-6.3-astra`) | A |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,549.64 (Max) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 0.00, within 0.25·M = 46.21, so A by R3. |
| GPT-6.2 Sol (`gpt-6.2-sol`) | B |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,464.6 (Max) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 85.04, over 0.25·M but within 0.5·M = 92.42, so B by R3. |
| GPT-6.1 Terra (`gpt-6.1-terra`) | B |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,474.5 (Max) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 75.14, over 0.25·M but within 0.5·M = 92.42, so B by R3. |
| GPT-6 Luna (`gpt-6-luna`) | C |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,440.8 (Max) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 108.84, over 0.5·M but within M = 184.83, so C by R3. |
| Claude Fable 5.2 (`claude-fable-5-2`) | A |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,506.6 (Max) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 43.04, within 0.25·M = 46.21, so A by R3. |
| Claude Opus 5.5 (`claude-opus-5-5`) | A |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,503.7 (High) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 45.94, within 0.25·M = 46.21, so A by R3. |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | B |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,473.2 (xHigh) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 76.44, over 0.25·M but within 0.5·M = 92.42, so B by R3. |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | C |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,422.3 (High) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 127.34, over 0.5·M but within M = 184.83, so C by R3. |
| Gemini Carbon (`gemini-4-carbon`) | A |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,527.0 (High) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 22.64, within 0.25·M = 46.21, so A by R3. |
| Gemini Neon (`gemini-4-neon`) | A |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,513.5 (xHigh) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 36.14, within 0.25·M = 46.21, so A by R3. |
| Gemini Helium (`gemini-helium`) | B |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,495.5 (xHigh) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 54.14, over 0.25·M but within 0.5·M = 92.42, so B by R3. |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | C |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,455.3 (variant not stated) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 94.34, over 0.5·M but within M = 184.83, so C by R3. |
| Mistral Large 4 (`mistral-large-4-0`) | C |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,422.6 (variant not stated) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 127.04, over 0.5·M but within M = 184.83, so C by R3. |
| Mistral Small 4 (`mistral-small-2603`) | Not recommended | yes | [arena.ai](https://arena.ai/leaderboard/text) | No public evidence: not on Arena Text, no AA Intelligence Index score for the R4 secondary (AA lists it without one), and R5 does not apply to this task, so none by R6. |
| Ministral 3 (3B) (`ministral-3b-2512`) | Not recommended | yes | [arena.ai](https://arena.ai/leaderboard/text) | No public evidence: not on Arena Text, no AA Intelligence Index score for the R4 secondary (AA lists it without one), and R5 does not apply to this task, so none by R6. |
| DeepSeek-V4-Pro (`deepseek-v4-pro`) | B |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,463.8 (High, 20260813) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 85.84, over 0.25·M but within 0.5·M = 92.42, so B by R3. |
| DeepSeek-V4.1-Flash (`deepseek-flash`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | Not on Arena Text (only the retired DeepSeek-V4-Flash is listed); secondary AA Intelligence Index 35.59 (V4.1 Flash 1214, High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.613, so none by R4 (capped at C, judgment true). |
| Muse Spark Open 816B A42B (`meta-models/Muse-Spark-Open-816B-A42B`) | C | yes | [arena.ai](https://arena.ai/leaderboard/text) | No public evidence of its own: not on Arena Text and no AA Intelligence Index score for the R4 secondary (AA lists it without one), so R6 gave none; raised to C by R8 because the cheaper meta-models/Muse-Glimmer-30B ($0.35 vs $1.25 input per 1M) is C (Arena Text 1,425.0, gap 124.64, over 0.5·M but within M = 184.83). |
| Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`) | C |  | [arena.ai](https://arena.ai/leaderboard/text) | Arena Text 1,425.0 (row "Muse Glimmer", variant not stated) against catalogue top 1,549.64 (gpt-6.3-astra, Max): gap 124.64, over 0.5·M but within M = 184.83, so C by R3. |
| Qwen3.5 9B (`Qwen/Qwen3.5-9B`) | Not recommended | yes | [arena.ai](https://arena.ai/leaderboard/text) | No public evidence: not on Arena Text, no AA Intelligence Index score for the R4 secondary (AA lists it without one), and R5 does not apply to this task, so none by R6. |

### Classification and extraction

| Model | Tier | Judgment | Source | Why |
| --- | --- | --- | --- | --- |
| GPT-6.3 Astra (`gpt-6.3-astra`) | B | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 53.68 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.925, so B by R3; the index measures general capability, not this task, so judgment is true (R9). |
| GPT-6.2 Sol (`gpt-6.2-sol`) | C | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 47.89 (Medium, OpenAI's recommended start; default not stated) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.825, so C by R3; the index measures general capability, not this task, so judgment is true (R9). |
| GPT-6.1 Terra (`gpt-6.1-terra`) | C | yes | [developers.openai.com](https://developers.openai.com/api/docs/guides/model-selection) | AA Intelligence Index 33.70 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.581, none by R3, raised to C by the R5 floor: OpenAI's model-selection guide says "Navigate desktop apps, write concise summaries, and fix narrowly scoped bugs." (literal R5: the quote names summaries, not classification). |
| GPT-6 Luna (`gpt-6-luna`) | C | yes | [developers.openai.com](https://developers.openai.com/api/docs/guides/model-selection) | AA Intelligence Index 16.28 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.280, none by R3, raised to C by the R5 floor: OpenAI's model-selection guide says "GPT-6 Luna (Frequent, bounded tasks). Edit existing files, extract fields, and triage routine requests.". |
| Claude Fable 5.2 (`claude-fable-5-2`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 58.05 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 1.000, so A by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Claude Opus 5.5 (`claude-opus-5-5`) | C | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 44.71 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.770, so C by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | C | yes | [platform.claude.com](https://platform.claude.com/docs/en/build-with-claude/effort#recommended-effort-levels) | AA Intelligence Index 37.67 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.649, none by R3; raised to C by R8 because the cheaper claude-haiku-5-5 ($0.10 vs $2.00 input per 1M) is C (R5 floor from Anthropic's effort guide). |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | C | yes | [platform.claude.com](https://platform.claude.com/docs/en/build-with-claude/effort#recommended-effort-levels) | AA Intelligence Index 22.10 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.381, none by R3, raised to C by the R5 floor: Anthropic's effort guide says "For high-volume, latency-sensitive tasks such as classification, extraction, and routing". |
| Gemini Carbon (`gemini-4-carbon`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 53.39 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.920, B by R3; raised to A by R8 because the cheaper gemini-4-neon ($3.00 vs $4.00 input per 1M) is A (AA Intelligence Index 56.83, r = 0.979). |
| Gemini Neon (`gemini-4-neon`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 56.83 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.979, so A by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Gemini Helium (`gemini-helium`) | B | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 49.81 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.858, so B by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | C | yes | [www.vals.ai](https://www.vals.ai/benchmarks/legal_bench) | No AA Intelligence Index score (AA lists it without one); secondary Vals LegalBench 84.07% (variant not stated) against catalogue top 89.12% (gpt-6.3-astra): error ratio 1.464 (B before the cap), so C by R4 (capped at C, judgment true); the R5 floor also gives C. |
| Mistral Large 4 (`mistral-large-4-0`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 24.40 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.420, so none by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Mistral Small 4 (`mistral-small-2603`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no LegalBench score found and no IFBench catalogue top to normalise its IFBench score against, and no provider statement recommending it for this kind of work was found, so none by R6. |
| Ministral 3 (3B) (`ministral-3b-2512`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no LegalBench score found and no IFBench catalogue top to normalise its IFBench score against, and no provider statement recommending it for this kind of work was found, so none by R6. |
| DeepSeek-V4-Pro (`deepseek-v4-pro`) | C | yes | [www.vals.ai](https://www.vals.ai/benchmarks/legal_bench) | No AA Intelligence Index score (AA lists it without one); secondary Vals LegalBench 82.36% (checkpoint not stated) against catalogue top 89.12% (gpt-6.3-astra): error ratio 1.621 (B before the cap), so C by R4 (capped at C, judgment true). |
| DeepSeek-V4.1-Flash (`deepseek-flash`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 35.59 (V4.1 Flash 1214, High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.613, so none by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Muse Spark Open 816B A42B (`meta-models/Muse-Spark-Open-816B-A42B`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no LegalBench or IFBench score found, and no provider statement recommending it for this kind of work was found, so none by R6. |
| Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score for this release (AA scores only Muse Glimmer 1.5), no LegalBench or IFBench score found, and no provider statement recommending it for this kind of work was found, so none by R6. |
| Qwen3.5 9B (`Qwen/Qwen3.5-9B`) | C | yes | [www.together.ai](https://www.together.ai/models/qwen3-5-9b) | No AA Intelligence Index score (AA lists it without one) and no LegalBench score found and no IFBench catalogue top to normalise its IFBench score against, so C comes from the R5 floor: Together's model page says "Video content analysis and summarization for media workflows" (literal R5: the quote names summaries, not classification). |

### Summarisation

| Model | Tier | Judgment | Source | Why |
| --- | --- | --- | --- | --- |
| GPT-6.3 Astra (`gpt-6.3-astra`) | B | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 53.68 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.925, so B by R3; the index measures general capability, not this task, so judgment is true (R9). |
| GPT-6.2 Sol (`gpt-6.2-sol`) | C | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 47.89 (Medium, OpenAI's recommended start; default not stated) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.825, so C by R3; the index measures general capability, not this task, so judgment is true (R9). |
| GPT-6.1 Terra (`gpt-6.1-terra`) | C | yes | [developers.openai.com](https://developers.openai.com/api/docs/guides/model-selection) | AA Intelligence Index 33.70 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.581, none by R3, raised to C by the R5 floor: OpenAI's model-selection guide says "Navigate desktop apps, write concise summaries, and fix narrowly scoped bugs.". |
| GPT-6 Luna (`gpt-6-luna`) | C | yes | [developers.openai.com](https://developers.openai.com/api/docs/guides/model-selection) | AA Intelligence Index 16.28 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.280, none by R3, raised to C by the R5 floor: OpenAI's model-selection guide says "GPT-6 Luna (Frequent, bounded tasks). Edit existing files, extract fields, and triage routine requests.". |
| Claude Fable 5.2 (`claude-fable-5-2`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 58.05 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 1.000, so A by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Claude Opus 5.5 (`claude-opus-5-5`) | C | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 44.71 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.770, so C by R3; the index measures general capability, not this task, so judgment is true (R9); Vectara 9.9% hallucination / 99.7% answer rate passes R7. |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | C | yes | [platform.claude.com](https://platform.claude.com/docs/en/build-with-claude/effort#recommended-effort-levels) | AA Intelligence Index 37.67 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.649, none by R3; raised to C by R8 because the cheaper claude-haiku-5-5 ($0.10 vs $2.00 input per 1M) is C (R5 floor from Anthropic's effort guide). |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | C | yes | [platform.claude.com](https://platform.claude.com/docs/en/build-with-claude/effort#recommended-effort-levels) | AA Intelligence Index 22.10 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.381, none by R3, raised to C by the R5 floor: Anthropic's effort guide says "For high-volume, latency-sensitive tasks such as classification, extraction, and routing". |
| Gemini Carbon (`gemini-4-carbon`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 53.39 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.920, B by R3; raised to A by R8 because the cheaper gemini-4-neon ($3.00 vs $4.00 input per 1M) is A (AA Intelligence Index 56.83, r = 0.979). |
| Gemini Neon (`gemini-4-neon`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 56.83 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.979, so A by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Gemini Helium (`gemini-helium`) | B | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 49.81 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.858, so B by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | C | yes | [aistudio.google.com](https://aistudio.google.com/docs/choosing-a-model#when-to-choose) | No AA Intelligence Index score (AA lists it without one) and no secondary exists for this task, so C comes from the R5 floor: Google's choosing-a-model page says "Choose it for translation, summarization, and structured JSON extraction at scale". |
| Mistral Large 4 (`mistral-large-4-0`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 24.40 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.420, so none by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Mistral Small 4 (`mistral-small-2603`) | Not recommended | yes | [github.com](https://github.com/vectara/hallucination-leaderboard) | Vectara records hallucination 9.5% and answer rate 85.8% (answer rate 85.8% < 95%), so R7 vetoes the row to none; AA also lists it without an index score. |
| Ministral 3 (3B) (`ministral-3b-2512`) | Not recommended | yes | [github.com](https://github.com/vectara/hallucination-leaderboard) | Vectara records hallucination 24.2% and answer rate 74.3% (hallucination 24.2% > 15% and answer rate 74.3% < 95%), so R7 vetoes the row to none; AA also lists it without an index score. |
| DeepSeek-V4-Pro (`deepseek-v4-pro`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no secondary exists for this task, and no provider statement recommending it for this kind of work was found, so none by R6; Vectara 8.6% hallucination / 97.2% answer rate passes R7. |
| DeepSeek-V4.1-Flash (`deepseek-flash`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 35.59 (V4.1 Flash 1214, High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.613, so none by R3; the index measures general capability, not this task, so judgment is true (R9); Vectara 4.2% hallucination / 99.9% answer rate passes R7. |
| Muse Spark Open 816B A42B (`meta-models/Muse-Spark-Open-816B-A42B`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no secondary exists for this task, and no provider statement recommending it for this kind of work was found, so none by R6. |
| Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score for this release (AA scores only Muse Glimmer 1.5), no secondary exists for this task, and no provider statement recommending it for this kind of work was found, so none by R6. |
| Qwen3.5 9B (`Qwen/Qwen3.5-9B`) | C | yes | [www.together.ai](https://www.together.ai/models/qwen3-5-9b) | No AA Intelligence Index score (AA lists it without one) and no secondary exists for this task, so C comes from the R5 floor: Together's model page says "Video content analysis and summarization for media workflows". |

### Code generation

| Model | Tier | Judgment | Source | Why |
| --- | --- | --- | --- | --- |
| GPT-6.3 Astra (`gpt-6.3-astra`) | A |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,942 (Max) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 0.00, within 0.25·M = 110.50, so A by R3. |
| GPT-6.2 Sol (`gpt-6.2-sol`) | B |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,755 (Max) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 187.00, over 0.25·M but within 0.5·M = 221.00, so B by R3. |
| GPT-6.1 Terra (`gpt-6.1-terra`) | C |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,692 (Max) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 250.00, over 0.5·M but within M = 442.00, so C by R3. |
| GPT-6 Luna (`gpt-6-luna`) | C |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,580 (Max) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 362.00, over 0.5·M but within M = 442.00, so C by R3. |
| Claude Fable 5.2 (`claude-fable-5-2`) | B |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,818 (xHigh) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 124.00, over 0.25·M but within 0.5·M = 221.00, so B by R3. |
| Claude Opus 5.5 (`claude-opus-5-5`) | B |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,819 (Max) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 123.00, over 0.25·M but within 0.5·M = 221.00, so B by R3. |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | C |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,710 (High, default) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 232.00, over 0.5·M but within M = 442.00, so C by R3. |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | C |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,595 (High) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 347.00, over 0.5·M but within M = 442.00, so C by R3. |
| Gemini Carbon (`gemini-4-carbon`) | B |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,757 (High) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 185.00, over 0.25·M but within 0.5·M = 221.00, so B by R3. |
| Gemini Neon (`gemini-4-neon`) | B |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,759 (xHigh) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 183.00, over 0.25·M but within 0.5·M = 221.00, so B by R3. |
| Gemini Helium (`gemini-helium`) | B |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,755 (xHigh) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 187.00, over 0.25·M but within 0.5·M = 221.00, so B by R3. |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | Not recommended |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,435 (variant not stated) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 507.00, beyond M = 442.00, so none by R3. |
| Mistral Large 4 (`mistral-large-4-0`) | C |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,571 (variant not stated) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 371.00, over 0.5·M but within M = 442.00, so C by R3. |
| Mistral Small 4 (`mistral-small-2603`) | Not recommended | yes | [arena.ai](https://arena.ai/leaderboard/code/webdev) | No public evidence: not on Arena WebDev, not on Terminal-Bench 4.1 (R4 secondary), and R5 does not apply to this task, so none by R6. |
| Ministral 3 (3B) (`ministral-3b-2512`) | Not recommended | yes | [arena.ai](https://arena.ai/leaderboard/code/webdev) | No public evidence: not on Arena WebDev, not on Terminal-Bench 4.1 (R4 secondary), and R5 does not apply to this task, so none by R6. |
| DeepSeek-V4-Pro (`deepseek-v4-pro`) | C |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,582 (High, 20260813) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 360.00, over 0.5·M but within M = 442.00, so C by R3. |
| DeepSeek-V4.1-Flash (`deepseek-flash`) | C |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,710 (Max, 20261214) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 232.00, over 0.5·M but within M = 442.00, so C by R3. |
| Muse Spark Open 816B A42B (`meta-models/Muse-Spark-Open-816B-A42B`) | C |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,522 (Max) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 420.00, over 0.5·M but within M = 442.00, so C by R3. |
| Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`) | Not recommended |  | [arena.ai](https://arena.ai/leaderboard/code/webdev) | Arena WebDev 1,352 (row "Muse Glimmer", variant not stated) against catalogue top 1,942 (gpt-6.3-astra, Max): gap 590.00, beyond M = 442.00, so none by R3. |
| Qwen3.5 9B (`Qwen/Qwen3.5-9B`) | Not recommended | yes | [arena.ai](https://arena.ai/leaderboard/code/webdev) | No public evidence: not on Arena WebDev, not on Terminal-Bench 4.1 (R4 secondary), and R5 does not apply to this task, so none by R6. |

### RAG and Q&A

| Model | Tier | Judgment | Source | Why |
| --- | --- | --- | --- | --- |
| GPT-6.3 Astra (`gpt-6.3-astra`) | B | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 53.68 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.925, so B by R3; the index measures general capability, not this task, so judgment is true (R9). |
| GPT-6.2 Sol (`gpt-6.2-sol`) | C | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 47.89 (Medium, OpenAI's recommended start; default not stated) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.825, so C by R3; the index measures general capability, not this task, so judgment is true (R9). |
| GPT-6.1 Terra (`gpt-6.1-terra`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 33.70 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.581, so none by R3; the index measures general capability, not this task, so judgment is true (R9). |
| GPT-6 Luna (`gpt-6-luna`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 16.28 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.280, so none by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Claude Fable 5.2 (`claude-fable-5-2`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 58.05 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 1.000, so A by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Claude Opus 5.5 (`claude-opus-5-5`) | C | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 44.71 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.770, so C by R3; the index measures general capability, not this task, so judgment is true (R9); Vectara 9.9% hallucination / 99.7% answer rate passes R7. |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 37.67 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.649, so none by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 22.10 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.381, so none by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Gemini Carbon (`gemini-4-carbon`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 53.39 (Medium, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.920, B by R3; raised to A by R8 because the cheaper gemini-4-neon ($3.00 vs $4.00 input per 1M) is A (AA Intelligence Index 56.83, r = 0.979). |
| Gemini Neon (`gemini-4-neon`) | A | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 56.83 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.979, so A by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Gemini Helium (`gemini-helium`) | B | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 49.81 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.858, so B by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no secondary exists for this task, and R5 does not apply to this task, so none by R6. |
| Mistral Large 4 (`mistral-large-4-0`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 24.40 (High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.420, so none by R3; the index measures general capability, not this task, so judgment is true (R9). |
| Mistral Small 4 (`mistral-small-2603`) | Not recommended | yes | [github.com](https://github.com/vectara/hallucination-leaderboard) | Vectara records hallucination 9.5% and answer rate 85.8% (answer rate 85.8% < 95%), so R7 vetoes the row to none; AA also lists it without an index score. |
| Ministral 3 (3B) (`ministral-3b-2512`) | Not recommended | yes | [github.com](https://github.com/vectara/hallucination-leaderboard) | Vectara records hallucination 24.2% and answer rate 74.3% (hallucination 24.2% > 15% and answer rate 74.3% < 95%), so R7 vetoes the row to none; AA also lists it without an index score. |
| DeepSeek-V4-Pro (`deepseek-v4-pro`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no secondary exists for this task, and R5 does not apply to this task, so none by R6; Vectara 8.6% hallucination / 97.2% answer rate passes R7. |
| DeepSeek-V4.1-Flash (`deepseek-flash`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | AA Intelligence Index 35.59 (V4.1 Flash 1214, High, default) against catalogue top 58.05 (claude-fable-5-2, High): r = 0.613, so none by R3; the index measures general capability, not this task, so judgment is true (R9); Vectara 4.2% hallucination / 99.9% answer rate passes R7. |
| Muse Spark Open 816B A42B (`meta-models/Muse-Spark-Open-816B-A42B`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no secondary exists for this task, and R5 does not apply to this task, so none by R6. |
| Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score for this release (AA scores only Muse Glimmer 1.5), no secondary exists for this task, and R5 does not apply to this task, so none by R6. |
| Qwen3.5 9B (`Qwen/Qwen3.5-9B`) | Not recommended | yes | [artificialanalysis.ai](https://artificialanalysis.ai/leaderboards/models) | No public evidence: no AA Intelligence Index score (AA lists it without one), no secondary exists for this task, and R5 does not apply to this task, so none by R6. |

### Agentic and multi-step

| Model | Tier | Judgment | Source | Why |
| --- | --- | --- | --- | --- |
| GPT-6.3 Astra (`gpt-6.3-astra`) | A |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 71.74% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 1.000, so A by R3. |
| GPT-6.2 Sol (`gpt-6.2-sol`) | B |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 65.00% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.906, so B by R3. |
| GPT-6.1 Terra (`gpt-6.1-terra`) | C |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 59.84% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.834, so C by R3. |
| GPT-6 Luna (`gpt-6-luna`) | Not recommended | yes | [arena.ai](https://arena.ai/leaderboard/agent) | Not on Vals Index; secondary Arena Agent Index 1,016 (Low) against catalogue top 1,448 (claude-fable-5-2, Max): gap 432.00, beyond M = 346.50, so none by R4 (capped at C, judgment true). |
| Claude Fable 5.2 (`claude-fable-5-2`) | A |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 70.35% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.981, so A by R3. |
| Claude Opus 5.5 (`claude-opus-5-5`) | A |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 68.60% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.956, so A by R3. |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | A |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 69.67% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.971, so A by R3. |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | C |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 57.18% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.797, so C by R3. |
| Gemini Carbon (`gemini-4-carbon`) | A |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 69.27% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.966, so A by R3. |
| Gemini Neon (`gemini-4-neon`) | A |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 69.76% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.972, so A by R3. |
| Gemini Helium (`gemini-helium`) | B |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 63.55% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.886, so B by R3. |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | Not recommended | yes | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | No public evidence: not on Vals Index, not on the Arena Agent Index (R4 secondary), and R5 does not apply to this task, so none by R6. |
| Mistral Large 4 (`mistral-large-4-0`) | C |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 54.58% (row "Mistral Large 4", variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.761, so C by R3. |
| Mistral Small 4 (`mistral-small-2603`) | Not recommended | yes | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | No public evidence: not on Vals Index, not on the Arena Agent Index (R4 secondary), and R5 does not apply to this task, so none by R6. |
| Ministral 3 (3B) (`ministral-3b-2512`) | Not recommended | yes | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | No public evidence: not on Vals Index, not on the Arena Agent Index (R4 secondary), and R5 does not apply to this task, so none by R6. |
| DeepSeek-V4-Pro (`deepseek-v4-pro`) | C | yes | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | No public evidence of its own: not on Vals Index and not on the Arena Agent Index (R4 secondary), so R6 gave none; raised to B by R8 because the cheaper deepseek-flash ($0.30 vs $1.32 input per 1M) is B (Vals Index 61.46%, r = 0.857). Capped at C: the model has no score of its own, so family order (R8) may lift it no higher than adequate. |
| DeepSeek-V4.1-Flash (`deepseek-flash`) | B |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 61.46% (row "DeepSeek V4.1 Flash 1214", variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.857, so B by R3. |
| Muse Spark Open 816B A42B (`meta-models/Muse-Spark-Open-816B-A42B`) | Not recommended |  | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | Vals Index 45.58% (variant not stated) against catalogue top 71.74% (gpt-6.3-astra): r = 0.635, so none by R3. |
| Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`) | Not recommended | yes | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | No public evidence: not on Vals Index, not on the Arena Agent Index (R4 secondary), and R5 does not apply to this task, so none by R6. |
| Qwen3.5 9B (`Qwen/Qwen3.5-9B`) | Not recommended | yes | [www.vals.ai](https://www.vals.ai/benchmarks/vals_index) | No public evidence: not on Vals Index, not on the Arena Agent Index (R4 secondary), and R5 does not apply to this task, so none by R6. |

## Routing shares

For the routing lever, the engine assumes that a share of a line's requests is easy enough to send to a smaller, cheaper model. The shares below are conservative judgment, not measurements. Published routing studies report a range of shares rather than a figure per task type; the main ones use model pairs from 2023 and 2024 and judge quality automatically, and none measures this tool's traffic. Agentic is 0%: two independent evaluations of routers found that they do not reliably beat simply choosing a good single model, errors compound over the steps of an agentic task, and switching models mid-session loses prompt-cache savings.

| Task | Easy share |
| --- | --- |
| Chat | 25% |
| Classification and extraction | 40% |
| Summarisation | 20% |
| Code generation | 15% |
| RAG and Q&A | 25% |
| Agentic and multi-step | 0% |

Source: [arxiv.org](https://arxiv.org/abs/2406.18665)

## Updating this file

Change the data in `src/data/` (`tiers.ts` for placements, `defaults.ts` for routing shares, `snapshots/` for prices) or the prose in `scripts/templates/model-tiers.md`. Then run `npm run gen:docs` and commit the regenerated `MODEL_TIERS.md` and `PRICING_SOURCES.md`. `npm test` fails while either file is out of date. When a board publishes new scores, re-apply the steps above and update `tiers.ts`.
