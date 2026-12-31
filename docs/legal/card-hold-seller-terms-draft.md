# Draft seller terms: collecting orders before the card hold ends

Draft for legal review. Not published. To publish, add the agreed text to Seller Terms in Admin (published pages).

## Proposed clause

**Orders must be collected while the shopper's payment is held.** When a shopper places an order, their card is authorised for the order
amount; it is charged when the goods are collected. A card authorisation lasts only a limited time set by the shopper's card issuer,
usually up to seven days.

1. You must have each order ready so that it can be collected before the date shown as **Collect by** on the order.
2. We will email you before that date. You remain responsible for collection even if an email does not reach you.
3. An order, or the part of it you sell, that has not been collected shortly before the authorisation ends is cancelled. The shopper is
   not charged, you are not paid for it, and you must not hand over the goods for that order.
4. Repeated cancellations for this reason may count against your seller account.

## Questions for the lawyer
- Is point 4 wanted, and what counts as "repeated"?
- Does anything extra apply to perishable goods the seller has already prepared?
- Should shoppers be told of the same rule in the Terms of Sale?

## How it works
- Warnings go out 3 days and 1 day before the deadline; cancellation happens 12 hours before it.
- The deadline is the one Stripe reports for the authorisation, or 7 days when Stripe gives none.
- The rule is **switched off** (`at.orders.payment-hold.enabled`). Publish the terms before switching it on.
