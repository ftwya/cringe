ALTER TABLE payments ADD COLUMN confirmation_hash TEXT;
ALTER TABLE payments ADD COLUMN confirmation_expires_at INTEGER;
CREATE UNIQUE INDEX one_pending_payment_per_order ON payments(order_id) WHERE status='pending';
ALTER TABLE order_items ADD COLUMN kind_snapshot TEXT;
UPDATE order_items SET kind_snapshot=(SELECT p.kind FROM products p JOIN product_variants v ON v.product_id=p.id WHERE v.id=order_items.variant_id);
DROP TRIGGER entitlement_paid_digital;
CREATE TRIGGER entitlement_paid_digital BEFORE INSERT ON entitlements
WHEN NOT EXISTS (
 SELECT 1 FROM payments pay JOIN orders o ON o.id=pay.order_id JOIN order_items item ON item.order_id=o.id
 WHERE pay.id=NEW.payment_id AND pay.status='succeeded' AND o.payment_status='succeeded'
 AND o.status IN ('paid','processing','fulfilled') AND item.id=NEW.order_item_id AND item.kind_snapshot IN ('audio','course')
)
BEGIN SELECT RAISE(ABORT,'Entitlement requires a paid digital order item'); END;
CREATE TABLE refunds(id TEXT PRIMARY KEY,payment_id TEXT NOT NULL UNIQUE REFERENCES payments(id),amount_kopecks INTEGER NOT NULL CHECK(amount_kopecks>=0),mode TEXT NOT NULL DEFAULT 'demo' CHECK(mode='demo'),created_at INTEGER NOT NULL,actor_id TEXT NOT NULL REFERENCES users(id));
CREATE TABLE notifications(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),order_id TEXT NOT NULL REFERENCES orders(id),kind TEXT NOT NULL CHECK(kind IN ('payment_succeeded','payment_refunded')),message TEXT NOT NULL,created_at INTEGER NOT NULL,UNIQUE(order_id,kind));
