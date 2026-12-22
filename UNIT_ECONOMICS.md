# Unit economics

Meterline is fictional, so its margin and contract size are my assumptions. Published figures are linked. The point is to show which number the plan depends on.

## What a customer is worth

| Assumption | Value |
| --- | --- |
| Usage left after our own advice, at list price | $12,500 a month |
| Customer pays Meterline (20% off list, from the brief) | $10,000 a month, **$120,000 a year** |
| Meterline buys that capacity at 30% off list | $8,750 a month |
| Gross profit | $1,250 a month (12.5%), $15,000 a year |
| Customer stays | 24 months |
| Support and billing | $2,000 a year |

**Value of one customer: 24 × $1,250 − $4,000 = $26,000.**

This is a thin-margin business. For comparison, OpenRouter earns [about 5% on the spend it routes](https://sacra.com/c/openrouter/). So the honest figure to plan on is gross profit, not the $120,000. It also means our tool shrinks what Meterline can sell: it cuts the bill first. That is the price of being believed.

## From report to customer

| Step | Rate | Per 1,000 reports |
| --- | --- | --- |
| Report shows $10,000+ a month left to buy | 6% (assumed) | 60 |
| They ask for a call | 25% (assumed) | 15 |
| The call happens | 80% (assumed) | 12 |
| They sign | 15% | **1.8** |

One customer per 556 reports. The 15% sits between the 9.2% and 18.7% demo-to-close rates in [one study of 18,400 demos](https://visionary-marketing.co.uk/blog/b2b-demo-conversion-statistics-2026).

Selling costs about $2,500 a customer: 6.7 calls at two hours each and 20 hours of setup, at $75 an hour.

## Cost per customer, by channel

Labour at $50 an hour, no paid ads. Formula: cost ÷ (reports × share qualified × 25% × 80% × 15%) + $2,500.

| Channel (from GTM.md) | Cost | Reports | Qualified | Cost per customer | $26,000 ÷ cost |
| --- | --- | --- | --- | --- | --- |
| Reports made by hand for people who posted their bill | $1,000 | 15 | 30% | $9,900 | 2.6× |
| Price dataset, ordinary launch | $1,500 | 40 | 6% | $23,300 | 1.1× |
| Price dataset, if it breaks out | $1,500 | 1,000 | 6% | $3,300 | 7.8× |
| Model shutdown pages | $2,000 | 300 | 6% | $6,200 | 4.2× |
| Communities and newsletters | $750 | 60 | 6% | $9,400 | 2.8× |
| Meterline's own invoices and lost deals | $500 | 100 | 40% | $2,900 | 8.9× |

Leaving out the breakout, that is $5,750 for 515 reports: 2.1 customers at about $5,300 each. The dataset launch barely pays for itself unless it breaks out, so I would do it once and not repeat it.

Running the tool is close to free. An AI reading costs about $0.0001.

## What has to convert for this to be profitable

A report costs $11 to win ($5,750 ÷ 515). A customer leaves $23,500 after selling costs. So the plan breaks even at **one customer per 2,100 reports** (0.05%). The table above assumes 0.18%, almost four times that. If only 2% of reports were large enough, instead of 6%, we would still just clear it.

## $1M ARR in 18 months

$1,000,000 ÷ $120,000 = 8.3, so **9 customers**. At one per 556 reports that is 5,000 reports. Allowing three months to close a deal leaves 15 months: about 330 reports a month, or 1,300 visits if one visitor in four finishes.

What must be true:

1. **At least 6% of reports come from teams with $10,000+ a month left to buy.** This is the weakest number here. [Kruze's 2024 data](https://www.rho.co/blog/how-much-do-startups-spend-on-ai) put the median startup's AI spend a little above $130 a month and the average at $5,000 to $6,000, so a few big spenders carry the total. A tool that attracts hobbyists fails.
2. **Meterline can really buy at 30% off.** At 25% off, the gross profit halves.
3. **List prices hold.** If they fall 30%, the same nine customers are worth $756,000, and we need 12.
4. **Customers stay past the first contract,** although the tool that found them keeps telling them when to leave.

$1M of ARR here is only $125,000 a year in gross profit. That supports a free tool and part of one salesperson. It does not support paid ads.
