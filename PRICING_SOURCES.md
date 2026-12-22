# Pricing sources

Every price the engine uses is listed below with the official page it was read from and the date it was read. All prices are US dollars per 1M tokens. This file is generated from `src/data/snapshots/2026-12-22.ts`: change the data, not this file, then run `npm run gen:docs`.

## OpenAI

### GPT-6.3 Astra

- GPT-6.3 Astra (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching: write $10.00 / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-6.3-astra — checked 2026-12-20
- Long-prompt price band: above 272,000 input tokens a request — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.3-astra — checked 2026-12-21
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.3-astra — checked 2026-12-21
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output), and the model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-6.2 Sol

- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching: write $2.50 / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-6.2-sol — checked 2026-12-20
- Long-prompt price band: above 272,000 input tokens a request — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.2-sol — checked 2026-12-21
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.2-sol — checked 2026-12-21
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output), and the model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-6.1 Terra

- GPT-6.1 Terra (`gpt-6.1-terra`): input $1.00 / output $5.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching: write $1.25 / read $0.05 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Batch: 50% off — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Long-prompt price band: above 272,000 input tokens a request — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.1-terra — checked 2026-12-21
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output).

### GPT-6 Luna

- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching: write $0.125 / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-6-luna — checked 2026-12-20
- Long-prompt price band: above 272,000 input tokens a request — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6-luna — checked 2026-12-21
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output).

### GPT-4o (older model)

- GPT-4o (`gpt-4o`): input $2.50 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-4o — checked 2026-12-20
- Prompt caching: write $2.50 / read $1.25 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-21
- Caching on batched requests: the two discounts do not combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Batch: 50% off — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-20
- Context window: 128,000 tokens — https://developers.openai.com/api/docs/models/gpt-4o — checked 2026-12-21
- Shutdown date: 2027-01-14
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-4o mini (older model)

- GPT-4o mini (`gpt-4o-mini`): input $0.15 / output $0.60 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-4o-mini — checked 2026-12-20
- Prompt caching: write $0.15 / read $0.075 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-21
- Caching on batched requests: the two discounts do not combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Batch: 50% off — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-20
- Context window: 128,000 tokens — https://developers.openai.com/api/docs/models/gpt-4o-mini — checked 2026-12-21
- Shutdown date: 2027-01-14
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

## Anthropic

### Claude Fable 5.2

- Claude Fable 5.2 (`claude-fable-5-2`): input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching: write $10.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-21

### Claude Opus 5.6

- Claude Opus 5.6 (`claude-opus-5-6`): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $5.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Sonnet 5.6

- Claude Sonnet 5.6 (`claude-sonnet-5-6`): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Opus 5.5

- Claude Opus 5.5 (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching: write $5.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-21

### Claude Sonnet 5.5

- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching: write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-21

### Claude Haiku 5.5

- Claude Haiku 5.5 (`claude-haiku-5-5`): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching: write $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Long-prompt price band: above 100,000 input tokens a request — https://platform.claude.com/docs/en/about-claude/pricing#long-context-pricing — checked 2026-12-21
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-21
- Note: Requests over 100,000 prompt tokens (cache reads and writes count) are billed at the higher band ($0.50 input, $0.05 cache read, $0.625 5-minute cache write, $2.50 output per 1M).

### Claude Sonnet 4.6 (older model)

- Claude Sonnet 4.6 (`claude-sonnet-4-6`): input $3.00 / output $15.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching: write $3.75 / read $0.30 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 1,024 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-21

### Claude Haiku 4.5 (older model)

- Claude Haiku 4.5 (`claude-haiku-4-5-20251001`): input $1.00 / output $5.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-20
- Prompt caching: write $1.25 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-20
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-20
- Context window: 200,000 tokens (published as "200K tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-21

## Google

### Gemini Carbon

- Gemini Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-4-carbon — checked 2026-12-20
- Prompt caching: write $4.00 / read $0.20 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-21
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Context window: 1,048,576 tokens — https://aistudio.google.com/docs/models/gemini-4-carbon — checked 2026-12-21
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini Neon

- Gemini Neon (`gemini-4-neon`): input $3.00 / output $15.00 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-4-neon — checked 2026-12-20
- Prompt caching: write $3.00 / read $0.15 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-21
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Context window: 1,048,576 tokens — https://aistudio.google.com/docs/models/gemini-4-neon — checked 2026-12-21
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini Helium

- Gemini Helium (`gemini-helium`): input $1.50 / output $7.50 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-helium — checked 2026-12-20
- Prompt caching: write $1.50 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-21
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Context window: 1,048,576 tokens — https://aistudio.google.com/docs/models/gemini-helium — checked 2026-12-21
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 3.5 Flash-Lite

- Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`): input $0.30 / output $2.50 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite — checked 2026-12-20
- Prompt caching: write $0.30 / read $0.03 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-21
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.5-flash-lite — checked 2026-12-21
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 3 Flash Preview (older model)

- Gemini 3 Flash Preview (`gemini-3-flash-preview`): input $0.50 / output $3.00 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3-flash-preview — checked 2026-12-20
- Prompt caching: write $0.50 / read $0.05 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-21
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3-flash-preview — checked 2026-12-21
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 2.5 Flash-Lite (older model)

- Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`): input $0.10 / output $0.40 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-2.5-flash-lite — checked 2026-12-20
- Prompt caching: write $0.10 / read $0.01 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 2,048 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-21
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-2.5-flash-lite — checked 2026-12-21
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

## Mistral

### Mistral Large 4

- Mistral Large 4 (`mistral-large-4-0`): input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
- Prompt caching: write $0.70 / read $0.07 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-20
- Caching details: needs a code change; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 64 tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-21
- Caching on batched requests: not stated — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-21
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Context window: 1,000,000 tokens — https://docs.mistral.ai/models/mistral-large-4-0 — checked 2026-12-21
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Mistral Small 4

- Mistral Small 4 (`mistral-small-2603`): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
- Prompt caching: not available
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Context window: 256,000 tokens — https://docs.mistral.ai/models/mistral-small-4-0-26-03 — checked 2026-12-21
- Note: The pricing table lists no cached-input price, so caching is recorded as none; Mistral's caching doc does not say whether its general 10%-of-input rule applies to this model.

### Ministral 3 (3B)

- Ministral 3 (3B) (`ministral-3b-2512`): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
- Prompt caching: not available
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Context window: 256,000 tokens — https://docs.mistral.ai/models/ministral-3-3b-25-12 — checked 2026-12-21
- Note: The pricing table lists no cached-input price, so caching is recorded as none; Mistral's caching doc does not say whether its general 10%-of-input rule applies to this model.

### Mistral Medium 3.5 (older model)

- Mistral Medium 3.5 (`mistral-medium-3-5`): input $1.50 / output $7.50 per 1M tokens — https://mistral.ai/news/vibe-remote-agents-mistral-medium-3-5 — checked 2026-12-20
- Prompt caching: not available
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Context window: 256,000 tokens — https://docs.mistral.ai/models/mistral-medium-3-5-26-04 — checked 2026-12-21
- Shutdown date: 2027-04-30
- Note: Price taken from Mistral's announcement page because the deprecated model is no longer on the pricing table; no cached-input price is published, so caching is recorded as none.

### Mistral Large 3 (older model)

- Mistral Large 3 (`mistral-large-2512`): input $0.50 / output $1.50 per 1M tokens — https://mistral.ai/news/mistral-3 — checked 2026-12-20
- Prompt caching: not available
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-20
- Context window: 256,000 tokens — https://docs.mistral.ai/models/mistral-large-3-25-12 — checked 2026-12-21
- Shutdown date: 2027-04-30
- Note: Price taken from Mistral's announcement page because the deprecated model is no longer on the pricing table; no cached-input price is published, so caching is recorded as none.

## DeepSeek

### DeepSeek-V4-Pro

- DeepSeek-V4-Pro (`deepseek-v4-pro`): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- Prompt caching: write $1.32 / read $0.044 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-21
- Batch: not available
- Context window: 1,000,000 tokens (published as "1M", rounded) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- Note: Peak-hour rates (off-peak is half); cache lifetime and minimum cacheable prefix not published: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### DeepSeek-V4.1-Flash

- DeepSeek-V4.1-Flash (`deepseek-flash`): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- Prompt caching: write $0.30 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-21
- Batch: not available
- Context window: 1,000,000 tokens (published as "1M", rounded) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- Note: Peak-hour rates (off-peak is half); cache lifetime and minimum cacheable prefix not published: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### DeepSeek-V4-Flash (older model)

- DeepSeek-V4-Flash (`deepseek-v4-flash`): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- Prompt caching: write $0.30 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-21
- Batch: not available
- Context window: 1,000,000 tokens (published as "1M", rounded) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- Note: Retired model whose ID is served by DeepSeek-V4.1-Flash-1214 at Flash peak-hour rates (off-peak is half); cache lifetime and minimum cacheable prefix not published: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

## Open-weight (hosted on Together)

### Muse Spark Open 816B A42B

- Muse Spark Open 816B A42B (`meta-models/Muse-Spark-Open-816B-A42B`): input $1.25 / output $4.25 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-20
- Prompt caching: write $1.25 / read $0.15 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-21
- Batch: not available
- Context window: 1,048,576 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-21
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Muse Glimmer 30B

- Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`): input $0.35 / output $1.50 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-20
- Prompt caching: write $0.35 / read $0.04 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-21
- Batch: not available
- Context window: 131,072 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-21
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Qwen3.5 9B

- Qwen3.5 9B (`Qwen/Qwen3.5-9B`): input $0.17 / output $0.25 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-20
- Prompt caching: not available
- Batch: not available
- Context window: 262,144 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-21

## Assumptions

- Meterline committed-capacity discount: Meterline's discount is assumed to be a flat 20% off list price.
- Prices are each provider's standard real-time rate at the base prompt-size band. Where a provider charges more above a prompt length, the model's Long-prompt price band line gives the threshold. The engine never recommends a model, routes to it or lists it as an option for a line whose prompts are past its threshold. A current model past its threshold is priced at its base rate, and the report says that line's cost and savings are understated.
- A line whose requests do not fit today's model (its context window, or its maximum input where the page gives one) is refused: the form asks for a correction, and the server stores no report with such a line, so no stored report contains one. No model is recommended, routed to or listed for requests it does not fit.
- Where a provider does not publish a value or words it two ways, today's bill is priced at its lowest reading and every alternative at a cautious reading, not a worst case. So an open value never makes today's bill look higher than its lowest reading, but an alternative can still turn out dearer than shown if a provider's real cache minimum is above 1,024 tokens or its cache lives under five minutes. Requests that stay on today's model with today's switches are priced at today's reading at their own, smaller volume, so where a cache lifetime is published they can cost more a request than today. Where none is published they keep a hit rate of 1 at any volume, although fewer requests may really hit the cache less often. So when part of such a line is routed away, the saving shown for that line can be high by up to about 5% of the caching discount today's bill gets on that line, a bound that holds because the engine routes at most 40% of a line away (the routing shares are in `src/data/defaults.ts`). The error is largest when the line sends about two to three requests in one real cache lifetime, and below about 1.1 to 1.3 requests the saving is understated instead. An option listed for such a line that routes the easy share to today's model can overstate its saving over today's bill by up to about 7% of the same discount. The readings are below.
- Minimum cacheable prefix. A prefix shorter than the minimum gets no caching. Where none is published (GPT-4o, GPT-4o mini, DeepSeek-V4-Pro, DeepSeek-V4.1-Flash, DeepSeek-V4-Flash, Muse Spark Open 816B A42B, and Muse Glimmer 30B), today's setup has no minimum and an alternative takes 1,024 tokens, OpenAI's published minimum for its current models and within the 64 to 4,096 tokens the other providers publish. Where the page words it both per request and per prefix (Anthropic and Google), today's setup counts the whole request's input tokens and an alternative counts only the prefix.
- Cache lifetime. Where no fixed lifetime is published (GPT-4o, GPT-4o mini, Gemini Carbon, Gemini Neon, Gemini Helium, Gemini 3.5 Flash-Lite, Gemini 3 Flash Preview, Gemini 2.5 Flash-Lite, Mistral Large 4, DeepSeek-V4-Pro, DeepSeek-V4.1-Flash, DeepSeek-V4-Flash, Muse Spark Open 816B A42B, and Muse Glimmer 30B), today's setup counts every request as a cache hit and an alternative takes 300 s, the shortest lifetime any provider documents.
- Caching on batched requests. Today's setup gets cache prices on its batched requests where the provider documents that the two discounts combine or does not say, never where it says they do not; each model's line above gives which. An alternative never gets cache prices on batched requests.
