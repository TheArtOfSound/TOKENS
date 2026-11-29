-- Explicit authorization for subsequent public activity refreshes, independent
-- of device pairing and one-time publication. Never creates a public record.
CREATE TABLE IF NOT EXISTS ledger_sync_grants (
 user_id TEXT PRIMARY KEY,
 handle TEXT NOT NULL,
 key_id TEXT NOT NULL,
 scope_digest TEXT NOT NULL,
 granted_at INTEGER NOT NULL
);
