# Load testing: the kinds of test, how to run each, and how to read the result

Scripts live in [`tools/perf`](../../tools/perf/README.md). This page says **which test to run for which question**, the commands,
what to watch while it runs, and what counts as a pass. The numbers below are starting points to agree on, not promises.

## Rules before you start

1. **Never run these against production** without a written go-ahead from the owner and a time window. UAT is the place.
2. **Checkout, payments, quotes and sign-up create real rows** (orders, Stripe test objects, emails, SMS). Run those flows only in UAT with
   Stripe in **test mode**, test accounts, and email/SMS pointed at test inboxes. Never put real customers' data in a load test.
3. **Tell the team and pick a quiet time.** A stress or spike test can make UAT unusable for everyone for the hour.
4. **UAT is small** (a single cluster with shared Postgres, Redis, Meilisearch and Kafka). Its limits are not production's. Use UAT numbers to
   find *bugs and bottlenecks* and to compare before and after a change, not to promise production capacity.
5. **Warm up first**: one smoke run, or a few manual requests, so JIT, caches and the search index are not cold.
6. Write down the **commit/image tag** you tested (`kubectl -n afrotransact-uat get deploy afrotransact-go afrotransact-core -o wide`).

## What you need

| Tool | Install | Best for |
|---|---|---|
| **k6** | `brew install k6` | Scripted profiles (smoke, load, stress, spike, soak, breakpoint) with pass/fail thresholds |
| **Apache JMeter** | `brew install jmeter` (Java 17+) | Multi-step shopper plans, an HTML dashboard, and teams who prefer a GUI plan |
| **Apache Bench (`ab`)** | built in on macOS | One URL, quick numbers |
| **hey** | `go install github.com/rakyll/hey@latest` | One URL, for a fixed time or count |
| **wrk** | `brew install wrk` | One URL at very high concurrency, latency histogram |

Point a test at UAT by setting the addresses (in the shell or in `.local/perf.env`, which is git-ignored):

```bash
GATEWAY_BFF_URL=https://uat.afrotransact.com/api/bff   # the shopper API the storefront calls
SEARCH_URL=https://uat.afrotransact.com/api/bff       # on UAT search is reached through the same shopper API (GET /v1/search)
PERF_MARKET=US
PERF_ZIP=78626
PERF_SEARCH_Q=garri
```

Confirm the two paths first with `curl -s -o /dev/null -w "%{http_code}\n" "$GATEWAY_BFF_URL/v1/home?market=US&zip=78626"` (expect `200`).
The default shopper journey calls: home, search, and one product page taken from the search result. If the search answer has no `hits[].atin`
(the shopper API may name the list differently), the product step is skipped and the run still passes: check the summary shows `step:product` requests, and
adjust the field name in `tools/perf/k6/scenarios/journey.js` (and the JSON path in the JMeter plan) if it does not. For JMeter on UAT use
`JM_HOST=uat.afrotransact.com JM_PORT=443 JM_PROTOCOL=https JM_SEARCH_HOST=uat.afrotransact.com JM_SEARCH_PORT=443`; the plan's base path is `/`, so
for the `/api/bff` prefix add it to the paths in the plan or put the BFF on its own host. I have not run either tool against UAT from this environment.

## Which test answers which question

| # | Test | Question it answers | Scripted? |
|---|---|---|---|
| 1 | Smoke | Does the script and the stack work at all? | yes (k6, JMeter) |
| 2 | Load | Does it stay fast at the **expected** number of users? | yes |
| 3 | Stress | At what load does it start to bend, and how does it fail? | yes (k6) |
| 4 | Spike | Does it survive a sudden jump (campaign email) and recover? | yes (k6) |
| 5 | Soak | Does it stay healthy for hours (leaks, pools, disk, queues)? | yes (k6) |
| 6 | Breakpoint | What is the most it can take? | yes (k6) |
| 7 | Scalability | Does a second replica really add capacity? | by hand, with 2 and 5 |
| 8 | Concurrency / race | Is it **correct** when many users do the same thing at once (last item, same coupon, same quote)? | by hand, below |
| 9 | Volume | Do lists, search and reports stay fast with lots of data? | by hand, below |
| 10 | Browser | How fast is the page for a real browser (images, JS)? | by hand (k6 browser or Lighthouse) |
| 11 | Resilience | What happens while a dependency is slow or restarts? | by hand, with a plan |

"x concurrent users" below means **K6_VUS** (k6) or **JM_THREADS** (JMeter). One virtual user loops the journey with a think time of
1 to 3 seconds between steps, like a person, so 100 users is roughly 40 to 60 requests per second, not 100.

## 1. Smoke (about 30 seconds)

Run this before every other test and after every deploy.

```bash
K6_PROFILE=smoke tools/perf/run-k6.sh journey        # k6: 2 users for 30 seconds
tools/perf/run-k6.sh smoke                           # the health checks only
JM_THREADS=2 JM_RAMP=5 JM_DURATION=30 tools/perf/run-jmeter.sh
```

Pass: no failed requests; every check is green. Anything else, fix that before a bigger test.

## 2. Load (about 15 minutes)

The **expected busy-hour** number of users. Ask the business for the number (peak shoppers online at once); start with 50 and double.

```bash
K6_PROFILE=load K6_VUS=100 K6_HOLD=10m tools/perf/run-k6.sh journey
JM_THREADS=100 JM_RAMP=120 JM_DURATION=900 tools/perf/run-jmeter.sh
make perf-k6-profile PROFILE=load K6_VUS=100
```

The profile ramps up over 2 minutes, holds for `K6_HOLD`, then ramps down.

Pass (starting targets): errors under 1 percent (the script fails the run above 5 percent), **p95 under 1.2 s** for every step,
p99 under 3 s, CPU on every service under about 70 percent, no restarts, no growth in the queue of unprocessed events.

## 3. Stress (about 20 minutes)

Steps at 50, 100, 150 and 200 percent of the expected users, each held for a few minutes, then down.

```bash
K6_PROFILE=stress K6_VUS=100 tools/perf/run-k6.sh journey      # steps at 50 / 100 / 150 / 200 users
```

You are looking for **the step where p95 or errors jump** and **what fails first** (CPU, database connections, Meilisearch, memory,
the gateway's own limits). A good failure is slow and clear (429/503 with a plain message, then recovery). A bad failure is wrong
answers, 500s, or a service that stays broken after the load stops.

## 4. Spike (about 10 minutes)

A jump from 10 percent to 100 percent of the users in 10 seconds, held for 3 minutes, then back down.

```bash
K6_PROFILE=spike K6_VUS=300 tools/perf/run-k6.sh journey
JM_THREADS=300 JM_RAMP=10 JM_DURATION=240 tools/perf/run-jmeter.sh
```

Pass: errors under 5 percent during the jump, and **p95 back to normal within 2 minutes of the drop**. Watch autoscaling
(`kubectl -n afrotransact-uat get hpa -w`, if autoscaling is on) and whether pods restart.

## 5. Soak (1 to 12 hours)

60 percent of the users for a long time. Start it in the evening; read it in the morning.

```bash
K6_PROFILE=soak K6_VUS=100 K6_HOLD=4h tools/perf/run-k6.sh journey
```

Watch the **trend, not the level**: memory climbing without coming back (`kubectl -n afrotransact-uat top pods` every hour), database
connections creeping up, disk or log growth, response time slowly rising, the Kafka consumer lag growing. Flat is a pass.

## 6. Breakpoint (until it breaks, at most 20 minutes)

The request **rate** (not the users) climbs from 5 per second to `K6_RATE_MAX`; the run **stops itself** when errors pass 5 percent or p95
passes 2 s. The last rate before it stopped is the most the stack takes with this journey.

```bash
K6_PROFILE=breakpoint K6_VUS=200 K6_RATE_MAX=400 tools/perf/run-k6.sh journey
```

Use it to compare: run it before and after a change and compare the number.

## 7. Scalability

Run the same **load** test with 1 replica and then 2, 3 (`kubectl -n afrotransact-uat scale deploy/afrotransact-go --replicas=N`; put the replicas
back, and note that Argo may reset a scale it did not make). Throughput that does not rise with replicas means the limit is somewhere shared
(the database, Redis, Meilisearch, one hot row).

## 8. Concurrency and race tests (correctness, by hand)

These need **a real shopper token** and test data, so there is no ready script yet. The shape is always: many users do the *same* thing
at the *same* moment, then you check the books. Create a few test sellers/products first.

| Case | What to do | Pass |
|---|---|---|
| **Last item** | One product with stock 5. 50 users add to cart and check out together (k6 or JMeter with a token per user). | Exactly 5 orders; stock is 0, never below; everyone else gets a clear "sold out". |
| **Same coupon** | A coupon with a use limit of 10. 50 users apply it together. | Exactly 10 succeed. |
| **Same delivery quote** | 20 requests for the same cart and address at once (the delivery quote request). | One quote request, not 20; the staff queue shows one. |
| **Double submit** | The same checkout submitted twice at once (same idempotency key). | One order, one charge. |
| **Seller price change under load** | Change a price while 100 users browse. | No error pages; shoppers see the old or the new price, never a broken page. |

After each: check the order, stock and ledger rows add up (the finance runbook's reconciliation applies), and that no request returned a 500.

## 9. Volume

Seed a lot of data in UAT with `make seed` options or the importer (100,000 products, 1,000,000 orders). Then time: search, a department page, the admin
Orders list, Listings, the finance ledger and a CSV export. Pass: every list under 2 s p95 with the data in place, and the search index still
answers while it is rebuilding (`afrotransact-go reindex`).

## 10. Browser

HTTP tests do not measure images, JavaScript or layout. Run **Lighthouse** (Chrome, "Performance", mobile) on the home page, a department page, a product page and
checkout, three times each; or `k6 browser` for a scripted flow. Targets: LCP under 2.5 s, CLS under 0.1, INP under 200 ms on a mid-range phone with throttling.

## 11. Resilience

Only with a plan agreed beforehand and the team told. While a **load** test runs, restart one pod (`kubectl -n afrotransact-uat rollout restart deploy/afrotransact-go`), or
slow a dependency. Pass: errors stay brief (under a minute), the system recovers on its own, and no order is lost or doubled.

## Reading the result

- **k6** prints a summary at the end: `http_req_duration` (use p95, not the average), `http_req_failed`, `checks`, and per-step numbers (the journey tags each
  request `home`, `search`, `product`). A red threshold line means the test **failed**. Save it: `k6 run --out json=tools/perf/results/run.json ...` (the `results` folder is git-ignored).
- **JMeter** writes `tools/perf/results/jmeter-<time>/report/index.html`: open it for response-time-over-time, throughput, and errors by type.
- Always compare **the same test, same data, same environment** before and after a change.

## What to record (copy this into the ticket)

```
Date/time and who:
Environment and image tags (core / go / storefront):
Test (type, tool, users or rate, duration):
Result: p95 per step, error rate, throughput:
First thing that broke or got slow, and at what load:
CPU / memory / DB connections at the peak:
Pass or fail against the targets, and the next step:
```

## Known gaps

- The scripted journey is **read-only** (home, search, product). Cart, checkout, quote and seller flows are not scripted yet; they need test tokens and test data.
- There is no ready dashboard here; read CPU, memory, connections and lag from the cluster and the database while a test runs.
- The thresholds in the scripts are starting points; agree real targets with the business and put them in `tools/perf/k6/lib/env.js`.
