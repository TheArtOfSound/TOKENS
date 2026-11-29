-- Managed snapshot storage, separate from device authorization.
CREATE TABLE IF NOT EXISTS ledger_hosted_snapshots (
 user_id TEXT PRIMARY KEY,
 handle TEXT NOT NULL UNIQUE,
 key_id TEXT NOT NULL,
 snapshot_json TEXT NOT NULL,
 digest TEXT NOT NULL,
 generated_at INTEGER NOT NULL,
 published_at INTEGER NOT NULL,
 consent_version TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_hosted_snapshots_published ON ledger_hosted_snapshots(published_at DESC);
