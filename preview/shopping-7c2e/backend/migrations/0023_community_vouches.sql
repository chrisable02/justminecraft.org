CREATE TABLE IF NOT EXISTS community_vouches (
  month TEXT NOT NULL,
  voter_id TEXT NOT NULL,
  voter_name TEXT NOT NULL,
  nominee_id TEXT NOT NULL,
  nominee_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(month,voter_id),
  CHECK(voter_id<>nominee_id)
);
CREATE INDEX IF NOT EXISTS community_vouch_nominees ON community_vouches(month,nominee_id);
CREATE TABLE IF NOT EXISTS community_vouch_results (
  month TEXT PRIMARY KEY,
  first_id TEXT NOT NULL,
  second_id TEXT NOT NULL,
  first_name TEXT NOT NULL,
  second_name TEXT NOT NULL,
  reviewer_id TEXT NOT NULL,
  reviewer_name TEXT NOT NULL,
  created INTEGER NOT NULL,
  CHECK(first_id<>second_id)
);
