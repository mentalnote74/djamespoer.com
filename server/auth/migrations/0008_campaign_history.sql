-- Every public code identifies one record. Only private queries traverse its ancestors.
CREATE TABLE campaign_history (
  code TEXT PRIMARY KEY NOT NULL,
  parent_code TEXT REFERENCES campaign_history(code) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK(kind IN ('source','network','referral','job','pdf')),
  label TEXT NOT NULL,
  referral_id TEXT UNIQUE REFERENCES referrals(id),
  network_id TEXT UNIQUE REFERENCES mynetwork(id),
  CHECK (parent_code IS NULL OR parent_code <> code)
);
CREATE INDEX campaign_children ON campaign_history(parent_code);
INSERT INTO campaign_history(code,kind,label) VALUES
  ('c-s7364e38c0661b7k', 'source', 'LinkedIn · reading-is-hard-apparently'),
  ('c-s7364e38c0661bq4', 'source', 'LinkedIn post · reading-is-hard-apparently'),
  ('c-s7364e38c0661b9v', 'source', 'X · reading-is-hard-apparently'),
  ('c-s7364e38c0661bm2', 'source', 'X post · reading-is-hard-apparently'),
  ('c-s7364e38c0661b3j', 'source', 'Facebook · reading-is-hard-apparently'),
  ('c-s7364e38c0661bw8', 'source', 'Facebook post · reading-is-hard-apparently'),
  ('c-s7364e38c0661b6p', 'source', 'Bluesky · reading-is-hard-apparently'),
  ('c-s7364e38c0661bh5', 'source', 'Bluesky post · reading-is-hard-apparently'),
  ('c-s7364e38c0661bc9', 'source', 'Share sheet · reading-is-hard-apparently'),
  ('c-s7364e38c0661bn7', 'source', 'Copied link · reading-is-hard-apparently'),
  ('c-s042c656675fd47k', 'source', 'LinkedIn · speedreader'),
  ('c-s042c656675fd4q4', 'source', 'LinkedIn post · speedreader'),
  ('c-s042c656675fd49v', 'source', 'X · speedreader'),
  ('c-s042c656675fd4m2', 'source', 'X post · speedreader'),
  ('c-s042c656675fd43j', 'source', 'Facebook · speedreader'),
  ('c-s042c656675fd4w8', 'source', 'Facebook post · speedreader'),
  ('c-s042c656675fd46p', 'source', 'Bluesky · speedreader'),
  ('c-s042c656675fd4h5', 'source', 'Bluesky post · speedreader'),
  ('c-s042c656675fd4c9', 'source', 'Share sheet · speedreader'),
  ('c-s042c656675fd4n7', 'source', 'Copied link · speedreader'),
  ('c-s3daf276e099b27k', 'source', 'LinkedIn · flex'),
  ('c-s3daf276e099b2q4', 'source', 'LinkedIn post · flex'),
  ('c-s3daf276e099b29v', 'source', 'X · flex'),
  ('c-s3daf276e099b2m2', 'source', 'X post · flex'),
  ('c-s3daf276e099b23j', 'source', 'Facebook · flex'),
  ('c-s3daf276e099b2w8', 'source', 'Facebook post · flex'),
  ('c-s3daf276e099b26p', 'source', 'Bluesky · flex'),
  ('c-s3daf276e099b2h5', 'source', 'Bluesky post · flex'),
  ('c-s3daf276e099b2c9', 'source', 'Share sheet · flex'),
  ('c-s3daf276e099b2n7', 'source', 'Copied link · flex'),
  ('c-sc2079e4a7d4887k', 'source', 'LinkedIn · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d488q4', 'source', 'LinkedIn post · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d4889v', 'source', 'X · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d488m2', 'source', 'X post · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d4883j', 'source', 'Facebook · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d488w8', 'source', 'Facebook post · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d4886p', 'source', 'Bluesky · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d488h5', 'source', 'Bluesky post · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d488c9', 'source', 'Share sheet · the-tyranny-of-good-enough'),
  ('c-sc2079e4a7d488n7', 'source', 'Copied link · the-tyranny-of-good-enough'),
  ('c-se3a736ceb5b7c7k', 'source', 'LinkedIn · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7cq4', 'source', 'LinkedIn post · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7c9v', 'source', 'X · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7cm2', 'source', 'X post · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7c3j', 'source', 'Facebook · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7cw8', 'source', 'Facebook post · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7c6p', 'source', 'Bluesky · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7ch5', 'source', 'Bluesky post · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7cc9', 'source', 'Share sheet · please-pass-the-bottleneck'),
  ('c-se3a736ceb5b7cn7', 'source', 'Copied link · please-pass-the-bottleneck'),
  ('c-s126b47138014b7k', 'source', 'LinkedIn · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014bq4', 'source', 'LinkedIn post · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014b9v', 'source', 'X · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014bm2', 'source', 'X post · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014b3j', 'source', 'Facebook · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014bw8', 'source', 'Facebook post · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014b6p', 'source', 'Bluesky · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014bh5', 'source', 'Bluesky post · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014bc9', 'source', 'Share sheet · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-s126b47138014bn7', 'source', 'Copied link · how-do-i-make-it-to-the-top-of-the-stack'),
  ('c-sb274ebf674b367k', 'source', 'LinkedIn · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b36q4', 'source', 'LinkedIn post · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b369v', 'source', 'X · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b36m2', 'source', 'X post · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b363j', 'source', 'Facebook · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b36w8', 'source', 'Facebook post · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b366p', 'source', 'Bluesky · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b36h5', 'source', 'Bluesky post · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b36c9', 'source', 'Share sheet · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-sb274ebf674b36n7', 'source', 'Copied link · honey-should-i-add-bot-herder-to-my-resume'),
  ('c-s752e829af15ea7k', 'source', 'LinkedIn · like-a-big-dumb-bass'),
  ('c-s752e829af15eaq4', 'source', 'LinkedIn post · like-a-big-dumb-bass'),
  ('c-s752e829af15ea9v', 'source', 'X · like-a-big-dumb-bass'),
  ('c-s752e829af15eam2', 'source', 'X post · like-a-big-dumb-bass'),
  ('c-s752e829af15ea3j', 'source', 'Facebook · like-a-big-dumb-bass'),
  ('c-s752e829af15eaw8', 'source', 'Facebook post · like-a-big-dumb-bass'),
  ('c-s752e829af15ea6p', 'source', 'Bluesky · like-a-big-dumb-bass'),
  ('c-s752e829af15eah5', 'source', 'Bluesky post · like-a-big-dumb-bass'),
  ('c-s752e829af15eac9', 'source', 'Share sheet · like-a-big-dumb-bass'),
  ('c-s752e829af15ean7', 'source', 'Copied link · like-a-big-dumb-bass'),
  ('c-s0848ac7e0dca27k', 'source', 'LinkedIn · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca2q4', 'source', 'LinkedIn post · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca29v', 'source', 'X · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca2m2', 'source', 'X post · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca23j', 'source', 'Facebook · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca2w8', 'source', 'Facebook post · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca26p', 'source', 'Bluesky · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca2h5', 'source', 'Bluesky post · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca2c9', 'source', 'Share sheet · the-difference-between-good-and-good-enough'),
  ('c-s0848ac7e0dca2n7', 'source', 'Copied link · the-difference-between-good-and-good-enough'),
  ('c-s2cefe89e1d4cf7k', 'source', 'LinkedIn · software-development-is-never-done'),
  ('c-s2cefe89e1d4cfq4', 'source', 'LinkedIn post · software-development-is-never-done'),
  ('c-s2cefe89e1d4cf9v', 'source', 'X · software-development-is-never-done'),
  ('c-s2cefe89e1d4cfm2', 'source', 'X post · software-development-is-never-done'),
  ('c-s2cefe89e1d4cf3j', 'source', 'Facebook · software-development-is-never-done'),
  ('c-s2cefe89e1d4cfw8', 'source', 'Facebook post · software-development-is-never-done'),
  ('c-s2cefe89e1d4cf6p', 'source', 'Bluesky · software-development-is-never-done'),
  ('c-s2cefe89e1d4cfh5', 'source', 'Bluesky post · software-development-is-never-done'),
  ('c-s2cefe89e1d4cfc9', 'source', 'Share sheet · software-development-is-never-done'),
  ('c-s2cefe89e1d4cfn7', 'source', 'Copied link · software-development-is-never-done'),
  ('c-k7m2', 'source', 'front-end-engineer'),
  ('c-r4v8', 'source', 'front-end-architect'),
  ('c-t6q3', 'source', 'design-engineer'),
  ('c-m9x2', 'source', 'design-systems'),
  ('c-p3h7', 'source', 'ux-engineer'),
  ('c-w8n4', 'source', 'accessibility-engineer'),
  ('c-r9fa415e8173ce98', 'source', 'front-end-engineer-v4'),
  ('c-re565230d1652ecc', 'source', 'front-end-architect-v4'),
  ('c-r2eabd579458f0b8', 'source', 'design-engineer-v4'),
  ('c-r5f497d886ea5a2e', 'source', 'design-systems-v4'),
  ('c-r5ab00ce14c02d6d', 'source', 'ux-engineer-v4'),
  ('c-r94d1e011016d0c2', 'source', 'accessibility-engineer-v4'),
  ('c-r2fae07c8ca89401', 'source', 'full-career-spectrum-v4'),
  ('c-7b6a77cd843c956a', 'source', 'PLAT-01'),
  ('c-049c79aa589684f0', 'source', 'PLAT-02'),
  ('c-fd71cc28ac21f55f', 'source', 'PLAT-03'),
  ('c-6e4317eee052b4cc', 'source', 'PLAT-04'),
  ('c-b4e5cfb9509b39a0', 'source', 'PLAT-05'),
  ('c-5e1409fc6edca862', 'source', 'PLAT-06');

INSERT INTO campaign_history(code,kind,label,network_id)
  SELECT code,'network','Refer myself',id FROM mynetwork;
INSERT INTO campaign_history(code,kind,label,referral_id)
  SELECT code,'referral','Refer James',id FROM referrals;
-- Retain known edges only. A presentation fallback is not proof of origin.
UPDATE campaign_history AS child SET parent_code = (
  SELECT p.code FROM referrals r JOIN campaign_history p ON p.code = r.parent_code
    WHERE r.id = child.referral_id
) WHERE child.kind = 'referral';

-- Insert-only edges make self-links and later reparenting impossible.
CREATE TRIGGER campaign_fixed_parent BEFORE UPDATE OF code,parent_code ON campaign_history
BEGIN
  SELECT RAISE(ABORT,'Campaign identity and parent are fixed');
END;
CREATE TRIGGER campaign_known_parent BEFORE INSERT ON campaign_history
WHEN NEW.parent_code IS NOT NULL AND NOT EXISTS (SELECT 1 FROM campaign_history WHERE code=NEW.parent_code)
BEGIN
  SELECT RAISE(ABORT,'Unknown campaign parent');
END;
CREATE TRIGGER campaign_new_referral AFTER INSERT ON referrals
BEGIN
  INSERT INTO campaign_history(code,parent_code,kind,label,referral_id)
    VALUES(NEW.code,NEW.parent_code,'referral','Refer James',NEW.id);
END;
CREATE TRIGGER campaign_new_network AFTER INSERT ON mynetwork
BEGIN
  INSERT INTO campaign_history(code,parent_code,kind,label,network_id)
    VALUES(NEW.code,json_extract(NEW.content,'$.parentCode'),'network','Refer myself',NEW.id);
END;
