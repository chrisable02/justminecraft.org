CREATE TABLE reminder_preferences(
 account_id TEXT NOT NULL,
 target TEXT NOT NULL,
 created INTEGER NOT NULL,
 PRIMARY KEY(account_id,target)
);
CREATE INDEX reminder_target ON reminder_preferences(target,account_id);
CREATE TABLE reminder_settings(
 id INTEGER PRIMARY KEY CHECK(id=1),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),
 long_minutes INTEGER NOT NULL DEFAULT 1440 CHECK(long_minutes BETWEEN 60 AND 10080),
 short_minutes INTEGER NOT NULL DEFAULT 15 CHECK(short_minutes BETWEEN 5 AND 60),
 voting_minutes INTEGER NOT NULL DEFAULT 60 CHECK(voting_minutes BETWEEN 5 AND 1440),
 revision INTEGER NOT NULL DEFAULT 1
);
INSERT INTO reminder_settings(id) VALUES(1);
CREATE TABLE reminder_deliveries(
 account_id TEXT NOT NULL,
 kind TEXT NOT NULL,
 target TEXT NOT NULL,
 deadline INTEGER NOT NULL,
 slot TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN('claimed','sent','blocked','failed','retry','skipped')),
 next_attempt INTEGER NOT NULL DEFAULT 0,
 created INTEGER NOT NULL,
 PRIMARY KEY(account_id,kind,target,deadline,slot)
);
CREATE INDEX reminder_delivery_age ON reminder_deliveries(created);
CREATE TABLE reminder_runtime(
 id INTEGER PRIMARY KEY CHECK(id=1),
 blocked_until INTEGER NOT NULL DEFAULT 0,
 last_run INTEGER NOT NULL DEFAULT 0,
 last_status TEXT NOT NULL DEFAULT 'Not run'
);
INSERT INTO reminder_runtime(id) VALUES(1);
