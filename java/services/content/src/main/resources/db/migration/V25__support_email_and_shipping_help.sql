-- Switch seeded support email to support@afrotransact.com and replace legacy multi-city seed copy with
-- dynamic Austin-launch coverage wording across help center articles (preserving any custom edits).

update site_config_revision
set document = jsonb_set(document, '{contacts,emails,support}', '"support@afrotransact.com"'::jsonb)
where document #>> '{contacts,emails,support}' = 'help@afrotransact.com';

update help_article
set sections = replace(sections::text, 'help@afrotransact.com', 'support@afrotransact.com')::jsonb,
    updated_at = now(),
    version = version + 1
where slug = 'help-center'
  and sections::text like '%help@afrotransact.com%';

update help_article
set sections = '[{"heading":"We ship for you","body":"Send your stock to an AfroTransact fulfilment location or hand off local orders and we handle delivery with USPS, UPS, FedEx, or our local fleet."},
                  {"heading":"Faster delivery","body":"Fulfilled by AfroTransact items qualify for same-day or next-day AfroTransact Delivery wherever our drivers cover (starting in the Greater Austin area)."},
                  {"heading":"Get started","body":"[Sell on AfroTransact](/sell), add your pickup location in Seller Center under Settings, Locations, and enable AfroTransact collection."}]'::jsonb,
    updated_at = now(),
    version = version + 1
where slug = 'fulfilled-by-afrotransact'
  and sections::text like '%Houston, Edison/Iselin and Atlanta%';

update help_article
set summary = 'Same-day local driver delivery in active areas, nationwide USPS/UPS/FedEx shipping, and convenient pickup.',
    sections = '[{"heading":"AfroTransact Delivery","body":"Our drivers deliver same-day or next-day across active local coverage areas—launching in the Greater Austin area and expanding metro by metro—with a doorstep photo and a one-time delivery code."},
                  {"heading":"Carrier shipping","body":"Sellers and fulfilment hubs ship nationwide via USPS, UPS, and FedEx. Tracking numbers and live status updates appear automatically in [Your orders](/orders)."},
                  {"heading":"Pickup","body":"Where offered near you, collect orders from an AfroTransact counter, locker, or participating seller''s shop—checkout notifies you when ready with your pickup code."},
                  {"heading":"Costs & cancelling before packing","body":"Exact delivery fees and arrival dates are shown package by package at checkout before you pay. Regular orders can be cancelled for a full refund anytime before they are packed."},
                  {"heading":"Damaged or missing packages","body":"If an order arrives damaged, wrong, or late, report it from [Get help with an order](/account/help) or reach us at support@afrotransact.com."}]'::jsonb,
    updated_at = now(),
    version = version + 1
where slug = 'shipping'
  and (sections::text like '%Houston, Edison/Iselin and Atlanta%' or sections::text like '%Our own drivers deliver%');
