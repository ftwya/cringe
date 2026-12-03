import path from 'node:path';
import {dataDir as configuredDataDir} from '../src/server/runtime.mjs';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const migrationDir = new URL('../db/migrations/', import.meta.url);

export function migrate(db) {
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY NOT NULL, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL
  )`);
  const applied = [];
  for (const name of readdirSync(migrationDir).filter(n => /^\d+_[a-z0-9_]+\.sql$/.test(n)).sort()) {
    const sql = readFileSync(new URL(name, migrationDir), 'utf8');
    const checksum = createHash('sha256').update(sql).digest('hex');
    db.exec('BEGIN IMMEDIATE');
    try {
      const previous = db.prepare('SELECT checksum FROM schema_migrations WHERE name = ?').get(name);
      if (previous && previous.checksum !== checksum) throw new Error(`Applied migration changed: ${name}`);
      if (!previous) {
        db.exec(sql);
        db.prepare('INSERT INTO schema_migrations VALUES (?, ?, ?)').run(name, checksum, Date.now());
        applied.push(name);
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  return applied;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const dataDir = configuredDataDir();
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir,'krinzh.sqlite'));
  try {
    const applied = migrate(db);
    console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
  } finally {
    db.close();
  }
}
