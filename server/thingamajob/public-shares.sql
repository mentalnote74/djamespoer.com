-- SCRUM-279: a link is an expiring bearer capability. Persist only its hash.
CREATE TABLE IF NOT EXISTS thingamajob_public_shares (
  token_hash TEXT PRIMARY KEY NOT NULL,
  attempt_id TEXT NOT NULL REFERENCES thingamajob_public_attempts(attempt_id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS thingamajob_public_shares_attempt
  ON thingamajob_public_shares(attempt_id);
