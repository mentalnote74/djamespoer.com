-- SCRUM-417: anyone can refer James, signed in or not. The referrer types their own name and
-- email, so user_id becomes optional. Each row keeps a hash of the sender's connection (and the
-- session hash when they happen to be signed in), so misuse can be traced.
PRAGMA defer_foreign_keys = true;
CREATE TABLE referrals_next (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  referrer_name TEXT NOT NULL,
  referrer_email TEXT NOT NULL,
  ip_hash TEXT,
  session_hash TEXT,
  source_code TEXT,
  recipient_name TEXT,
  recipient_email TEXT,
  role TEXT NOT NULL,
  company TEXT,
  note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved'
    CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
  created_at INTEGER NOT NULL,
  decided_at INTEGER,
  emailed_at INTEGER
);
INSERT INTO referrals_next (id, code, user_id, referrer_name, referrer_email, ip_hash, session_hash,
  source_code, recipient_name, recipient_email, role, company, note, status, created_at, decided_at, emailed_at)
SELECT r.id, r.code, r.user_id, COALESCE(u.display_name, ''), COALESCE(u.email, ''), NULL, r.session_hash,
  r.source_code, r.recipient_name, r.recipient_email, r.role, r.company, r.note, r.status, r.created_at,
  r.decided_at, r.emailed_at
FROM referrals r LEFT JOIN users u ON u.id = r.user_id;
DROP TABLE referrals;
ALTER TABLE referrals_next RENAME TO referrals;
CREATE INDEX referrals_ip ON referrals (ip_hash, created_at);
CREATE INDEX referrals_status ON referrals (status, created_at);
