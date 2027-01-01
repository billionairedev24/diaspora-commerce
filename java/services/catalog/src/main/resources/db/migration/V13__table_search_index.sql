-- The product table is sorted by what it shows.
create index product_created on product (created_at desc);
create index product_title_sort on product (lower(title));
