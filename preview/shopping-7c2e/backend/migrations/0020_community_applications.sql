CREATE TABLE IF NOT EXISTS community_applications (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('staff','guide','event-team')),
  applicant_id TEXT NOT NULL,
  applicant_name TEXT NOT NULL,
  message TEXT NOT NULL CHECK(length(message) BETWEEN 20 AND 2000),
  availability TEXT NOT NULL DEFAULT '' CHECK(length(availability)<=500),
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','in_review','closed')),
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  reviewer_id TEXT,
  reviewer_name TEXT,
  reply TEXT NOT NULL DEFAULT '' CHECK(length(reply)<=2000),
  revision INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS community_application_one_open ON community_applications(applicant_id,kind) WHERE status <> 'closed';
CREATE INDEX IF NOT EXISTS community_application_queue ON community_applications(kind,status,created DESC);
CREATE INDEX IF NOT EXISTS community_application_applicant ON community_applications(applicant_id,created DESC);
