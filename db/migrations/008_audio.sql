CREATE TABLE audio_assets(product_id TEXT NOT NULL REFERENCES products(id),slot TEXT NOT NULL CHECK(slot IN ('full','preview')),mime TEXT NOT NULL,data BLOB NOT NULL,PRIMARY KEY(product_id,slot));
CREATE TABLE audio_progress(user_id TEXT NOT NULL REFERENCES users(id),product_id TEXT NOT NULL REFERENCES products(id),position_seconds REAL NOT NULL DEFAULT 0,duration_seconds REAL NOT NULL DEFAULT 0,completed INTEGER NOT NULL DEFAULT 0,last_played_at INTEGER NOT NULL,PRIMARY KEY(user_id,product_id));
CREATE INDEX audio_recent ON audio_progress(user_id,last_played_at DESC);
