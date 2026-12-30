# Plan: pay sellers automatically once money is available

Status: proposal. Nothing here is built.

**The requirement (owner):** automatic payment driven by settings. When a seller's money meets the conditions set in Settings, the seller is
paid without asking and without anyone approving.

## How it works today (from the code)
| Step | Automatic? |
|---|---|
| 1. Shopper pays; the money is held in AfroTransact's Stripe account. | Yes |
| 2. Delivery, then a 7-day hold, then a transfer to the seller's Stripe account (`PaymentsJobs.releaseMaturedSettlements`, every 15 minutes). | Yes |
| 3. Stripe account to the seller's bank: payout schedule is `MANUAL` (`StripeConnectAdapter`). The seller asks (USD 25 minimum, one a day) and Finance approves (`PayoutServiceImpl`). | **No** |
| 4. Marking a payout paid or failed: payments has handlers for `payout.paid` / `payout.failed` (`StripeEventHandlers`) and staff can "sync". Whether Stripe actually delivers connected accounts' payout events to them is not checked. | **Unconfirmed** |

So "automatic payment" means automating steps 3 and 4.

## Recommendation: our own schedule, not Stripe's
Stripe can pay out on its own schedule, but it would pay everything in the seller's account, ignoring payout pauses, money reserved
for refunds that could not be taken back, and fees still owed. Keep the schedule `MANUAL` and add a job that pays the same
"available" amount the seller sees today.

## The settings (Admin > Settings > Payouts)
The job reads these each time it runs, so changing one needs no deployment.

| Condition | Setting | Starting value |
|---|---|---|
| Payment mode | **Automatic** or **On request**, switched at any time | On request |
| When | A schedule (cron expression with time zone), **developer only** | Weekly, Monday 09:00 America/Chicago |
| How much is owed | Pay when available is at least | USD 25 |
| Wait after delivery | Days before money becomes available (today the `SETTLEMENT_HOLD` environment value, 7 days) | 7 |
| Review limit | A payout of this amount **or more** is queued for an admin with payout permission | USD 2,500 (empty = no limit) |
| New sellers | Days since first sale before automatic payment starts | 30 |
| Bank details changed | Days to wait | 3 |
| Disputes | Do not pay while a dispute is open | On |
| Seller's choice (Seller Center) | Automatic or on request; follows the platform until the seller chooses | Follow |
| Per seller (Finance) | Never pay, with a reason | Off |

- **Switching mode takes effect at once, in both directions, with no deployment.**
  - To automatic: the next run pays whoever qualifies. Requests already waiting stay in Finance's queue and count against the
    seller's balance, so nothing is paid twice.
  - To on request: no new automatic payments. Money already sent to the bank carries on; payments queued for a person stay there.
  - In either mode a seller's own "request payout" keeps working.
- Money is paid only when **every** condition holds; otherwise the seller and Finance see which one did not.
- Only Finance and the super admin can change the settings. A change that lets more money out (a higher ceiling, a shorter wait)
  needs a second person to approve it; switching the mode does not. Every change records who, when, the old value and the new one.
- The stops that are not settings and can never be switched off: a payout pause or compliance hold, no connected account or Stripe
  has payouts disabled, money reserved for refunds or owed fees, AfroTransact Retail.

## Build order
1. **Know the result (needed first).** Confirm `payout.paid` and `payout.failed` from connected accounts reach the existing handlers, plus a daily job that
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
5. **Screens.** Admin: the settings above, a preview ("with these settings, the next run pays N sellers USD X") and the list of
   skipped sellers with the reason. Seller Center: next payment date and amount, history, why one is held. All languages.
6. **Roll out.** Off by default. Run in "report only" for two weeks (lists what it would pay, pays nothing) and compare with what
   Finance approves. Then turn on for a few sellers, then everyone.

## Owner decisions (2026-12-30)
- Weekly on a day we choose; the schedule is a cron expression that developers change in Admin without a deployment.
- The review limit is a setting; a payout at or above it waits for an admin with the right permission.
- Two people for oversight: a change that lets more money out (raising or removing the limit, shortening the wait, running more
  often) is proposed by one person and approved by another. The proposer cannot approve their own change.
- Sellers choose automatic or on request. When the platform is on request, nobody is paid automatically whatever they chose.

## How the changeable schedule works
The server wakes every minute, reads the saved expression and runs the payout job when a time has passed since the last run. The
last run is stored, and claimed with a database lock, so a restart or a second instance cannot run the same slot twice, and a slot
missed during a restart runs once afterwards. Admin refuses an invalid expression or one that runs more than once a day, and shows
the next three run times before saving.

## To confirm
- Does a queued (large) payout need one approver or two?
- To check with your accountant or counsel: any rule about how long you may hold sellers' money, and tax reporting for sellers.

## Tests that must pass before it is switched on
Running the job twice pays once; a crash between Stripe and the database pays once; each stop skips; refunds after a transfer
reduce the next payout; a failed payout returns the balance; amounts match the ledger to the cent in Stripe test mode.

## Not checked yet
Whether collection (pickup) orders are marked delivered, which starts the 7-day hold. If they are not, those sales never become
payable.
