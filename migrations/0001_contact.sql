CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS contact_rate_limits (
  visitor TEXT NOT NULL,
  window_id INTEGER NOT NULL,
  attempts INTEGER NOT NULL,
  PRIMARY KEY (visitor, window_id)
);
CREATE INDEX IF NOT EXISTS contact_rate_window ON contact_rate_limits (window_id);
