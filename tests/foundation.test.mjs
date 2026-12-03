import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../scripts/migrate.mjs';
import { assertTransition } from '../src/domain/states.mjs';

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  migrate(db);
  db.exec(`
    INSERT INTO users(id,display_name,email,created_at) VALUES
      ('u1','Тестовый клиент 1','one@example.invalid',1),
      ('u2','Тестовый клиент 2','two@example.invalid',1),
      ('s1','Тестовый специалист','specialist@example.invalid',1);
    INSERT INTO clients(id,user_id,created_at) VALUES ('c1','u1',1),('c2','u2',1);
    INSERT INTO products(id,kind,title,price_kopecks) VALUES
      ('p1','audio','Тестовое аудио',10000),('p2','physical','Тестовая подушка',20000);
    INSERT INTO product_variants(id,product_id,sku) VALUES ('v1','p1','DEMO-A'),('v2','p2','DEMO-P');
    INSERT INTO orders(id,client_id,status,subtotal_kopecks,total_kopecks,created_at)
      VALUES ('o1','c1','awaiting_payment',10000,10000,1);
    INSERT INTO order_items(id,order_id,variant_id,title_snapshot,unit_price_kopecks,quantity,kind_snapshot)
      VALUES ('i1','o1','v1','Тестовое аудио',10000,1,'audio');
    INSERT INTO payments(id,order_id,method,amount_kopecks,created_at)
      VALUES ('pay1','o1','card',10000,1);
  `);
  return db;
}

function succeed(db) {
  db.exec(`UPDATE payments SET status='succeeded',provider_event_id='demo-event-1' WHERE id='pay1';
    UPDATE orders SET status='paid',payment_status='succeeded' WHERE id='o1';`);
}

function grant(db, { id = 'e1', client = 'c1', item = 'i1' } = {}) {
  return db.prepare(`INSERT INTO entitlements(id,client_id,order_id,order_item_id,payment_id,granted_at)
    VALUES (?,?,'o1',?,'pay1',2)`).run(id, client, item);
}

function book(db, id, start, end, status = 'requested') {
  return db.prepare(`INSERT INTO appointments(id,client_id,specialist_id,starts_at,ends_at,status,format,created_at)
    VALUES (?,'c1','s1',?,?,?,'online',1)`).run(id, start, end, status);
}

function diary(db) {
  db.exec(`INSERT INTO sleep_entries(id,client_id,sleep_date,bed_at,asleep_at,woke_at,quality)
    VALUES ('night1','c1','2026-12-02',1000,2000,28802000,4)`);
}

test('migration is repeatable and records its checksum', t => {
  const db = fixture(t);
  const before=db.prepare('SELECT count(*) AS n FROM schema_migrations').get().n;
  assert.deepEqual(migrate(db), []);
  assert.equal(db.prepare('SELECT count(*) AS n FROM schema_migrations').get().n, before);
  db.exec(`UPDATE schema_migrations SET checksum='changed'`);
  assert.throws(() => migrate(db), /Applied migration changed/);
});

test('foreign keys reject orphan client and duplicate user profile', t => {
  const db = fixture(t);
  assert.throws(() => db.exec(`INSERT INTO clients(id,user_id,created_at) VALUES('orphan','absent',1)`), /FOREIGN KEY/);
  assert.throws(() => db.exec(`INSERT INTO clients(id,user_id,created_at) VALUES('duplicate','u1',1)`), /UNIQUE/);
});

test('email uniqueness is case insensitive', t => {
  const db = fixture(t);
  assert.throws(() => db.exec(`INSERT INTO users(id,display_name,phone,email,status,created_at) VALUES('u3','Демо',NULL,'ONE@example.invalid','active',1)`), /UNIQUE/);
});

test('money rejects fractional kopecks, negatives and invalid totals', t => {
  const db = fixture(t);
  assert.throws(() => db.exec(`UPDATE products SET price_kopecks=1.5 WHERE id='p1'`), /CHECK/);
  assert.throws(() => db.exec(`UPDATE products SET price_kopecks=-1 WHERE id='p1'`), /CHECK/);
  assert.throws(() => db.exec(`UPDATE orders SET discount_kopecks=10001 WHERE id='o1'`), /CHECK/);
  assert.throws(() => db.exec(`UPDATE orders SET total_kopecks=9999 WHERE id='o1'`), /CHECK/);
});

test('catalog edits preserve order price and title snapshots', t => {
  const db = fixture(t);
  db.exec(`UPDATE products SET title='Другое название',price_kopecks=20000 WHERE id='p1'`);
  const row = db.prepare(`SELECT title_snapshot,unit_price_kopecks FROM order_items WHERE id='i1'`).get();
  assert.equal(row.title_snapshot, 'Тестовое аудио');
  assert.equal(row.unit_price_kopecks, 10000);
});

test('payment must match server order amount and have an event on success', t => {
  const db = fixture(t);
  assert.throws(() => db.exec(`UPDATE payments SET amount_kopecks=1 WHERE id='pay1'`), /must match order/);
  assert.throws(() => db.exec(`UPDATE payments SET status='succeeded' WHERE id='pay1'`), /CHECK/);
});

test('only one successful payment per order, provider event is unique', t => {
  const db = fixture(t);
  succeed(db);
  assert.throws(() => db.exec(`INSERT INTO payments(id,order_id,mode,method,status,amount_kopecks,provider_event_id,created_at) VALUES('pay2','o1','demo','sbp','succeeded',10000,'demo-event-2',2)`), /UNIQUE/);
  assert.throws(() => db.exec(`INSERT INTO payments(id,order_id,mode,method,status,amount_kopecks,provider_event_id,created_at) VALUES('pay3','o1','demo','sbp','failed',10000,'demo-event-1',2)`), /UNIQUE/);
});

test('failed payment permits a new attempt but the old attempt is immutable', t => {
  const db = fixture(t);
  db.exec(`UPDATE payments SET status='failed' WHERE id='pay1'`);
  assert.throws(() => db.exec(`UPDATE payments SET status='succeeded',provider_event_id='x' WHERE id='pay1'`), /immutable/);
  db.exec(`INSERT INTO payments(id,order_id,mode,method,status,amount_kopecks,provider_event_id,created_at) VALUES('pay2','o1','demo','sbp','pending',10000,NULL,2)`);
  assert.equal(db.prepare('SELECT count(*) AS n FROM payments').get().n, 2);
});

test('unpaid digital item cannot grant entitlement', t => {
  const db = fixture(t);
  assert.throws(() => grant(db), /requires a paid digital/);
});

test('paid digital entitlement is unique, bound to owner and revocable', t => {
  const db = fixture(t);
  succeed(db);
  grant(db);
  assert.throws(() => grant(db, { id: 'e2' }), /UNIQUE/);
  assert.throws(() => grant(db, { id: 'e3', client: 'c2' }), /FOREIGN KEY/);
  assert.throws(() => db.exec(`UPDATE entitlements SET client_id='c2' WHERE id='e1'`), /immutable/);
  db.exec(`UPDATE entitlements SET revoked_at=3 WHERE id='e1'`);
  assert.equal(db.prepare(`SELECT revoked_at FROM entitlements WHERE id='e1'`).get().revoked_at, 3);
});

test('physical item never grants digital access', t => {
  const db = fixture(t);
  db.exec(`UPDATE order_items SET variant_id='v2',kind_snapshot='physical' WHERE id='i1'`);
  succeed(db);
  assert.throws(() => grant(db), /requires a paid digital/);
});

test('stock cannot be negative, fractional or overreserved; audio has no stock', t => {
  const db = fixture(t);
  db.exec(`INSERT INTO inventory_balances(variant_id,on_hand,reserved) VALUES('v2',3,2)`);
  assert.throws(() => db.exec(`UPDATE inventory_balances SET reserved=4`), /CHECK/);
  assert.throws(() => db.exec(`UPDATE inventory_balances SET on_hand=-1`), /CHECK/);
  assert.throws(() => db.exec(`UPDATE inventory_balances SET on_hand=3.5`), /CHECK/);
  assert.throws(() => db.exec(`INSERT INTO inventory_balances(variant_id) VALUES('v1')`), /Only physical/);
});

test('overlapping appointments rejected, adjacent intervals permitted', t => {
  const db = fixture(t);
  book(db, 'a1', 100, 200);
  assert.throws(() => book(db, 'a2', 150, 250), /already booked/);
  assert.throws(() => book(db, 'a3', 50, 250), /already booked/);
  assert.throws(() => book(db, 'a4', 100, 200), /already booked/);
  book(db, 'a5', 200, 300);
  assert.equal(db.prepare('SELECT count(*) AS n FROM appointments').get().n, 2);
});

test('cancelled appointment frees interval; reactivation and moves recheck overlap', t => {
  const db = fixture(t);
  book(db, 'a1', 100, 200);
  db.exec(`UPDATE appointments SET status='cancelled' WHERE id='a1'`);
  book(db, 'a2', 100, 200, 'confirmed');
  assert.throws(() => db.exec(`UPDATE appointments SET status='confirmed' WHERE id='a1'`), /already booked/);
  book(db, 'a3', 200, 300);
  assert.throws(() => db.exec(`UPDATE appointments SET starts_at=150 WHERE id='a3'`), /already booked/);
});

test('sleep accepts an overnight interval and rejects invalid range or quality', t => {
  const db = fixture(t);
  diary(db);
  const row = db.prepare('SELECT woke_at-asleep_at AS duration FROM sleep_entries').get();
  assert.equal(row.duration, 8 * 60 * 60 * 1000);
  assert.throws(() => db.exec(`UPDATE sleep_entries SET quality=6,version=2`), /CHECK/);
  assert.throws(() => db.exec(`UPDATE sleep_entries SET woke_at=1000,version=2`), /CHECK/);
  assert.throws(() => db.exec(`UPDATE sleep_entries SET sleep_date='2026-02-31',version=2`), /CHECK/);
  assert.throws(() => db.exec(`UPDATE sleep_entries SET sleep_date='invalid',version=2`), /CHECK/);
});

test('diary shares require its owner, current version, and finite validity', t => {
  const db = fixture(t);
  diary(db);
  const share = db.prepare(`INSERT INTO sleep_shares(id,client_id,sleep_entry_id,entry_version,specialist_id,granted_at,expires_at,revoked_at) VALUES(? ,?,'night1',?,'s1',100,?,NULL)`);
  assert.throws(() => share.run('bad-owner', 'c2', 1, 200), /FOREIGN KEY/);
  assert.throws(() => share.run('bad-version', 'c1', 2, 200), /current diary version/);
  assert.throws(() => share.run('bad-expiry', 'c1', 1, 50), /CHECK/);
  share.run('share1', 'c1', 1, 200);
  assert.throws(() => db.exec(`UPDATE sleep_shares SET expires_at=300`), /new consent/);
  db.exec(`UPDATE sleep_shares SET revoked_at=150 WHERE id='share1'`);
});

test('editing diary advances version and makes earlier consent stale', t => {
  const db = fixture(t);
  diary(db);
  db.exec(`INSERT INTO sleep_shares(id,client_id,sleep_entry_id,entry_version,specialist_id,granted_at,expires_at,revoked_at) VALUES('share1','c1','night1',1,'s1',100,200,NULL)`);
  assert.throws(() => db.exec(`UPDATE sleep_entries SET comment='Изменено'`), /next version/);
  db.exec(`UPDATE sleep_entries SET comment='Изменено',version=2`);
  const current = db.prepare(`SELECT count(*) AS n FROM sleep_shares s
    JOIN sleep_entries e ON e.id=s.sleep_entry_id AND e.client_id=s.client_id AND e.version=s.entry_version
    WHERE s.specialist_id='s1' AND s.revoked_at IS NULL AND s.granted_at<=150 AND s.expires_at>150`).get();
  assert.equal(current.n, 0);
  // Full access additionally requires assignment and authorization in the future API.
});

test('audit is append only', t => {
  const db = fixture(t);
  db.exec(`INSERT INTO audit_events(id,action,entity_type,entity_id,occurred_at) VALUES('log1','created','client','c1',1)`);
  assert.throws(() => db.exec(`UPDATE audit_events SET action='other'`), /append only/);
  assert.throws(() => db.exec(`DELETE FROM audit_events`), /append only/);
});

test('transaction rolls back both order change and failed access grant', t => {
  const db = fixture(t);
  db.exec('BEGIN');
  try {
    db.exec(`UPDATE orders SET status='paid',payment_status='succeeded' WHERE id='o1'`);
    grant(db);
    assert.fail('unpaid access should fail');
  } catch (error) {
    db.exec('ROLLBACK');
    assert.match(error.message, /requires a paid digital/);
  }
  assert.equal(db.prepare(`SELECT status FROM orders WHERE id='o1'`).get().status, 'awaiting_payment');
  assert.equal(db.prepare('SELECT count(*) AS n FROM entitlements').get().n, 0);
});

test('domain transitions reject resurrection and fake refund order status', () => {
  assert.equal(assertTransition('order', 'awaiting_payment', 'paid'), 'paid');
  assert.equal(assertTransition('refund', 'reviewing', 'approved'), 'approved');
  assert.equal(assertTransition('ticket', 'closed', 'in_progress'), 'in_progress');
  assert.throws(() => assertTransition('payment', 'failed', 'succeeded'), /Invalid/);
  assert.throws(() => assertTransition('order', 'paid', 'refunded'), /Invalid/);
  assert.throws(() => assertTransition('appointment', 'completed', 'requested'), /Invalid/);
  assert.throws(() => assertTransition('unknown', 'new', 'done'), /Invalid/);
});
