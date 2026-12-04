-- Apply separately to the private Preview and Production D1 databases.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS bug_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_key TEXT NOT NULL UNIQUE,
  payload_hash TEXT NOT NULL,
  creation_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','ready','failed')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  description TEXT NOT NULL,
  reproduction TEXT NOT NULL,
  contact_email TEXT,
  game_version TEXT NOT NULL,
  seed TEXT,
  notification_state TEXT NOT NULL DEFAULT 'pending' CHECK (notification_state IN ('pending','sending','sent','failed','unknown','simulated')),
  notification_attempt TEXT,
  notification_started INTEGER,
  notification_provider_id TEXT,
  notification_error TEXT
);
CREATE TABLE IF NOT EXISTS bug_report_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS bug_reports_notification ON bug_reports(status,notification_state);
