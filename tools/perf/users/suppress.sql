-- No order or marketing mail to load-test addresses (database `go`, schema `notifications`). Run BEFORE any order.
\set ON_ERROR_STOP on
INSERT INTO notifications.suppression (address, reason)
SELECT 'load' || lpad(g::text, 5, '0') || '@' || :'domain', 'load-test account'
FROM generate_series(1, :count) AS g
ON CONFLICT DO NOTHING;
