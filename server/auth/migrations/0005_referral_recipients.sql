-- SCRUM-417: referrals go straight to the person being referred, with no owner approval.
-- Each referral keeps who it was sent to and the hash of the session that sent it, so any
-- abuse traces back to one signed-in account and one session.
ALTER TABLE referrals ADD COLUMN recipient_name TEXT;
ALTER TABLE referrals ADD COLUMN recipient_email TEXT;
ALTER TABLE referrals ADD COLUMN session_hash TEXT;
ALTER TABLE referrals ADD COLUMN emailed_at INTEGER;
