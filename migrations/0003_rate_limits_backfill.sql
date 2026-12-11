-- 0003_rate_limits_backfill.sql
-- shipsite_rate_limits was added to migration 0001 after 0001 had already been
-- recorded as applied on existing databases (d1 migrations tracks by filename,
-- so the edited migration never re-ran), leaving databases whose events table
-- exists but whose rate-limits table does not. Every POST to /api/_site/events
-- and /api/contact then fails with "no such table: shipsite_rate_limits".
-- This migration recreates any missing table idempotently.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS shipsite_contact_messages_created_at
  ON shipsite_contact_messages(created_at);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  name TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  path TEXT NOT NULL DEFAULT '',
  ua TEXT NOT NULL DEFAULT '',
  sid TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS shipsite_events_name_ts
  ON shipsite_events(name, ts);

CREATE TABLE IF NOT EXISTS shipsite_rate_limits (
  rate_key TEXT PRIMARY KEY,
  window_started_at INTEGER NOT NULL,
  request_count INTEGER NOT NULL
);
