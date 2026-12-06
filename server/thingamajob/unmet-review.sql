-- SCRUM-282: James's private labels on unmet qualification rows from public evaluations.
-- Owner-scoped, and deleted with their attempt by expirePublicEvaluations() (90-day retention).
-- A label only queues follow-up work; nothing here ever writes to the Library of Truth.
CREATE TABLE IF NOT EXISTS thingamajob_unmet_labels (
  attempt_id TEXT NOT NULL REFERENCES thingamajob_public_attempts(attempt_id) ON DELETE CASCADE,
  requirement_id TEXT NOT NULL CHECK(length(requirement_id) BETWEEN 1 AND 100),
  workspace_id TEXT NOT NULL,
  label TEXT NOT NULL CHECK(label IN ('missing_fact','bad_inference')),
  actor_id TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(attempt_id, requirement_id, workspace_id)
);
