-- SCRUM-429. Owner-only contacts and delivery state never go into the public card.
CREATE TABLE mynetwork (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  code TEXT NOT NULL UNIQUE,
  content TEXT NOT NULL CHECK (json_valid(content)),
  status TEXT NOT NULL CHECK (status IN (
    'draft', 'publishing', 'published', 'sending', 'sent', 'failed', 'revoking', 'revoked'
  )),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  outcome TEXT NOT NULL DEFAULT 'Unrecorded',
  emailed_at INTEGER
);
CREATE INDEX mynetwork_tracker ON mynetwork(owner_id, updated_at DESC);

-- Guest referrals keep their existing safe fallback. This separate, private key
-- follows a chain of referrals back to its initial owner contact.
ALTER TABLE referrals ADD COLUMN network_id TEXT REFERENCES mynetwork(id);
ALTER TABLE referrals ADD COLUMN parent_code TEXT;
CREATE INDEX referrals_network ON referrals(network_id);
