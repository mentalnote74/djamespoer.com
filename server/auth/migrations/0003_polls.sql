CREATE TABLE IF NOT EXISTS poll_counts (
  day TEXT NOT NULL,
  poll TEXT NOT NULL,
  revision TEXT NOT NULL,
  page TEXT NOT NULL,
  placement TEXT NOT NULL,
  question TEXT NOT NULL,
  option TEXT NOT NULL,
  count INTEGER NOT NULL CHECK (count > 0),
  PRIMARY KEY (day, poll, revision, page, placement, question, option)
) WITHOUT ROWID;
