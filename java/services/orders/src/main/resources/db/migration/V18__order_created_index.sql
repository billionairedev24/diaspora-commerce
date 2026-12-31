-- The staff order list and the dashboard read by creation time.
create index customer_order_created on customer_order (created_at desc, id);
