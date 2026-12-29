# Performance opportunities: checkout on one instance (2026-12-28)

From reading the checkout path and from the UAT runs of 28 December (10 shoppers: 975 of 1,000 orders, 94 a minute; step times from a 100-order
run). Nothing here is changed yet. "Seen in code" means the behaviour is certain; how much time it costs is **not measured** until a before and
after run.

## Measure first
1. The cause of the 20 `503`s on checkout review:
   `kubectl -n afrotransact-uat logs deploy/afrotransact-go --since=24h | grep '"request failed"' | grep checkout/summary | head -20`
2. The round trip from the cluster to the external Postgres. Every item below that says "database" is multiplied by it.
3. Whether request traces (25 % sampled) can be viewed anywhere. If so, they show where `place` spends its 2 to 4 seconds.

## Opportunities, in the order I would do them

| # | What the code does | Change | Effort / risk |
|---|---|---|---|
| 1 | Checkout review reads the address book twice (`gateway-bff/internal/app/checkout.go` `Summary`, then `shopper_checkout.go` `summaryWithQuote`). | Fetch once and pass it on. | Small / low |
| 2 | While an order processes, the server re-reads it from the database every 0.1 s for each waiting shopper (`orders` `CheckoutServiceImpl.await` and `awaitChange`). | Back off (0.1, 0.2, 0.4 s), or have the workflow signal completion. | Small / low |
| 3 | Every checkout review reads saved cards live from Stripe (customer, then card list) and rewrites the local copy in a serializable transaction (`PaymentMethodServiceImpl.list`, `StripeJavaGateway.customerWallet`). | Serve the local copy; refresh from Stripe in the background or after a short age. A removed or new default card must still show correctly. | Medium / medium |
| 4 | Checkout review calls cart, addresses, cards, tax, pickup places, suggestions and credit one after another; pickup places once per seller. | Run the independent reads together. | Medium / medium |
| 5 | Database pools close all idle connections (`minimum-idle 0`, Go `MinConns 0`), so the first requests after a quiet spell reconnect over TLS. | Keep 1 or 2 open on the busy modules (within the connection budget). | Small / low |
| 6 | Java runs with the simple compiler only and the single-threaded memory cleaner (`TieredStopAtLevel=1`, `SerialGC`), and reserves half a core. | Compare runs with full compilation, then a 1-core reservation. Watch memory (limit 2048Mi). | Small / needs a test |
| 7 | Placing an order runs up to six workflow steps, one after another, before it answers; the gateway and the orders module each read the cart first. | Only if traces show this is where the time goes: merge or shorten steps. Workflow changes need versioning. | Large / high |

## Not yet traced
- The page after sign-in took about 5 s with 10 shoppers signing in at once (10 samples). Probably the home page.

## Checked and fine
- Order lines and checkout requests are indexed on the order id (the reads in item 2 are indexed).
- The home page's department and community searches already run together and are cached.
- The gateway re-prices the order at "Place order". That protects the shopper from paying a different total: keep it.

## The Stripe test limit
An order makes about five Stripe calls (two in review, one to create the payment, one to pay, one to confirm; an estimate from the code).
Stripe test mode allows 25 requests a second, so test runs may hit it at about 5 orders a second, roughly 30 scripted shoppers. Item 3 removes
two of the five.
