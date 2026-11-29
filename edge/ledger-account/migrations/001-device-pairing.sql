-- Additive only. Apply to a staging copy of ledger-account D1 first.
CREATE TABLE IF NOT EXISTS ledger_device_pairings (
  id TEXT PRIMARY KEY,
  nonce TEXT NOT NULL UNIQUE,
  key_id TEXT NOT NULL,
  public_key TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  approved_user_id TEXT,
  approved_at INTEGER
);
CREATE INDEX IF NOT EXISTS ledger_device_pairings_expiry ON ledger_device_pairings(expires_at);
CREATE TABLE IF NOT EXISTS ledger_paired_devices (
  key_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  public_key TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_paired_devices_owner ON ledger_paired_devices(user_id);
-- No publication state or snapshot upload is implied by these records.
