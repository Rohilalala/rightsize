# Architecture

Rightsize is one Next.js app. A small pure calculator does all the maths, and everything else (pages, database, AI, email) sits around it and can fail without changing a number.

## System diagram

```mermaid
flowchart LR
  subgraph Browser
    box["Prompt box<br/>checklist and chat, no AI"]
    form["Workload form<br/>saved in local storage"]
    page["Report page<br/>/r/id"]
  end

  subgraph Server["Next.js server (Node.js)"]
    intake["POST /api/intake"]
    guards["Length → IP limit → daily total<br/>→ 10 s timeout"]
    check["Validate, trace numbers,<br/>fill gaps, mark guesses"]
    create["createReport"]
    engine["Cost engine<br/>pure TypeScript"]
    data["Price and tier files<br/>source URL + date each"]
    lead["saveLead"]
    og["Preview image"]
  end

  box -->|"one request"| intake --> guards --> model["OpenAI gpt-6-luna<br/>strict JSON output"]
  model --> check --> form
  form -->|"checked by the visitor"| create --> engine
  data --> engine
  data --> check
  engine --> create --> db[("Postgres<br/>reports | leads")]
  db -->|"cached"| page
  db -->|"cached"| og
  page --> lead --> db
  lead -->|"after the answer"| mail["Resend"]
  guards <--> redis[("Upstash Redis<br/>counters")]
  create <--> redis
  lead <--> redis
```

## From plain English to a report

1. **Writing.** As the visitor types, patterns in the browser (`src/components/home/spot.ts`, `names.ts`) show which of nine facts the text already covers. This costs nothing and sends nothing. If the model or the volume is missing, a short scripted chat asks for it. A reply is turned into one of our own sentences or refused, so nothing typed there can steer the model.
2. **One request.** The button sends the text to `POST /api/intake`. The checks run cheapest first: size of the body, length of the text, whether the helper is on, the visitor's limit, the total for all visitors. Only then is the model called, once.
3. **Reading.** The model returns JSON in a fixed schema. It is told never to invent a number, and answers null when the text does not say.
4. **Checking.** The schema is validated again in our code. Each number is traced back to the visitor's own words, each model ID must exist in our price list, and gaps are filled from a fixed table. Anything the visitor did not say is marked.
5. **Review.** The lines appear in the same form a visitor can fill by hand. Nothing is priced until they press Calculate.
6. **Calculating.** `createReport` validates the workload again and runs the engine on the server. A result sent by a browser is never used. The workload, the result and the ID of the price file are stored under a random 72-bit ID.
7. **Reading the report.** `/r/{id}` renders on the server on its first visit and is then cached, because a stored report never changes. The preview image reads the same cached data. If the visitor leaves an email, it goes to a separate table that the report page never reads.

If step 2, 3 or 4 fails, the visitor gets one plain sentence and the form, which works without AI.

## The cost engine

`src/engine/` imports no framework, network, database or AI code, so the same workload always gives the same answer and every rule can be tested with round numbers.

Each lever is priced on what the lever before it left behind: **model switch → routing → caching → batch**. A saving is the cost before a step minus the cost after it, so the four always add up to the total and nothing is counted twice.

- **The switch comes first** because it changes the prices every later step uses.
- **Caching comes before batch** because a batched request gives up its cache discount here. Judging batch first once picked a plan that cost more than twice the best one ([RETRO.md](RETRO.md), question 2).
- **Meterline's 20% comes last**, on what is left, on its own line and outside the headline.

When a provider leaves something unpublished, such as a cache lifetime, today's bill gets the cheapest reading and the alternative a cautious one. That can miss a small saving, and it removes the largest way we found to overstate one. The cases that are left are in the FAQ. Two models from one provider that follow the same rule are read the same way, or a real saving between them would disappear.

Each lever is decided in order, not by searching every combination, and batch is all or nothing per line. The remaining known limits are listed in [the design](docs/2026-12-18-design.md), points 14 and 22.

## Why this stack

| Choice | Why | What I gave up |
| --- | --- | --- |
| Next.js 16, React 19, TypeScript | A shared link needs its preview tags and image in the first response, and this does both without a second service. I have also built with it before. | A smaller framework would ship less JavaScript. |
| Postgres with Drizzle | Reports are JSON, leads are rows, and one database holds both. Row-level security is on with no policies, so the public API of a host such as Supabase cannot read either table. | The speed of a key-value store, which we do not need. |
| Upstash Redis | Serverless instances share no memory, so counters have to live outside them. | One more service, and one more thing that can be down. |
| Zod | One schema checks the form, the AI's answer, the server's input and the row read back. | It is kept out of the report page's own scripts to keep them small. |
| OpenAI, called directly | A prepaid balance is a spending limit the provider enforces. A Vercel AI Gateway key with a daily budget also works, by setting a different variable. | No automatic switch to another provider. |
| Vitest, Playwright, Biome | Unit tests need no keys and no network, so anyone can run them after `npm install`. | Tests against the real services; those run by hand. |

## Keeping AI cost and latency bounded

| Limit | Value | When it is hit |
| --- | --- | --- |
| Description | 2,000 characters, 16 KB body | "Shorten it, or fill the form below" |
| Per visitor | 5 a minute, 20 a day | "Try again later, or fill the form below" |
| All visitors | 116 calls a day | "Reached its spending limit for now" |
| Output | 1,500 tokens | Counts as a failed answer |
| Time | 10 seconds, no retry | "Took too long" |
| Prepaid balance | Under $5, auto-recharge off | Same message as the daily total |

116 is worked out, not picked. The most one call can cost is 25,000 input tokens at $0.125 per million plus 1,500 output tokens at $0.50, or $0.003875. So 116 calls cost at most $0.45, against the brief's $5. A test redoes this sum from the price file. If someone deploys a dearer model, the server works out its worst day and switches the helper off when it passes $0.45.

The endpoint accepts only `application/json`, so another website cannot spend a visitor's allowance through their browser.

If Redis is down, the AI helper and the emails stop, because those cost money or reach other people. Reports and leads continue, because blocking a real visitor is worse than losing a counter.

In practice a call costs about $0.0001 and takes one to two seconds: a full run of 46 test descriptions cost $0.0049.

## What I would change for 10,000 reports a day

That is one every nine seconds on average, and perhaps ten times that at peak. I measured the parts first. Pricing a workload takes a few milliseconds, even with ten lines, so **compute is not the problem**.

1. **AI spend breaks first.** 10,000 calls at the real cost is about $1 a day, but the limit counts every call at its worst case, so it would stop at 116. I would reserve the worst case before a call and give back the difference after it, using the tokens the API reports. The $5 promise holds, with far more calls inside it. I would also skip the model when the browser's own reader already has all nine facts.
2. **Storage is next.** A stored report averages 6.7 KB compressed, so 10,000 a day is about 2 GB a month, and most of it is repeated formulas and source links. I would store the workload, the price file's ID and the engine's version, and rebuild the maths when someone opens it. That means keeping old engine versions runnable, which is why both IDs are already saved.
3. **Email needs a queue.** It is sent after the response and never retried. At this volume a failed send should be a job that tries again, and the limit of 90 a day has to move to a paid plan.
4. **Abuse limits need more than an IP.** An office shares one address and an attacker has many. I would add an invisible bot check on the AI call and the lead form.
5. **Connections.** Each instance holds one connection through a pooler. That is enough for writes. Reads mostly come from the page cache, and I would watch the pool before adding a replica.
