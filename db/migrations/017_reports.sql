ALTER TABLE payments ADD COLUMN resolved_at INTEGER;
ALTER TABLE orders ADD COLUMN manager_snapshot TEXT REFERENCES users(id);
ALTER TABLE orders ADD COLUMN source_snapshot TEXT;
ALTER TABLE order_items ADD COLUMN category_snapshot TEXT;
ALTER TABLE order_items ADD COLUMN product_id_snapshot TEXT;
CREATE INDEX payments_period ON payments(status,resolved_at);
