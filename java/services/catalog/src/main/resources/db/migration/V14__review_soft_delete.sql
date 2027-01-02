-- A review staff delete is hidden like one the customer deleted, but remembers who, why and what it was, so it can be
-- restored. deleted_from stays null for a customer's own deletion: that one is never restored by staff.
alter table product_review add column deleted_at timestamptz;
alter table product_review add column deleted_by varchar(120);
alter table product_review add column delete_reason varchar(300);
alter table product_review add column deleted_from varchar(20);
