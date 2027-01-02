CREATE TABLE management_history(
 id TEXT PRIMARY KEY,
 actor_id TEXT NOT NULL,
 actor_name TEXT NOT NULL,
 action TEXT NOT NULL,
 target_id TEXT NOT NULL,
 target_name TEXT NOT NULL,
 private_draft INTEGER NOT NULL DEFAULT 0 CHECK(private_draft IN(0,1)),
 changes TEXT NOT NULL,
 created INTEGER NOT NULL
);
CREATE INDEX management_history_recent ON management_history(created DESC,id DESC);
CREATE INDEX management_history_target ON management_history(target_id,created DESC,id DESC);
