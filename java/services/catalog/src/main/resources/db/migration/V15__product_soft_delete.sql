-- A deleted product is hidden from every list and cannot be changed until it is restored. Nothing is removed.
alter table product add column deleted_at timestamptz;
alter table product add column deleted_by varchar(120);
alter table product add column delete_reason varchar(300);
-- true when deleting had to take a selling listing down first, so restoring puts it back on sale.
alter table product add column deleted_took_down boolean not null default false;
