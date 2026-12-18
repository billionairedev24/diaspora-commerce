-- V96: bind AI listing writer & Lola limits strictly to lolaTier and platform settings.
-- Missing/null lolaTier now defaults to NONE (no AI, no bot); tier quotas live in billing_setting.
insert into billing_setting (key, value, updated_by, updated_at) values
    ('ai_essentials_messages', '15', 'system', now()),
    ('ai_essentials_writings', '0', 'system', now()),
    ('ai_growth_messages', '100', 'system', now()),
    ('ai_growth_writings', '20', 'system', now()),
    ('ai_pro_messages', '400', 'system', now()),
    ('ai_pro_writings', '100', 'system', now())
on conflict (key) do nothing;

update plan set limits = limits - 'aiListingWriter';
