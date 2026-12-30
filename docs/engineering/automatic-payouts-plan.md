# Plan: pay sellers automatically once money is available

Status: proposal. Nothing here is built.

## How it works today (from the code)
| Step | Automatic? |
|---|---|
| 1. Shopper pays; the money is held in AfroTransact's Stripe account. | Yes |
| 2. Delivery, then a 7-day hold, then a transfer to the seller's Stripe account (`PaymentsJobs.releaseMaturedSettlements`, every 15 minutes). | Yes |
| 3. Stripe account to the seller's bank: payout schedule is `MANUAL` (`StripeConnectAdapter`). The seller asks (USD 25 minimum, one a day) and Finance approves (`PayoutServiceImpl`). | **No** |
| 4. Marking a payout paid or failed: staff press "sync" (`syncWithStripe`). Payout webhooks are not handled. | **No** |

So "automatic payment" means automating steps 3 and 4.

## Recommendation: our own schedule, not Stripe's
Stripe can pay out on its own schedule, but it would pay everything in the seller's account, ignoring payout pauses, money reserved
for refunds that could not be taken back, and fees still owed. Keep the schedule `MANUAL` and add a job that pays the same
"available" amount the seller sees today.

## Build order
1. **Know the result (needed first).** Handle `payout.paid` and `payout.failed` from connected accounts, plus a daily job that
   re-checks anything still in transit. A failed payout returns the money to "available", tells the seller and Finance, and is not
   retried until the bank details change or Finance releases it.
2. **Make sending safe to repeat.** Save the request before calling Stripe. Before any retry, look for an existing Stripe payout
   with our request id: Stripe forgets idempotency keys after 24 hours, so the key alone does not prevent paying twice.
3. **The job.** On the payout day, for each seller with available >= minimum and none of the stops below, create a payout as the
   system (recorded as automatic in the audit trail). One per seller per day, the same rule as today. Safe to run twice or on two
   instances.
4. **Stops** (the seller is skipped and Finance sees why): payouts paused or compliance hold; no connected account or Stripe has
   payouts disabled; open dispute; bank details changed in the last 3 days; first ever payout; amount above the automatic limit.
   Skipped payouts wait in today's approval queue.
5. **Screens.** Seller: next payout date and amount, history, why one is on hold. Finance: an on/off switch for automatic payouts,
   the limit, and the list of skipped sellers. Seller Center wording and all languages.
6. **Roll out.** Off by default. Run in "report only" for two weeks (lists what it would pay, pays nothing) and compare with what
   Finance approves. Then turn on for a few sellers, then everyone.

## Decisions needed from the owner
| Question | Suggested |
|---|---|
| How often? | Weekly, one fixed day |
| Smallest automatic payout | USD 25, as today |
| Largest paid without a person approving | USD 2,500 |
| Do sellers opt in? | On for everyone; "request payout" stays |
| Keep the 7-day hold after delivery? | Yes |

To check with your accountant or counsel: any rule about how long you may hold sellers' money, and tax reporting for sellers.

## Tests that must pass before it is switched on
Running the job twice pays once; a crash between Stripe and the database pays once; each stop skips; refunds after a transfer
reduce the next payout; a failed payout returns the balance; amounts match the ledger to the cent in Stripe test mode.

## Not checked yet
Whether collection (pickup) orders are marked delivered, which starts the 7-day hold. If they are not, those sales never become
payable.
