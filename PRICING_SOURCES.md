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
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $16.00 / output $60.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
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
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $4.00 / output $15.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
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
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $2.00 / output $7.50 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.1-terra — checked 2026-12-21
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output).

### GPT-6 Luna

- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
- Prompt caching: write $0.125 / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-21
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-6-luna — checked 2026-12-20
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $0.20 / output $0.75 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6-luna — checked 2026-12-21
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input, cached input and cache writes; 1.5x output).

### GPT-6.2 Astra (older model)

- GPT-6.2 Astra (`gpt-6.2-astra`): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $10.00 / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-6.2-astra — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $16.00 / output $60.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.2-astra — checked 2026-12-22
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.2-astra — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-6 Astra (older model)

- GPT-6 Astra (`gpt-6-astra`): input $10.00 / output $50.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $12.50 / read $1.00 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-6-astra — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $20.00 / output $75.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6-astra — checked 2026-12-22
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-6-astra — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-6.1 Sol (older model)

- GPT-6.1 Sol (`gpt-6.1-sol`): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $2.50 / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-6.1-sol — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $4.00 / output $15.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.1-sol — checked 2026-12-22
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-6.1-sol — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-6 Sol (older model)

- GPT-6 Sol (`gpt-6-sol`): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $2.50 / read $0.20 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-6-sol — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $4.00 / output $15.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-6-sol — checked 2026-12-22
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-6-sol — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-5.6 Sol (older model)

- GPT-5.6 Sol (`gpt-5.6-sol`): input $5.00 / output $30.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $6.25 / read $0.50 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.6-sol — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $10.00 / output $45.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.6-sol — checked 2026-12-22
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.6-sol — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-5.6 Terra (older model)

- GPT-5.6 Terra (`gpt-5.6-terra`): input $2.00 / output $12.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $2.50 / read $0.20 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.6-terra — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $4.00 / output $18.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.6-terra — checked 2026-12-22
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.6-terra — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-5.6 Luna (older model)

- GPT-5.6 Luna (`gpt-5.6-luna`): input $0.20 / output $1.20 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $0.25 / read $0.02 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 1800 s
- Minimum cacheable prefix: 1,024 tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.6-luna — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $0.40 / output $1.80 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.6-luna — checked 2026-12-22
- Maximum input: 922,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.6-luna — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The model page caps input at 922,000 tokens within the 1,050,000-token context window.

### GPT-5.5 (older model)

- GPT-5.5 (`gpt-5.5`): input $5.00 / output $30.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $5.00 / read $0.50 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.5 — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $10.00 / output $45.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.5 — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-5.5 Pro (older model)

- GPT-5.5 Pro (`gpt-5.5-pro`): input $30.00 / output $180.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: not available
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.5-pro — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $60.00 / output $270.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.5-pro — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output).

### GPT-5.4 (older model)

- GPT-5.4 (`gpt-5.4`): input $2.50 / output $15.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $2.50 / read $0.25 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.4 — checked 2026-12-22
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $5.00 / output $22.50 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.4 — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-5.4 Pro (older model)

- GPT-5.4 Pro (`gpt-5.4-pro`): input $30.00 / output $180.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: not available
- Batch: not available
- Long-prompt price band: above 272,000 input tokens a request; the whole request then pays input $60.00 / output $270.00 per 1M tokens (cache prices × 2) — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Context window: 1,050,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.4-pro — checked 2026-12-22
- Note: Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output). The pricing page lists a batch price but the model page says the Batch API is not supported, so no batch discount is counted.

### GPT-5.4 mini (older model)

- GPT-5.4 mini (`gpt-5.4-mini`): input $0.75 / output $4.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $0.75 / read $0.075 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.4-mini — checked 2026-12-22
- Context window: 400,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.4-mini — checked 2026-12-22
- Maximum input: 272,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.4-mini — checked 2026-12-22
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-5.4 nano (older model)

- GPT-5.4 nano (`gpt-5.4-nano`): input $0.20 / output $1.25 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $0.20 / read $0.02 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.4-nano — checked 2026-12-22
- Context window: 400,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.4-nano — checked 2026-12-22
- Maximum input: 272,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.4-nano — checked 2026-12-22
- Shutdown date: 2027-04-01
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-5.3-Codex (older model)

- GPT-5.3-Codex (`gpt-5.3-codex`): input $1.75 / output $14.00 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-5.3-codex — checked 2026-12-22
- Prompt caching: write $1.75 / read $0.175 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 400,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.3-codex — checked 2026-12-22
- Maximum input: 272,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.3-codex — checked 2026-12-22
- Shutdown date: 2027-04-01
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-5.2 (older model)

- GPT-5.2 (`gpt-5.2`): input $1.75 / output $14.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $1.75 / read $0.175 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.2 — checked 2026-12-22
- Context window: 400,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.2 — checked 2026-12-22
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-5.2 Pro (older model)

- GPT-5.2 Pro (`gpt-5.2-pro`): input $21.00 / output $168.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: not available
- Batch: not available
- Context window: 400,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.2-pro — checked 2026-12-22
- Note: The pricing page lists a batch price but the model page says the Batch API is not supported, so no batch discount is counted.

### GPT-5.1 (older model)

- GPT-5.1 (`gpt-5.1`): input $1.25 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $1.25 / read $0.125 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-5.1 — checked 2026-12-22
- Context window: 400,000 tokens — https://developers.openai.com/api/docs/models/gpt-5.1 — checked 2026-12-22
- Shutdown date: 2027-04-01
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-4.1 (older model)

- GPT-4.1 (`gpt-4.1`): input $2.00 / output $8.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $2.00 / read $0.50 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts do not combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-4.1 — checked 2026-12-22
- Context window: 1,047,576 tokens — https://developers.openai.com/api/docs/models/gpt-4.1 — checked 2026-12-22
- Shutdown date: 2027-01-14
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

### GPT-4.1 mini (older model)

- GPT-4.1 mini (`gpt-4.1-mini`): input $0.40 / output $1.60 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Prompt caching: write $0.40 / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-22
- Caching on batched requests: the two discounts do not combine — https://developers.openai.com/api/docs/pricing — checked 2026-12-22
- Batch: 50% off — https://developers.openai.com/api/docs/models/gpt-4.1-mini — checked 2026-12-22
- Context window: 1,047,576 tokens — https://developers.openai.com/api/docs/models/gpt-4.1-mini — checked 2026-12-22
- Shutdown date: 2027-01-14
- Note: The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.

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
- Long-prompt price band: above 100,000 input tokens a request; the whole request then pays input $0.50 / output $2.50 per 1M tokens (cache prices × 5) — https://platform.claude.com/docs/en/about-claude/pricing#long-context-pricing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-21
- Note: Requests over 100,000 prompt tokens (cache reads and writes count) are billed at the higher band ($0.50 input, $0.05 cache read, $0.625 5-minute cache write, $2.50 output per 1M).

### Claude Fable 5.1 (older model)

- Claude Fable 5.1 (`claude-fable-5-1`): input $10.00 / output $50.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $12.50 / read $0.25 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Fable 5 (older model)

- Claude Fable 5 (`claude-fable-5`): input $10.00 / output $50.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $12.50 / read $1.00 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Mythos 5.2 (not rated)

- Claude Mythos 5.2 (`claude-mythos-5-2`): input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $10.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22
- Note: Limited availability: only for organizations Anthropic has verified.

### Claude Mythos 5.1 (older model)

- Claude Mythos 5.1 (`claude-mythos-5-1`): input $10.00 / output $50.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $12.50 / read $0.25 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22
- Note: Limited availability: only for organizations Anthropic has verified.

### Claude Mythos 5 (older model)

- Claude Mythos 5 (`claude-mythos-5`): input $10.00 / output $50.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $12.50 / read $1.00 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22
- Note: Limited availability: only for organizations Anthropic has verified.

### Claude Opus 5 (older model)

- Claude Opus 5 (`claude-opus-5`): input $5.00 / output $25.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $6.25 / read $0.50 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 512 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Opus 4.8 (older model)

- Claude Opus 4.8 (`claude-opus-4-8`): input $5.00 / output $25.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $6.25 / read $0.50 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 1,024 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Opus 4.7 (older model)

- Claude Opus 4.7 (`claude-opus-4-7`): input $5.00 / output $25.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $6.25 / read $0.50 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 2,048 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Opus 4.6 (older model)

- Claude Opus 4.6 (`claude-opus-4-6`): input $5.00 / output $25.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $6.25 / read $0.50 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Opus 4.5 (older model)

- Claude Opus 4.5 (`claude-opus-4-5-20251101`): input $5.00 / output $25.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $6.25 / read $0.50 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 200,000 tokens (published as "200K tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22
- Shutdown date: 2027-01-22

### Claude Opus 4.1 (older model)

- Claude Opus 4.1 (`claude-opus-4-1-20250805`): input $15.00 / output $75.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $18.75 / read $1.50 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 1,024 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 200,000 tokens (published as "200K tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22
- Retired: Anthropic retired Claude Opus 4.1 on its own API on 2026-08-05; it is still served on Google Cloud (Google managed) and Amazon Bedrock, which sets its own bill.
- Note: The price is Anthropic's list price.

### Claude Opus 4 (older model)

- Claude Opus 4 (`claude-opus-4-20250514`): input $15.00 / output $75.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $18.75 / read $1.50 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 200,000 tokens (published as "200K tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22
- Retired: Anthropic retired Claude Opus 4 on its own API on 2026-06-15; it is still served on Google Cloud (Google managed), which sets its own bill.
- Note: The price is Anthropic's list price. The caching page no longer gives this model's minimum prefix: today's bill counts none, a change assumes 1,024 tokens.

### Claude Sonnet 5 (older model)

- Claude Sonnet 5 (`claude-sonnet-5`): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $2.50 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 1,024 tokens, worded both per request and per prefix — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22

### Claude Sonnet 4.5 (older model)

- Claude Sonnet 4.5 (`claude-sonnet-4-5-20250929`): input $3.00 / output $15.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $3.75 / read $0.30 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 200,000 tokens (published as "200K tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22
- Retired: Anthropic retired Claude Sonnet 4.5 on its own API on 2026-11-30; it is still served on Amazon Bedrock, which sets its own bill.
- Note: The price is Anthropic's list price. The caching page no longer gives this model's minimum prefix: today's bill counts none, a change assumes 1,024 tokens.

### Claude Sonnet 4 (older model)

- Claude Sonnet 4 (`claude-sonnet-4-20250514`): input $3.00 / output $15.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing#model-pricing — checked 2026-12-22
- Prompt caching: write $3.75 / read $0.30 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://platform.claude.com/docs/en/build-with-claude/prompt-caching#cache-limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-22
- Batch: 50% off — https://platform.claude.com/docs/en/about-claude/pricing#batch-processing — checked 2026-12-22
- Context window: 200,000 tokens (published as "200K tokens", rounded) — https://platform.claude.com/docs/en/about-claude/models/overview — checked 2026-12-22
- Retired: Anthropic retired Claude Sonnet 4 on its own API on 2026-06-15; it is still served on Google Cloud (Google managed), which sets its own bill.
- Note: The price is Anthropic's list price. The caching page no longer gives this model's minimum prefix: today's bill counts none, a change assumes 1,024 tokens.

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

### Gemini Hydrogen (not rated)

- Gemini Hydrogen (`gemini-4-hydrogen`): input $1.50 / output $7.50 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-4-hydrogen — checked 2026-12-22
- Prompt caching: write $1.50 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Context window: 1,048,576 tokens — https://aistudio.google.com/docs/models/gemini-4-hydrogen — checked 2026-12-22
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 3.8 Flash (not rated)

- Gemini 3.8 Flash (`gemini-3.8-flash`): input $0.75 / output $3.75 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3.8-flash — checked 2026-12-22
- Prompt caching: write $0.75 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.8-flash — checked 2026-12-22
- Price change: Google doubles the price of Gemini 3.8 Flash on 2027-01-01, to $1.50 input, $7.50 output and $0.15 cached input per 1M tokens.
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 3.6 Flash (older model)

- Gemini 3.6 Flash (`gemini-3.6-flash`): input $0.75 / output $3.75 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3.6-flash — checked 2026-12-22
- Prompt caching: write $0.75 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.6-flash — checked 2026-12-22
- Price change: Google doubles the price of Gemini 3.6 Flash on 2027-01-01, to $1.50 input, $7.50 output and $0.15 cached input per 1M tokens.
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 3.1 Pro Preview (not rated)

- Gemini 3.1 Pro Preview (`gemini-3.1-pro-preview`): input $2.00 / output $12.00 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3.1-pro-preview — checked 2026-12-22
- Prompt caching: write $2.00 / read $0.20 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: cached input costs the same in a batch as outside it, so only the rest is discounted — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Long-prompt price band: above 200,000 input tokens a request; the whole request then pays input $4.00 / output $18.00 per 1M tokens (cache prices × 2) — https://aistudio.google.com/docs/pricing#gemini-3.1-pro-preview — checked 2026-12-22
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.1-pro-preview — checked 2026-12-22
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents). Requests over 200,000 prompt tokens are billed at a higher band ($4 input, $18 output, $0.40 cached input per 1M). Cached input in a batch costs the same as outside one.

### Gemini 3.1 Flash-Lite (older model)

- Gemini 3.1 Flash-Lite (`gemini-3.1-flash-lite`): input $0.25 / output $1.50 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite — checked 2026-12-22
- Prompt caching: write $0.25 / read $0.025 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.1-flash-lite — checked 2026-12-22
- Shutdown date: 2027-05-07
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 3.7 Flash (older model)

- Gemini 3.7 Flash (`gemini-3.7-flash`): input $0.75 / output $3.75 per 1M tokens — https://aistudio.google.com/docs/deprecations — checked 2026-12-22
- Prompt caching: write $0.75 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.8-flash — checked 2026-12-22
- Retired: Google has retired Gemini 3.7 Flash: requests to it go to Gemini 3.8 Flash and are billed at its price.
- Price change: Google doubles the price of Gemini 3.7 Flash on 2027-01-01, to $1.50 input, $7.50 output and $0.15 cached input per 1M tokens.
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 3.5 Flash (older model)

- Gemini 3.5 Flash (`gemini-3.5-flash`): input $0.75 / output $3.75 per 1M tokens — https://aistudio.google.com/docs/deprecations — checked 2026-12-22
- Prompt caching: write $0.75 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.6-flash — checked 2026-12-22
- Retired: Google has retired Gemini 3.5 Flash: requests to it go to Gemini 3.6 Flash and are billed at its price.
- Price change: Google doubles the price of Gemini 3.5 Flash on 2027-01-01, to $1.50 input, $7.50 output and $0.15 cached input per 1M tokens.
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 2.5 Pro (older model)

- Gemini 2.5 Pro (`gemini-2.5-pro`): input $0.75 / output $3.75 per 1M tokens — https://aistudio.google.com/docs/deprecations — checked 2026-12-22
- Prompt caching: write $0.75 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.8-flash — checked 2026-12-22
- Retired: Google has retired Gemini 2.5 Pro: requests to it go to Gemini 3.8 Flash and are billed at its price.
- Price change: Google doubles the price of Gemini 2.5 Pro on 2027-01-01, to $1.50 input, $7.50 output and $0.15 cached input per 1M tokens.
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 2.5 Flash (older model)

- Gemini 2.5 Flash (`gemini-2.5-flash`): input $0.30 / output $2.50 per 1M tokens — https://aistudio.google.com/docs/deprecations — checked 2026-12-22
- Prompt caching: write $0.30 / read $0.03 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-22
- Caching on batched requests: the two discounts combine — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-22
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3.5-flash-lite — checked 2026-12-22
- Retired: Google has retired Gemini 2.5 Flash: requests to it go to Gemini 3.5 Flash-Lite and are billed at its price.
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 3 Flash Preview (older model)

- Gemini 3 Flash Preview (`gemini-3-flash-preview`): input $0.50 / output $3.00 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-3-flash-preview — checked 2026-12-20
- Prompt caching: write $0.50 / read $0.05 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 4,096 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-21
- Caching on batched requests: cached input costs the same in a batch as outside it, so only the rest is discounted — https://aistudio.google.com/docs/batch-api — checked 2026-12-21
- Batch: 50% off — https://aistudio.google.com/docs/batch-api — checked 2026-12-20
- Context window: 1,048,576 tokens (published as the input token limit) — https://aistudio.google.com/docs/models/gemini-3-flash-preview — checked 2026-12-21
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Gemini 2.5 Flash-Lite (older model)

- Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`): input $0.10 / output $0.40 per 1M tokens — https://aistudio.google.com/docs/pricing#gemini-2.5-flash-lite — checked 2026-12-20
- Prompt caching: write $0.10 / read $0.01 per 1M tokens — https://aistudio.google.com/docs/caching#implicit-caching — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 2,048 tokens, worded both per request and per prefix — https://aistudio.google.com/docs/caching#limitations — checked 2026-12-21
- Caching on batched requests: cached input costs the same in a batch as outside it, so only the rest is discounted — https://aistudio.google.com/docs/batch-api — checked 2026-12-21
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

### Mistral 5 Flash (not rated)

- Mistral 5 Flash (`mistral-5-flash`): input $0.21 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-22
- Prompt caching: write $0.21 / read $0.025 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 64 tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-22
- Caching on batched requests: not stated — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-22
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M", rounded) — https://docs.mistral.ai/models/mistral-5-flash — checked 2026-12-22
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Mistral 5 Nano (not rated)

- Mistral 5 Nano (`mistral-5-nano`): input $0.105 / output $0.30 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-22
- Prompt caching: write $0.105 / read $0.0125 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-22
- Caching details: needs a code change; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 64 tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-22
- Caching on batched requests: not stated — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-22
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M", rounded) — https://docs.mistral.ai/models/mistral-5-nano — checked 2026-12-22
- Note: Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).

### Ministral 3 (14B) (not rated)

- Ministral 3 (14B) (`ministral-14b-2512`): input $0.20 / output $0.20 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-22
- Prompt caching: not available
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-22
- Context window: 256,000 tokens — https://docs.mistral.ai/models/ministral-3-14b-25-12 — checked 2026-12-22
- Note: The pricing table lists no cached-input price, so caching is recorded as none; Mistral's caching doc does not say whether its general 10%-of-input rule applies to this model.

### Ministral 3 (8B) (not rated)

- Ministral 3 (8B) (`ministral-8b-2512`): input $0.15 / output $0.15 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-22
- Prompt caching: not available
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-22
- Context window: 256,000 tokens — https://docs.mistral.ai/models/ministral-3-8b-25-12 — checked 2026-12-22
- Note: The pricing table lists no cached-input price, so caching is recorded as none; Mistral's caching doc does not say whether its general 10%-of-input rule applies to this model.

### Magistral Medium 1.2 (older model)

- Magistral Medium 1.2 (`magistral-medium-2509`): input $2.00 / output $5.00 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-22
- Prompt caching: not available
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-22
- Context window: 128,000 tokens — https://docs.mistral.ai/models/magistral-medium-1-2-25-09 — checked 2026-12-22
- Note: The pricing table lists no cached-input price, so caching is recorded as none; Mistral's caching doc does not say whether its general 10%-of-input rule applies to this model.

### Magistral Small 1.2 (older model)

- Magistral Small 1.2 (`magistral-small-2509`): input $0.50 / output $1.50 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-22
- Prompt caching: not available
- Batch: 50% off — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-22
- Context window: 128,000 tokens — https://docs.mistral.ai/models/magistral-small-1-2-25-09 — checked 2026-12-22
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
- Off-peak: 133 of every 168 hours cost 50% of the prices above — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M", rounded) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- Note: Peak-hour rates (off-peak is half); cache lifetime and minimum cacheable prefix not published: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### DeepSeek-V4.1-Flash

- DeepSeek-V4.1-Flash (`deepseek-flash`): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- Prompt caching: write $0.30 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-21
- Batch: not available
- Off-peak: 133 of every 168 hours cost 50% of the prices above — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M", rounded) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- Note: Peak-hour rates (off-peak is half); cache lifetime and minimum cacheable prefix not published: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### DeepSeek-V4-Flash (older model)

- DeepSeek-V4-Flash (`deepseek-v4-flash`): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-20
- Prompt caching: write $0.30 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-20
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://api-docs.deepseek.com/guides/kv_cache/ — checked 2026-12-21
- Batch: not available
- Off-peak: 133 of every 168 hours cost 50% of the prices above — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-22
- Context window: 1,000,000 tokens (published as "1M", rounded) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- Retired: DeepSeek has retired DeepSeek-V4-Flash: requests to its ID are served by DeepSeek-V4.1-Flash-1214 and billed at Flash rates.
- Note: Peak-hour rates (off-peak is half); cache lifetime and minimum cacheable prefix not published: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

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

### Kimi K3.1 Pro (not rated)

- Kimi K3.1 Pro (`moonshotai/Kimi-K3.1-Pro`): input $2.00 / output $10.00 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $2.00 / read $0.20 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,576 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Kimi K3 (older model)

- Kimi K3 (`moonshotai/Kimi-K3`): input $3.00 / output $15.00 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $3.00 / read $0.30 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,576 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### GLM-5.3 (not rated)

- GLM-5.3 (`zai-org/GLM-5.3`): input $1.26 / output $3.96 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $1.26 / read $0.234 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,575 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### GLM-5.3 Flash (not rated)

- GLM-5.3 Flash (`zai-org/GLM-5.3-Flash`): input $0.15 / output $0.50 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $0.15 / read $0.03 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,575 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### GLM-5.2 (older model)

- GLM-5.2 (`zai-org/GLM-5.2`): input $1.40 / output $4.40 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $1.40 / read $0.26 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,575 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### MiniMax M3.1 Flash (not rated)

- MiniMax M3.1 Flash (`MiniMaxAI/MiniMax-M3.1-Flash`): input $0.15 / output $0.60 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $0.15 / read $0.015 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,576 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Step 5 (not rated)

- Step 5 (`stepfun-ai/Step-5`): input $1.00 / output $2.70 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $1.00 / read $0.10 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,576 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Hy4 (not rated)

- Hy4 (`tencent/Hy4`): input $0.834 / output $2.501 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $0.834 / read $0.042 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,576 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Inkling 2 Small (not rated)

- Inkling 2 Small (`thinkingmachines/Inkling-2-Small`): input $0.30 / output $1.00 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $0.30 / read $0.03 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 1,048,576 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Nemotron 3.5 Super VL (not rated)

- Nemotron 3.5 Super VL (`nvidia/NVIDIA-Nemotron-3.5-Super-VL`): input $0.15 / output $0.50 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $0.15 / read $0.02 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 262,144 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Glimpse 1.0 (not rated)

- Glimpse 1.0 (`elorian-labs/glimpse-1.0`): input $0.60 / output $3.00 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $0.60 / read $0.06 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 262,144 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

### Ripple 65B Preview (not rated)

- Ripple 65B Preview (`ricursive-ai/Ripple-65B-Preview`): input $0.20 / output $0.60 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Prompt caching: write $0.20 / read $0.02 per 1M tokens — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Caching details: automatic; cache lifetime 300 s, assumed (none is published); no write premium
- Minimum cacheable prefix: 1,024 tokens, assumed (none is published) — https://docs.together.ai/docs/inference/chat/prompt-caching — checked 2026-12-22
- Batch: not available
- Context window: 131,072 tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-22
- Note: The docs say cache entries typically last about an hour on a best-effort basis and may be evicted sooner under heavy load, and that the minimum cacheable prefix varies by model without giving it: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the shortest any provider documents) and 1,024 tokens.

## Assumptions

- Meterline committed-capacity discount: Meterline's discount is assumed to be a flat 20% off list price.
- Prices are each provider's standard real-time rate. Where a provider charges more above a prompt length, the model's Long-prompt price band line gives the threshold and the higher prices: a line whose input tokens per request are past the threshold pays them on the whole request, batch and cache discounts applied to them, whether the model is the current one, the recommended one, the routing target or a listed option. The report says so when it is the current or recommended model.
- Off-peak prices (DeepSeek-V4-Pro, DeepSeek-V4.1-Flash, and DeepSeek-V4-Flash). Peak is 01:00 to 04:00 and 06:00 to 10:00 UTC, Monday to Friday: 35 of 168 hours. Today's reading assumes traffic spread evenly over the week and multiplies every price by 1 − (133 ÷ 168) × (1 − 0.5) = 0.6042; a change is priced at the peak rate, except where a DeepSeek model replaces a DeepSeek model, which is read as today's bill is. Chinese public holidays are also off-peak and are not counted.
- A line whose requests do not fit today's model (its context window, or its maximum input where the page gives one) is refused: the form asks for a correction, and the server stores no report with such a line, so no stored report contains one. No model is recommended, routed to or listed for requests it does not fit.
- Where a provider does not publish a value or words it two ways, today's bill is priced at its lowest reading and every alternative at a cautious reading, not a worst case. One exception, taken point by point: the recommended model, from today's provider and host, at input and output list prices no higher than today's model's and on today's switches, gets today's reading of the cache lifetime, the cache minimum, cache prices on batched requests and off-peak hours where that same point is open, or documented to apply, for today's model too, so that one unknown is not read two ways; its own published figures always stand. A share routed to any model other than today's stays cautious. So an open value never makes today's bill look higher than its lowest reading, but an alternative can still turn out dearer than shown if a provider's real cache minimum is above 1,024 tokens or its cache lives under five minutes. Requests that stay on today's model with today's switches are priced at today's reading at their own, smaller volume, so where a cache lifetime is published they can cost more a request than today. Where none is published they keep a hit rate of 1 at any volume, although fewer requests may really hit the cache less often. So when part of such a line is routed away, the saving shown for that line can be high by up to about 5% of the caching discount today's bill gets on that line, a bound that holds because the engine routes at most 40% of a line away (the routing shares are in `src/data/defaults.ts`). The error is largest when the line sends about two to three requests in one real cache lifetime, and below about 1.1 to 1.3 requests the saving is understated instead. An option listed for such a line that routes the easy share to today's model can overstate its saving over today's bill by up to about 7% of the same discount. The readings are below.
- Minimum cacheable prefix. A prefix shorter than the minimum gets no caching. Where none is published (GPT-5.5, GPT-5.4, GPT-5.4 mini, GPT-5.4 nano, GPT-5.3-Codex, GPT-5.2, GPT-5.1, GPT-4.1, GPT-4.1 mini, GPT-4o, GPT-4o mini, Claude Opus 4, Claude Sonnet 4.5, Claude Sonnet 4, DeepSeek-V4-Pro, DeepSeek-V4.1-Flash, DeepSeek-V4-Flash, Muse Spark Open 816B A42B, Muse Glimmer 30B, Kimi K3.1 Pro, Kimi K3, GLM-5.3, GLM-5.3 Flash, GLM-5.2, MiniMax M3.1 Flash, Step 5, Hy4, Inkling 2 Small, Nemotron 3.5 Super VL, Glimpse 1.0, and Ripple 65B Preview), today's setup has no minimum and an alternative takes 1,024 tokens, OpenAI's published minimum for its current models and within the 64 to 4,096 tokens the other providers publish. Where the page words it both per request and per prefix (Anthropic and Google), today's setup counts the whole request's input tokens and an alternative counts only the prefix.
- Cache lifetime. Where no fixed lifetime is published (GPT-5.5, GPT-5.4, GPT-5.4 mini, GPT-5.4 nano, GPT-5.3-Codex, GPT-5.2, GPT-5.1, GPT-4.1, GPT-4.1 mini, GPT-4o, GPT-4o mini, Gemini Carbon, Gemini Neon, Gemini Helium, Gemini 3.5 Flash-Lite, Gemini Hydrogen, Gemini 3.8 Flash, Gemini 3.6 Flash, Gemini 3.1 Pro Preview, Gemini 3.1 Flash-Lite, Gemini 3.7 Flash, Gemini 3.5 Flash, Gemini 2.5 Pro, Gemini 2.5 Flash, Gemini 3 Flash Preview, Gemini 2.5 Flash-Lite, Mistral Large 4, Mistral 5 Flash, Mistral 5 Nano, DeepSeek-V4-Pro, DeepSeek-V4.1-Flash, DeepSeek-V4-Flash, Muse Spark Open 816B A42B, Muse Glimmer 30B, Kimi K3.1 Pro, Kimi K3, GLM-5.3, GLM-5.3 Flash, GLM-5.2, MiniMax M3.1 Flash, Step 5, Hy4, Inkling 2 Small, Nemotron 3.5 Super VL, Glimpse 1.0, and Ripple 65B Preview), today's setup counts every request as a cache hit and an alternative takes 300 s, the shortest lifetime any provider documents.
- Caching on batched requests. Today's setup gets cache prices on its batched requests where the provider documents that the two discounts combine or does not say, never where it says they do not; each model's line above gives which. Where the cached price is the same in batch, the cached part is not halved. An alternative does not, with one exception: a recommended model from today's provider and host, at list prices no higher and on today's switches, gets them where its page says the discounts combine (or neither model's page says) and today's model gets them too.
