-- Foundation only. No business seed data or actual personal information.
CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL CHECK(length(trim(display_name)) > 0),
  phone TEXT UNIQUE,
  email TEXT COLLATE NOCASE UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','blocked','archived')),
  created_at INTEGER NOT NULL CHECK(typeof(created_at) = 'integer'),
  CHECK(phone IS NOT NULL OR email IS NOT NULL)
);

CREATE TABLE roles (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE user_roles (
  user_id TEXT NOT NULL REFERENCES users(id),
  role_id TEXT NOT NULL REFERENCES roles(id),
  PRIMARY KEY(user_id, role_id)
);

CREATE TABLE clients (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  source TEXT NOT NULL DEFAULT 'app',
  manager_id TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','active','archived')),
  created_at INTEGER NOT NULL CHECK(typeof(created_at) = 'integer')
);

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY NOT NULL,
  actor_id TEXT REFERENCES users(id),
  client_id TEXT REFERENCES clients(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  occurred_at INTEGER NOT NULL CHECK(typeof(occurred_at) = 'integer'),
  -- No diary content, passwords, tokens or payment credentials belong here.
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json))
);
CREATE INDEX audit_client_time ON audit_events(client_id, occurred_at);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_events
BEGIN SELECT RAISE(ABORT, 'Audit is append only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_events
BEGIN SELECT RAISE(ABORT, 'Audit is append only'); END;

CREATE TABLE products (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('physical','supplement','audio','course','individual','retreat')),
  title TEXT NOT NULL CHECK(length(trim(title)) > 0),
  description TEXT NOT NULL DEFAULT '',
  price_kopecks INTEGER NOT NULL CHECK(typeof(price_kopecks) = 'integer' AND price_kopecks >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json))
);

CREATE TABLE product_variants (
  id TEXT PRIMARY KEY NOT NULL,
  product_id TEXT NOT NULL REFERENCES products(id),
  sku TEXT NOT NULL UNIQUE,
  size TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  UNIQUE(product_id, size, color)
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY NOT NULL,
  client_id TEXT NOT NULL REFERENCES clients(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','awaiting_payment','paid','processing','fulfilled','cancelled')),
  currency TEXT NOT NULL DEFAULT 'RUB' CHECK(currency = 'RUB'),
  subtotal_kopecks INTEGER NOT NULL CHECK(typeof(subtotal_kopecks) = 'integer' AND subtotal_kopecks >= 0),
  discount_kopecks INTEGER NOT NULL DEFAULT 0 CHECK(typeof(discount_kopecks) = 'integer' AND discount_kopecks BETWEEN 0 AND subtotal_kopecks),
  delivery_kopecks INTEGER NOT NULL DEFAULT 0 CHECK(typeof(delivery_kopecks) = 'integer' AND delivery_kopecks >= 0),
  total_kopecks INTEGER NOT NULL CHECK(typeof(total_kopecks) = 'integer' AND total_kopecks = subtotal_kopecks - discount_kopecks + delivery_kopecks),
  created_at INTEGER NOT NULL CHECK(typeof(created_at) = 'integer'),
  UNIQUE(id, client_id)
);
CREATE INDEX orders_client_time ON orders(client_id, created_at);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  variant_id TEXT NOT NULL REFERENCES product_variants(id),
  title_snapshot TEXT NOT NULL,
  variant_snapshot TEXT NOT NULL DEFAULT '',
  unit_price_kopecks INTEGER NOT NULL CHECK(typeof(unit_price_kopecks) = 'integer' AND unit_price_kopecks >= 0),
  quantity INTEGER NOT NULL CHECK(typeof(quantity) = 'integer' AND quantity > 0),
  UNIQUE(id, order_id)
);
CREATE INDEX order_items_order ON order_items(order_id);

CREATE TABLE payments (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  mode TEXT NOT NULL DEFAULT 'demo' CHECK(mode IN ('demo','live')),
  method TEXT NOT NULL CHECK(method IN ('card','sbp')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','succeeded','failed','cancelled')),
  amount_kopecks INTEGER NOT NULL CHECK(typeof(amount_kopecks) = 'integer' AND amount_kopecks >= 0),
  provider_event_id TEXT UNIQUE,
  created_at INTEGER NOT NULL CHECK(typeof(created_at) = 'integer'),
  UNIQUE(id, order_id),
  CHECK(status <> 'succeeded' OR provider_event_id IS NOT NULL)
);
CREATE UNIQUE INDEX one_successful_payment_per_order ON payments(order_id) WHERE status = 'succeeded';
CREATE TRIGGER payment_amount_insert BEFORE INSERT ON payments
WHEN NEW.amount_kopecks <> (SELECT total_kopecks FROM orders WHERE id = NEW.order_id)
BEGIN SELECT RAISE(ABORT, 'Payment amount must match order'); END;
CREATE TRIGGER payment_amount_update BEFORE UPDATE OF amount_kopecks, order_id ON payments
WHEN NEW.amount_kopecks <> (SELECT total_kopecks FROM orders WHERE id = NEW.order_id)
BEGIN SELECT RAISE(ABORT, 'Payment amount must match order'); END;
CREATE TRIGGER payment_terminal_immutable BEFORE UPDATE ON payments
WHEN OLD.status <> 'pending'
BEGIN SELECT RAISE(ABORT, 'Terminal payment is immutable'); END;

CREATE TABLE entitlements (
  id TEXT PRIMARY KEY NOT NULL,
  client_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  order_item_id TEXT NOT NULL,
  payment_id TEXT NOT NULL,
  granted_at INTEGER NOT NULL CHECK(typeof(granted_at) = 'integer'),
  expires_at INTEGER CHECK(expires_at IS NULL OR (typeof(expires_at) = 'integer' AND expires_at > granted_at)),
  revoked_at INTEGER CHECK(revoked_at IS NULL OR (typeof(revoked_at) = 'integer' AND revoked_at >= granted_at)),
  FOREIGN KEY(order_id, client_id) REFERENCES orders(id, client_id),
  FOREIGN KEY(order_item_id, order_id) REFERENCES order_items(id, order_id),
  FOREIGN KEY(payment_id, order_id) REFERENCES payments(id, order_id),
  UNIQUE(client_id, order_item_id)
);
CREATE TRIGGER entitlement_paid_digital BEFORE INSERT ON entitlements
WHEN NOT EXISTS (
  SELECT 1 FROM payments pay
  JOIN orders o ON o.id = pay.order_id
  JOIN order_items item ON item.order_id = o.id
  JOIN product_variants v ON v.id = item.variant_id
  JOIN products p ON p.id = v.product_id
  WHERE pay.id = NEW.payment_id AND pay.status = 'succeeded'
    AND o.status IN ('paid','processing','fulfilled')
    AND item.id = NEW.order_item_id AND p.kind IN ('audio','course')
)
BEGIN SELECT RAISE(ABORT, 'Entitlement requires a paid digital order item'); END;
CREATE TRIGGER entitlement_binding_immutable BEFORE UPDATE OF client_id, order_id, order_item_id, payment_id, granted_at ON entitlements
BEGIN SELECT RAISE(ABORT, 'Entitlement binding is immutable'); END;

CREATE TABLE inventory_balances (
  variant_id TEXT PRIMARY KEY NOT NULL REFERENCES product_variants(id),
  on_hand INTEGER NOT NULL DEFAULT 0 CHECK(typeof(on_hand) = 'integer' AND on_hand >= 0),
  reserved INTEGER NOT NULL DEFAULT 0 CHECK(typeof(reserved) = 'integer' AND reserved BETWEEN 0 AND on_hand),
  version INTEGER NOT NULL DEFAULT 1 CHECK(typeof(version) = 'integer' AND version > 0)
);
CREATE TRIGGER inventory_physical_insert BEFORE INSERT ON inventory_balances
WHEN NOT EXISTS (
  SELECT 1 FROM product_variants v JOIN products p ON p.id = v.product_id
  WHERE v.id = NEW.variant_id AND p.kind IN ('physical','supplement')
)
BEGIN SELECT RAISE(ABORT, 'Only physical products have inventory'); END;
CREATE TRIGGER inventory_variant_immutable BEFORE UPDATE OF variant_id ON inventory_balances
BEGIN SELECT RAISE(ABORT, 'Inventory variant is immutable'); END;

CREATE TABLE appointments (
  id TEXT PRIMARY KEY NOT NULL,
  client_id TEXT NOT NULL REFERENCES clients(id),
  specialist_id TEXT NOT NULL REFERENCES users(id),
  starts_at INTEGER NOT NULL CHECK(typeof(starts_at) = 'integer'),
  ends_at INTEGER NOT NULL CHECK(typeof(ends_at) = 'integer' AND ends_at > starts_at),
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','confirmed','completed','no_show','cancelled')),
  format TEXT NOT NULL CHECK(format IN ('online','offline')),
  created_at INTEGER NOT NULL CHECK(typeof(created_at) = 'integer')
);
CREATE INDEX appointments_specialist_time ON appointments(specialist_id, starts_at, ends_at);
CREATE TRIGGER appointment_no_overlap_insert BEFORE INSERT ON appointments
WHEN NEW.status IN ('requested','confirmed') AND EXISTS (
  SELECT 1 FROM appointments a WHERE a.specialist_id = NEW.specialist_id
  AND a.status IN ('requested','confirmed') AND a.starts_at < NEW.ends_at AND a.ends_at > NEW.starts_at
)
BEGIN SELECT RAISE(ABORT, 'Specialist interval already booked'); END;
CREATE TRIGGER appointment_no_overlap_update BEFORE UPDATE ON appointments
WHEN NEW.status IN ('requested','confirmed') AND EXISTS (
  SELECT 1 FROM appointments a WHERE a.id <> NEW.id AND a.specialist_id = NEW.specialist_id
  AND a.status IN ('requested','confirmed') AND a.starts_at < NEW.ends_at AND a.ends_at > NEW.starts_at
)
BEGIN SELECT RAISE(ABORT, 'Specialist interval already booked'); END;

CREATE TABLE sleep_entries (
  id TEXT PRIMARY KEY NOT NULL,
  client_id TEXT NOT NULL REFERENCES clients(id),
  sleep_date TEXT NOT NULL CHECK(date(sleep_date, '+0 days') IS NOT NULL AND date(sleep_date, '+0 days') = sleep_date),
  bed_at INTEGER NOT NULL CHECK(typeof(bed_at) = 'integer'),
  asleep_at INTEGER NOT NULL CHECK(typeof(asleep_at) = 'integer' AND asleep_at >= bed_at),
  woke_at INTEGER NOT NULL CHECK(typeof(woke_at) = 'integer' AND woke_at > asleep_at AND woke_at - bed_at <= 86400000),
  awakenings INTEGER NOT NULL DEFAULT 0 CHECK(typeof(awakenings) = 'integer' AND awakenings >= 0),
  quality INTEGER NOT NULL CHECK(typeof(quality) = 'integer' AND quality BETWEEN 1 AND 5),
  wellbeing TEXT NOT NULL DEFAULT '',
  mood TEXT NOT NULL DEFAULT '',
  energy INTEGER CHECK(energy IS NULL OR (typeof(energy) = 'integer' AND energy BETWEEN 1 AND 5)),
  comment TEXT NOT NULL DEFAULT '',
  optional_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(optional_json)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(typeof(version) = 'integer' AND version > 0),
  UNIQUE(client_id, sleep_date),
  UNIQUE(id, client_id)
);
CREATE TRIGGER sleep_update_version BEFORE UPDATE ON sleep_entries
WHEN NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'Sleep entry update requires next version'); END;

CREATE TABLE sleep_shares (
  id TEXT PRIMARY KEY NOT NULL,
  client_id TEXT NOT NULL,
  sleep_entry_id TEXT NOT NULL,
  entry_version INTEGER NOT NULL CHECK(typeof(entry_version) = 'integer' AND entry_version > 0),
  specialist_id TEXT NOT NULL REFERENCES users(id),
  granted_at INTEGER NOT NULL CHECK(typeof(granted_at) = 'integer'),
  expires_at INTEGER NOT NULL CHECK(typeof(expires_at) = 'integer' AND expires_at > granted_at),
  revoked_at INTEGER CHECK(revoked_at IS NULL OR (typeof(revoked_at) = 'integer' AND revoked_at >= granted_at)),
  FOREIGN KEY(sleep_entry_id, client_id) REFERENCES sleep_entries(id, client_id)
);
CREATE INDEX sleep_share_lookup ON sleep_shares(specialist_id, sleep_entry_id);
CREATE TRIGGER sleep_share_current_version BEFORE INSERT ON sleep_shares
WHEN NEW.entry_version <> (SELECT version FROM sleep_entries WHERE id = NEW.sleep_entry_id)
BEGIN SELECT RAISE(ABORT, 'Share must refer to current diary version'); END;
CREATE TRIGGER sleep_share_binding_immutable BEFORE UPDATE OF client_id, sleep_entry_id, entry_version, specialist_id, granted_at, expires_at ON sleep_shares
BEGIN SELECT RAISE(ABORT, 'Create new consent to change its scope'); END;
