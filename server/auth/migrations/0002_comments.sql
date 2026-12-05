-- SCRUM-253: blog comments from signed-in readers. Nothing appears publicly until the owner
-- approves it. Display names are read from users, so a renamed reader updates everywhere.
-- Deleting an account deletes its comments (the account deletion batch and ON DELETE CASCADE).
CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  article_slug TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  created_at INTEGER NOT NULL,
  approved_at INTEGER
);
CREATE INDEX comments_article ON comments (article_slug, status, created_at);
CREATE INDEX comments_user ON comments (user_id, created_at);
CREATE INDEX comments_pending ON comments (status, article_slug);
