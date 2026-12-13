-- Announcement styles: besides the thin rotating bar, staff can make an announcement a scrolling ticker or a popup.
-- `style` is bar (default), ticker or popup; `everyMinutes` is how often a popup comes back until the shopper stops it
-- (0 = once per visit). Additive: existing announcements stay valid and stay bars.
update slot set payload_schema = jsonb_set(payload_schema, '{properties}', (payload_schema -> 'properties') || '{
  "style": {"type": "string", "enum": ["bar", "ticker", "popup"]},
  "everyMinutes": {"type": "integer", "minimum": 0, "maximum": 1440}}'::jsonb),
    description = 'Thin rotating bar above the header on every page, a scrolling ticker, or a popup that returns at the interval set here until the shopper stops it.'
where key = 'announcement_bar';
