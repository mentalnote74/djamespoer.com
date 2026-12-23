-- SCRUM-417: "Refer James". A signed-in visitor writes their own referral note for a role or team.
-- Nothing is public until the owner approves it. Approval publishes one homepage record at the
-- referral's opaque code; revoking deletes that record. Deleting an account deletes its referrals.
CREATE TABLE referrals (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  source_code TEXT,
  role TEXT NOT NULL,
  company TEXT,
  note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
  created_at INTEGER NOT NULL,
  decided_at INTEGER
);
CREATE INDEX referrals_user ON referrals (user_id, created_at);
CREATE INDEX referrals_status ON referrals (status, created_at);
