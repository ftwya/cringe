ALTER TABLE sleep_entries ADD COLUMN deleted_at INTEGER;
ALTER TABLE sleep_shares ADD COLUMN fields_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(fields_json));
CREATE TRIGGER sleep_share_fields_immutable BEFORE UPDATE OF fields_json ON sleep_shares
BEGIN SELECT RAISE(ABORT,'Create new consent to change selected fields'); END;
CREATE INDEX sleep_entries_period ON sleep_entries(client_id,sleep_date);
