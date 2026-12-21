# Pricing sources

Every price the engine uses is listed below with the official page it was read from and the date it was read. All prices are US dollars per 1M tokens. This file is generated from `src/data/snapshots/2026-12-20.ts`: change the data, not this file, then run `npm run gen:docs`.

## OpenAI
- GPT-6.3 Astra (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching (`gpt-6.3-astra`): write $10.00 / read $0.40 per 1M tokens; automatic; cache lifetime 1800 s — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Batch (`gpt-6.3-astra`): 50% off — https://developers.openai.com/api/docs/models/gpt-6.3-astra — checked 2026-12-20
- Note (`gpt-6.3-astra`): Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output).
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching (`gpt-6.2-sol`): write $2.50 / read $0.10 per 1M tokens; automatic; cache lifetime 1800 s — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Batch (`gpt-6.2-sol`): 50% off — https://developers.openai.com/api/docs/models/gpt-6.2-sol — checked 2026-12-20
- Note (`gpt-6.2-sol`): Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output).
- GPT-6.1 Terra (`gpt-6.1-terra`): input $1.00 / output $5.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching (`gpt-6.1-terra`): write $1.25 / read $0.05 per 1M tokens; automatic; cache lifetime 1800 s — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Batch (`gpt-6.1-terra`): 50% off — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Note (`gpt-6.1-terra`): Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output).
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching (`gpt-6-luna`): write $0.125 / read $0.01 per 1M tokens; automatic; cache lifetime 1800 s — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Batch (`gpt-6-luna`): 50% off — https://developers.openai.com/api/docs/models/gpt-6-luna — checked 2026-12-20
- Note (`gpt-6-luna`): Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output).
- GPT-4o (`gpt-4o`, older model): input $2.50 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-4o — checked 2026-12-20
- Prompt caching (`gpt-4o`): write $2.50 (no premium) / read $1.25 per 1M tokens; automatic; cache lifetime 300 s — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Batch (`gpt-4o`): 50% off — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-20
- Shutdown date (`gpt-4o`): 2027-01-14
- Note (`gpt-4o`): The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity; 300 s is the lower bound.
- GPT-4o mini (`gpt-4o-mini`, older model): input $0.15 / output $0.60 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-4o-mini — checked 2026-12-20
- Prompt caching (`gpt-4o-mini`): write $0.15 (no premium) / read $0.075 per 1M tokens; automatic; cache lifetime 300 s — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Batch (`gpt-4o-mini`): 50% off — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-20
- Shutdown date (`gpt-4o-mini`): 2027-01-14
- Note (`gpt-4o-mini`): The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity; 300 s is the lower bound.

## Anthropic
- Claude Fable 5.2 (`claude-fable-5-2`): input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching (`claude-fable-5-2`): write $10.00 / read $0.20 per 1M tokens; needs a code change; cache lifetime 300 s — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Batch (`claude-fable-5-2`): 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Claude Opus 5.5 (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching (`claude-opus-5-5`): write $5.00 / read $0.20 per 1M tokens; needs a code change; cache lifetime 300 s — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Batch (`claude-opus-5-5`): 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching (`claude-sonnet-5-5`): write $2.50 / read $0.10 per 1M tokens; needs a code change; cache lifetime 300 s — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Batch (`claude-sonnet-5-5`): 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Claude Haiku 5.5 (`claude-haiku-5-5`): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching (`claude-haiku-5-5`): write $0.125 / read $0.01 per 1M tokens; needs a code change; cache lifetime 300 s — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Batch (`claude-haiku-5-5`): 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Note (`claude-haiku-5-5`): Requests over 100,000 prompt tokens (cache reads and writes count) are billed at the higher band ($0.50 input, $0.05 cache read, $0.625 5-minute cache write, $2.50 output per 1M).
- Claude Sonnet 4.6 (`claude-sonnet-4-6`, older model): input $3.00 / output $15.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching (`claude-sonnet-4-6`): write $3.75 / read $0.30 per 1M tokens; needs a code change; cache lifetime 300 s — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Batch (`claude-sonnet-4-6`): 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Claude Haiku 4.5 (`claude-haiku-4-5-20251001`, older model): input $1.00 / output $5.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching (`claude-haiku-4-5-20251001`): write $1.25 / read $0.10 per 1M tokens; needs a code change; cache lifetime 300 s — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Batch (`claude-haiku-4-5-20251001`): 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20

## Google
- Gemini Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-4-carbon — checked 2026-12-20
- Prompt caching (`gemini-4-carbon`): write $4.00 (no premium) / read $0.20 per 1M tokens; automatic; cache lifetime 300 s — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Batch (`gemini-4-carbon`): 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Note (`gemini-4-carbon`): Cache lifetime not published; 300 s assumed (the shortest any provider documents).
- Gemini Neon (`gemini-4-neon`): input $3.00 / output $15.00 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-4-neon — checked 2026-12-20
- Prompt caching (`gemini-4-neon`): write $3.00 (no premium) / read $0.15 per 1M tokens; automatic; cache lifetime 300 s — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Batch (`gemini-4-neon`): 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Note (`gemini-4-neon`): Cache lifetime not published; 300 s assumed (the shortest any provider documents).
- Gemini Helium (`gemini-helium`): input $1.50 / output $7.50 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-helium — checked 2026-12-20
- Prompt caching (`gemini-helium`): write $1.50 (no premium) / read $0.075 per 1M tokens; automatic; cache lifetime 300 s — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Batch (`gemini-helium`): 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Note (`gemini-helium`): Cache lifetime not published; 300 s assumed (the shortest any provider documents).
- Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`): input $0.30 / output $2.50 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite — checked 2026-12-20
- Prompt caching (`gemini-3.5-flash-lite`): write $0.30 (no premium) / read $0.03 per 1M tokens; automatic; cache lifetime 300 s — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Batch (`gemini-3.5-flash-lite`): 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Note (`gemini-3.5-flash-lite`): Cache lifetime not published; 300 s assumed (the shortest any provider documents).
- Gemini 3 Flash Preview (`gemini-3-flash-preview`, older model): input $0.50 / output $3.00 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3-flash-preview — checked 2026-12-20
- Prompt caching (`gemini-3-flash-preview`): write $0.50 (no premium) / read $0.05 per 1M tokens; automatic; cache lifetime 300 s — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Batch (`gemini-3-flash-preview`): 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Note (`gemini-3-flash-preview`): Cache lifetime not published; 300 s assumed (the shortest any provider documents).
- Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`, older model): input $0.10 / output $0.40 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-2.5-flash-lite — checked 2026-12-20
- Prompt caching (`gemini-2.5-flash-lite`): write $0.10 (no premium) / read $0.01 per 1M tokens; automatic; cache lifetime 300 s — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Batch (`gemini-2.5-flash-lite`): 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Note (`gemini-2.5-flash-lite`): Cache lifetime not published; 300 s assumed (the shortest any provider documents).

## Mistral
- Mistral Large 4 (`mistral-large-4-0`): input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
- Prompt caching (`mistral-large-4-0`): write $0.70 (no premium) / read $0.07 per 1M tokens; needs a code change; cache lifetime 300 s — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-20
- Batch (`mistral-large-4-0`): 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Note (`mistral-large-4-0`): Cache lifetime not published; 300 s assumed (the shortest any provider documents).
- Mistral Small 4 (`mistral-small-2603`): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
- Prompt caching (`mistral-small-2603`): not available
- Batch (`mistral-small-2603`): 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Note (`mistral-small-2603`): The pricing table lists no cached-input price, so caching is recorded as none; Mistral's caching doc does not say whether its general 10%-of-input rule applies to this model.
- Ministral 3 (3B) (`ministral-3b-2512`): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
- Prompt caching (`ministral-3b-2512`): not available
- Batch (`ministral-3b-2512`): 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Note (`ministral-3b-2512`): The pricing table lists no cached-input price, so caching is recorded as none; Mistral's caching doc does not say whether its general 10%-of-input rule applies to this model.
- Mistral Medium 3.5 (`mistral-medium-3-5`, older model): input $1.50 / output $7.50 per 1M tokens — https://mistral.ai/news/vibe-remote-agents-mistral-medium-3-5 — checked 2026-12-20
- Prompt caching (`mistral-medium-3-5`): not available
- Batch (`mistral-medium-3-5`): 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Shutdown date (`mistral-medium-3-5`): 2027-04-30
- Note (`mistral-medium-3-5`): Price taken from Mistral's announcement page because the deprecated model is no longer on the pricing table; no cached-input price is published, so caching is recorded as none.
- Mistral Large 3 (`mistral-large-2512`, older model): input $0.50 / output $1.50 per 1M tokens — https://mistral.ai/news/mistral-3 — checked 2026-12-20
- Prompt caching (`mistral-large-2512`): not available
- Batch (`mistral-large-2512`): 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Shutdown date (`mistral-large-2512`): 2027-04-30
- Note (`mistral-large-2512`): Price taken from Mistral's announcement page because the deprecated model is no longer on the pricing table; no cached-input price is published, so caching is recorded as none.

## DeepSeek
- DeepSeek-V4-Pro (`deepseek-v4-pro`): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- Prompt caching (`deepseek-v4-pro`): write $1.32 (no premium) / read $0.044 per 1M tokens; automatic; cache lifetime 300 s — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-20
- Batch (`deepseek-v4-pro`): not available
- Note (`deepseek-v4-pro`): Peak-hour rates (off-peak is half); cache lifetime not published, 300 s assumed (the shortest any provider documents).
- DeepSeek-V4.1-Flash (`deepseek-flash`): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- Prompt caching (`deepseek-flash`): write $0.30 (no premium) / read $0.006 per 1M tokens; automatic; cache lifetime 300 s — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-20
- Batch (`deepseek-flash`): not available
- Note (`deepseek-flash`): Peak-hour rates (off-peak is half); cache lifetime not published, 300 s assumed (the shortest any provider documents).
- DeepSeek-V4-Flash (`deepseek-v4-flash`, older model): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- Prompt caching (`deepseek-v4-flash`): write $0.30 (no premium) / read $0.006 per 1M tokens; automatic; cache lifetime 300 s — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-20
- Batch (`deepseek-v4-flash`): not available
- Note (`deepseek-v4-flash`): Retired model whose ID is served by DeepSeek-V4.1-Flash-1214 at Flash peak-hour rates (off-peak is half); cache lifetime not published, 300 s assumed (the shortest any provider documents).

## Open-weight (hosted on Together)
- Muse Spark Open 816B A42B (`meta-models/Muse-Spark-Open-816B-A42B`): input $1.25 / output $4.25 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-20
- Prompt caching (`meta-models/Muse-Spark-Open-816B-A42B`): write $1.25 (no premium) / read $0.15 per 1M tokens; automatic; cache lifetime 3600 s — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-20
- Batch (`meta-models/Muse-Spark-Open-816B-A42B`): not available
- Note (`meta-models/Muse-Spark-Open-816B-A42B`): The docs say cache entries typically last about an hour on a best-effort basis; 3600 s is that approximation.
- Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`): input $0.35 / output $1.50 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-20
- Prompt caching (`meta-models/Muse-Glimmer-30B`): write $0.35 (no premium) / read $0.04 per 1M tokens; automatic; cache lifetime 3600 s — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-20
- Batch (`meta-models/Muse-Glimmer-30B`): not available
- Note (`meta-models/Muse-Glimmer-30B`): The docs say cache entries typically last about an hour on a best-effort basis; 3600 s is that approximation.
- Qwen3.5 9B (`Qwen/Qwen3.5-9B`): input $0.17 / output $0.25 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-20
- Prompt caching (`Qwen/Qwen3.5-9B`): not available
- Batch (`Qwen/Qwen3.5-9B`): not available

## Assumptions
- Meterline committed-capacity discount: a flat 20%. This is an assumption stated in the project brief, not a published price.
- Prices are each provider's standard real-time rate at the base prompt-size band. Some providers charge more above a prompt-size threshold; where the data records this, the model's Note says so. The engine always uses the base rate.
- Where a provider does not publish a cache lifetime, the engine takes it as 300 s, the shortest lifetime any provider documents. A shorter lifetime means fewer cache hits, so this understates caching savings rather than overstating them.
