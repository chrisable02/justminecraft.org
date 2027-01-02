-- Preserve existing applications and replies; add subjects only to Event Team messages.
ALTER TABLE community_applications ADD COLUMN subject TEXT NOT NULL DEFAULT 'application' CHECK(subject IN ('application','event_idea','event_question','competition','concern','other') AND (kind='event-team' OR subject='application'));
DROP INDEX IF EXISTS community_application_one_open;
CREATE UNIQUE INDEX community_application_one_open ON community_applications(applicant_id,kind,subject) WHERE status <> 'closed';
