-- Deleting a coupon hides it and keeps it: who deleted it, when, why, and the status restoring brings back.
alter table coupon add column deleted_at timestamptz;
alter table coupon add column deleted_by varchar(120);
alter table coupon add column delete_reason varchar(300);
alter table coupon add column deleted_from varchar(10);
alter table coupon drop constraint coupon_status_check;
alter table coupon add constraint coupon_status_check check (status in ('ACTIVE', 'PAUSED', 'EXPIRED', 'DELETED'));
