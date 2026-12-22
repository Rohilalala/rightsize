# Tests

## How to run them

```bash
npm install
npm test                                        # every unit test: no keys, no network, no database
npx vitest run src/engine                       # one folder
npx vitest run src/engine/run.test.ts           # one file
npx vitest run -t "levers are not double-counted"   # one test by name
```

`npm test` runs more than 1,200 tests in under a minute. CI runs it with lint and type-check on every push to `main` and on every pull request.

The browser tests need a local Postgres and build the app first:

```bash
docker run -d --name rightsize-e2e-pg -e POSTGRES_PASSWORD=e2e -p 127.0.0.1:5544:5432 postgres:17
export DATABASE_URL=postgres://postgres:e2e@localhost:5544/postgres
npm run db:migrate
npx playwright install chromium
npm run test:e2e
```

They refuse to run against a database that is not on your own machine.

## The tests the brief asks for

| Requirement | Test |
| --- | --- |
| Levers are not double-counted | `run.test.ts`: "levers are not double-counted: they sum exactly to the total" |
| Caching is priced on the new model, not the replaced one | `run.test.ts`: "caching is priced on the recommended model, not the replaced one" |
| Batch and caching never share a token | `cost.test.ts`: "batch and caching never apply to the same tokens" |
| The quality requirement is respected | `run.test.ts`: "frontier requirement keeps the model" |
| No invented savings | `grade.test.ts`: "efficient setup: no savings, A, honest message, no Meterline push" |
| The plan never costs more than today | `grade.test.ts`: a run over every model, task and quality, and 5,000 random workloads |
| Valid AI output is accepted | `normalize.test.ts`: "turns the support-bot description into two draft lines, marking every unstated value" |
| Invalid AI output is refused | `normalize.test.ts`, the "rejected output" group: numbers out of range, wrong types, missing fields, too many lines |
| An AI failure falls back to the form | `respond.test.ts`: timeout, spent balance, refused limit, bad output |

## Unit tests

### Cost engine and data

| File | What it covers |
| --- | --- |
| `src/engine/cost.test.ts` | List price, cache hit rate from request volume, cache write premiums, minimum prefixes, batch discount |
| `src/engine/run.test.ts` | Choosing the model, lever order, savings that add up, routing, long prompts, context limits, reasons and notes |
| `src/engine/reading.test.ts` | Unpublished cache rules, read alike for two models from one provider |
| `src/engine/trail.test.ts` | "See the math" shows the rates, sources and hit rates each step used |
| `src/engine/grade.test.ts` | Score, letter bands, zero volume, the "already efficient" and Meterline thresholds |
| `src/data/data.test.ts` | Every rated model has a tier and a source for all six tasks; ratios match the scores they quote |
| `src/data/snapshot.test.ts` | Every price has a source and a date; six providers; sane discounts, cache rules and limits |

### Plain-English intake

| File | What it covers |
| --- | --- |
| `src/intake/normalize.test.ts` | Validating the model's output, filling gaps, marking what was assumed |
| `src/intake/grounding.test.ts` | Tracing each number back to the visitor's text |
| `src/intake/prompt.test.ts` | Every model listed, the rules present, the examples valid |
| `src/intake/respond.test.ts` | Order of the checks, timeout, one attempt, what each failure returns |
| `src/intake/call.test.ts` | Exactly what is sent to the provider, size limits, cost per day, error types |
| `src/intake/shared.test.ts` | One plain message per failure; the browser rejects a malformed answer |
| `src/app/api/intake/route.test.ts` | The endpoint: body size, limits, daily total, no caching |

### Server

| File | What it covers |
| --- | --- |
| `src/server/ratelimit.test.ts` | Every limit, failing closed or open, timeouts, IPv6, the daily spend sum |
| `src/server/create-report.test.ts` | The server recalculates; a forged result is ignored; ID collisions |
| `src/server/reports.test.ts` | Unguessable IDs, stored rows checked on the way out, old reports still load |
| `src/server/result-schema.test.ts` | The stored shape matches the engine, key by key |
| `src/server/leads.test.ts` | One row per lead, the same answer every time, honeypot, email limits |
| `src/server/email.test.ts` | The exact emails, escaping, links that never use the request's host |
| `src/server/db/client.test.ts` | No database needed to build; settings for a pooled connection |
| `src/server/db/tls.test.ts` | Verified TLS for any remote database |
| `src/app/actions.test.ts` | The two server actions wired to their limits and stores |
| `src/proxy.test.ts` | A tracking code in a report link is dropped before the page is made |
| `src/next-config.test.ts` | Security headers, the request size limit, and no logging of what a visitor typed |

### Form and prompt box

| File | What it covers |
| --- | --- |
| `src/schema/workload.test.ts` | Limits on every field, for workloads and leads |
| `src/schema/fit.test.ts` | Whether a request fits a model |
| `src/schema/family.test.ts` | Grouping models by family and version |
| `src/components/form/draft.test.ts` | Defaults, editing, errors, closed rows, when the context meter shows |
| `src/components/form/number.test.ts` | Reading "40k", "40.000" and "1.5M" as typed, and refusing what is unclear |
| `src/components/form/saved.test.ts` | Saving to the browser line by line, ignoring broken data |
| `src/components/form/merge.test.ts` | Adding AI-filled lines without losing typed ones |
| `src/components/form/outcome.test.ts` | One message per error |
| `src/components/home/spot.test.ts` | What the live checklist finds in a text |
| `src/components/home/names.test.ts` | Reading 92 model names in any spelling; asking when unclear |
| `src/components/home/parts.test.ts` | The scripted chat: replies become our own sentences or are refused |

### Report, sharing and landing page

| File | What it covers |
| --- | --- |
| `src/components/report/Report.test.ts` | The rendered report: element IDs, links, Meterline and "efficient" blocks |
| `src/components/report/view.test.ts` | The verdict and tiles say only what the numbers support |
| `src/components/report/Waterfall.test.ts` | The cost chart and its table |
| `src/components/report/inputs.test.ts` | "See the math" loses no input and repeats none |
| `src/components/report/format.test.ts` | Money and percentages |
| `src/components/report/LeadForm.test.ts` | The lead form's markup and promises |
| `src/components/report/leadOutcome.test.ts` | Email check and messages |
| `src/components/share/summary.test.ts` | Preview text and image: no names, labels or emails |
| `src/components/share/ShareBar.test.ts` | The "Grade your own" link is always there |
| `src/components/motion/motion.test.ts` | Rolling numbers and the grade ring |
| `src/app/landing.test.ts` | Word limits, FAQ, and `LANDING_COPY.md` matching the page |
| `src/app/demo.test.ts` | Each demo sentence states the workload it is priced on |
| `src/app/r/[id]/client-imports.test.ts` | The report page ships no server or validation code |

### Scripts

| File | What it covers |
| --- | --- |
| `scripts/gen-docs.test.ts` | `PRICING_SOURCES.md`, `MODEL_TIERS.md` and `PROMPTS.md` match the code |
| `scripts/eval-intake.test.ts` | The test descriptions are valid; paid runs need a yes and a cost limit |

One test in the last file is skipped by `npm test`: the paid run against the real model, started with `npm run eval:intake`.

## Browser tests

| File | What it covers |
| --- | --- |
| `e2e/main-path.spec.ts` | Form to report, reload, Back, double clicks, bad input, AI switched off |
| `e2e/onboarding.spec.ts` | Prompt box, checklist, chat questions, model menu, filled lines |
| `e2e/forms.spec.ts` | Typed numbers, the mouse wheel, sending twice, leaving mid-read, focus, long labels, short windows |
| `e2e/report-page.spec.ts` | Copy link, share buttons, moving between reports |
| `e2e/lead-form.spec.ts` | Saving a lead, errors, call requests, honeypot, no email in any URL |
| `e2e/http.spec.ts` | Status codes, caching, preview tags for link bots, preview image |
| `e2e/db-down.spec.ts` | What people see when the database is down |
| `e2e/a11y.spec.ts` | Headings, names on every control, the whole path by keyboard |
| `e2e/layout.spec.ts` | Phone and desktop: no sideways scrolling, targets large enough to tap |
| `e2e/motion.spec.ts` | Everything visible with reduced motion or without scripts |

Two browser tests are marked as expected failures: with JavaScript off, the "not found" page shows no text. The status code is still a correct 404.
