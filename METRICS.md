# Metrics

## North Star: large reports acted on, per month

A **large report** still has $10,000 or more a month to pay after our advice. That is the customer [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md) is built on.

**Acted on** means one of three things happened within 14 days: the visitor saved it by email, asked for a call, or a second person opened the link.

First target: 100 reports a month, 6 of them large, 3 of those acted on.

I chose it because it needs both sides to win. The visitor found the answer worth keeping or showing to someone. Meterline met a team worth talking to. Most people need this tool a few times a year, when a bill jumps or a model is retired, so daily or weekly active users would punish it for doing its job in one visit. Total reports is easy to grow with people who spend $20 a month.

## Three inputs that drive it

1. **Finish rate:** visits that end in a report. Target 25%. It measures the form and the plain-English box.
2. **Large share:** reports that are large. Target 6%. It measures whether we are reaching the right people.
3. **Second-reader rate:** reports opened by someone other than their author. Target 15%. It measures trust, because people don't forward numbers they doubt, and it brings the next visitor for free.

## What I would instrument first

Large share needs no tracking script. Every report is stored with its result, and every lead with its report, so large share and saves are database queries today.

First I would add three server-side events, with no cookies and nothing the visitor typed:

- `form_started`, so that finish rate has a denominator;
- `intake_result`, with the reason when it fails, because a broken AI helper looks just like an uninterested visitor;
- `report_opened`, with a yes or no for "same browser that made it".

Then one question by email, a week after someone leaves theirs: "Did you change anything?" It is the only way to learn whether the advice was used.

## What would make me change direction

- **Large share under 2% after 500 reports.** That is just above break-even (1.6%). The audience is wrong, so I would stop general launches and work only from Meterline's own prospects and public bills.
- **Fewer than 1 in 10 large reports acted on, after 50 of them.** The right people came and did not believe it. I would stop adding features and call ten of them.
- **Finish rate under 10% for two weeks.** I would drop the form as the starting point and take a usage export from the provider's console instead.

## What I would not track as success

Total dollars of savings shown. It goes up when the advice gets less careful, and the first person it would mislead is us.
