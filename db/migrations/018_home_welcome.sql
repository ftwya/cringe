CREATE TABLE sleep_intakes(id TEXT PRIMARY KEY,client_id TEXT NOT NULL REFERENCES clients(id),answers_json TEXT NOT NULL CHECK(json_valid(answers_json)),consent_text TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE INDEX sleep_intakes_client_time ON sleep_intakes(client_id,created_at);
INSERT OR IGNORE INTO promo_codes(code,kind,amount,starts_at,ends_at,max_uses,minimum_kopecks,active) VALUES('FIRST10','percent',10,0,4102444800000,1000000,0,1);
