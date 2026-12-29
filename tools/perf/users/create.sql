-- Load-test shoppers, copied from ONE template account (database `core`, schema `identity`). Run through load-users.sh.
-- Variables: template (email of a verified customer with a default address), count, domain.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path TO identity;
SELECT set_config('load.template', lower(:'template'), true) AS template \gset ignored_

DO $$
DECLARE t user_account%ROWTYPE;
BEGIN
  SELECT * INTO t FROM user_account WHERE lower(email) = current_setting('load.template');
  IF NOT FOUND THEN RAISE EXCEPTION 'No account for the template email'; END IF;
  IF NOT t.email_verified OR NOT t.enabled OR t.password_hash IS NULL THEN
    RAISE EXCEPTION 'The template account must be verified, enabled and have a password';
  END IF;
  IF EXISTS (SELECT 1 FROM user_role WHERE user_id = t.id AND role_key <> 'account.customer') THEN
    RAISE EXCEPTION 'The template must be a plain customer account (no staff, seller or provider role)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM customer_address WHERE user_id = t.id AND is_default) THEN
    RAISE EXCEPTION 'The template account has no default address: add one in the storefront';
  END IF;
END $$;

INSERT INTO user_account (id, first_name, last_name, email, email_verified, password_hash, enabled, sms_consent, terms_accepted_at, created_at, updated_at, version)
SELECT gen_random_uuid(), 'Load', 'Shopper ' || g, 'load' || lpad(g::text, 5, '0') || '@' || :'domain', true, t.password_hash, true, false, now(), now(), now(), 0
FROM user_account t CROSS JOIN generate_series(1, :count) AS g
WHERE lower(t.email) = current_setting('load.template')
ON CONFLICT DO NOTHING;

INSERT INTO user_role (user_id, role_key, granted_by)
SELECT id, 'account.customer', 'load-test' FROM user_account WHERE email LIKE 'load_____@' || :'domain'
ON CONFLICT DO NOTHING;

INSERT INTO customer_address (id, user_id, label, full_name, line1, line2, city, state, postal_code, country, latitude, longitude, verified, is_default, created_at, updated_at)
SELECT gen_random_uuid(), u.id, a.label, u.first_name || ' ' || u.last_name, a.line1, a.line2, a.city, a.state, a.postal_code, a.country, a.latitude, a.longitude, a.verified, true, now(), now()
FROM user_account u
CROSS JOIN (SELECT ca.* FROM customer_address ca JOIN user_account t ON t.id = ca.user_id WHERE lower(t.email) = current_setting('load.template') AND ca.is_default) a
WHERE u.email LIKE 'load_____@' || :'domain' AND NOT EXISTS (SELECT 1 FROM customer_address x WHERE x.user_id = u.id);

SELECT count(*) AS load_accounts FROM user_account WHERE email LIKE 'load_____@' || :'domain' AND enabled;
COMMIT;
