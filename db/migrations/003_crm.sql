ALTER TABLE users ADD COLUMN profile_version INTEGER NOT NULL DEFAULT 1 CHECK(profile_version > 0);
ALTER TABLE users ADD COLUMN search_name TEXT NOT NULL DEFAULT '';
ALTER TABLE clients ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE clients ADD COLUMN source_detail TEXT NOT NULL DEFAULT '';
ALTER TABLE clients ADD COLUMN department_id TEXT REFERENCES departments(id);
ALTER TABLE clients ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0);
ALTER TABLE clients ADD COLUMN updated_at INTEGER;
CREATE INDEX clients_manager ON clients(manager_id);
CREATE INDEX clients_department_status ON clients(department_id,status);
CREATE TABLE client_notes (
  id TEXT PRIMARY KEY NOT NULL,
  client_id TEXT NOT NULL REFERENCES clients(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 4000),
  created_at INTEGER NOT NULL
);
CREATE INDEX client_notes_client_time ON client_notes(client_id,created_at);
CREATE TABLE client_assignments (
  client_id TEXT NOT NULL REFERENCES clients(id),
  staff_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK(kind IN ('specialist','support')),
  assigned_by TEXT NOT NULL REFERENCES users(id),
  granted_at INTEGER NOT NULL,
  revoked_at INTEGER,
  PRIMARY KEY(client_id,staff_id,kind)
);
CREATE INDEX client_assignments_staff ON client_assignments(staff_id,kind,revoked_at);
