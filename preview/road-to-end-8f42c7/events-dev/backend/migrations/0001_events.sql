PRAGMA foreign_keys=ON;
CREATE TABLE events (
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL,
 host TEXT NOT NULL,
 name TEXT NOT NULL,
 desc TEXT NOT NULL,
 cat TEXT NOT NULL CHECK(json_valid(cat)),
 start INTEGER NOT NULL,
 duration INTEGER NOT NULL CHECK(duration>0),
 server TEXT NOT NULL CHECK(server IN ('Survival','Creative')),
 dim TEXT NOT NULL CHECK(dim IN ('Any','Overworld','Nether','End')),
 coords TEXT NOT NULL DEFAULT '',
 cap INTEGER NOT NULL DEFAULT 0 CHECK(cap>=0),
 co TEXT NOT NULL DEFAULT '',
 rules TEXT NOT NULL DEFAULT '',
 prize TEXT NOT NULL DEFAULT '',
 photo TEXT,
 featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN(0,1)),
 cancel INTEGER NOT NULL DEFAULT 0 CHECK(cancel IN(0,1)),
 removed INTEGER NOT NULL DEFAULT 0 CHECK(removed IN(0,1)),
 recap TEXT NOT NULL DEFAULT '',
 legacy_standings TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(legacy_standings)),
 revision INTEGER NOT NULL DEFAULT 1,
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL
);
CREATE INDEX events_upcoming ON events(removed,cancel,start);
CREATE INDEX events_owner ON events(owner,removed,cancel,start);
CREATE INDEX events_owner_created ON events(owner,created);
CREATE TABLE competitions(
 id TEXT PRIMARY KEY,
 event_id TEXT REFERENCES events(id),
 title TEXT NOT NULL,
 base INTEGER NOT NULL,
 end INTEGER NOT NULL CHECK(end>base),
 phase TEXT NOT NULL CHECK(phase IN('Auto','scheduled','open','closed','results')),
 archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN(0,1)),
 revision INTEGER NOT NULL DEFAULT 1,
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL,
 UNIQUE(event_id)
);
CREATE UNIQUE INDEX one_official_active ON competitions((event_id IS NULL)) WHERE event_id IS NULL AND archived=0;
CREATE TABLE entries(
 id TEXT PRIMARY KEY,
 competition_id TEXT NOT NULL REFERENCES competitions(id),
 owner TEXT NOT NULL,
 name TEXT NOT NULL,
 host TEXT NOT NULL,
 desc TEXT NOT NULL,
 photos TEXT NOT NULL CHECK(json_valid(photos)),
 withdrawn INTEGER NOT NULL DEFAULT 0 CHECK(withdrawn IN(0,1)),
 revision INTEGER NOT NULL DEFAULT 1,
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL,
 UNIQUE(competition_id,owner)
);
CREATE INDEX entries_comp ON entries(competition_id,withdrawn,id);
CREATE TABLE ballots(
 competition_id TEXT NOT NULL REFERENCES competitions(id),
 voter TEXT NOT NULL,
 choices TEXT NOT NULL CHECK(json_valid(choices) AND json_type(choices)='array' AND json_array_length(choices) BETWEEN 1 AND 3),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
 updated INTEGER NOT NULL,
 PRIMARY KEY(competition_id,voter)
);
CREATE TABLE rsvp(
 event_id TEXT NOT NULL REFERENCES events(id),
 account_id TEXT NOT NULL,
 name TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN('Going','Interested','Waitlisted')),
 created INTEGER NOT NULL,
 PRIMARY KEY(event_id,account_id)
);
CREATE INDEX rsvp_event_status ON rsvp(event_id,status,created);
CREATE TABLE updates(
 id TEXT PRIMARY KEY,
 event_id TEXT NOT NULL REFERENCES events(id),
 message TEXT NOT NULL,
 created INTEGER NOT NULL
);
CREATE INDEX updates_event_created ON updates(event_id,created);
CREATE TABLE reports(
 id TEXT PRIMARY KEY,
 event_id TEXT NOT NULL REFERENCES events(id),
 actor TEXT NOT NULL,
 name TEXT NOT NULL,
 reason TEXT NOT NULL,
 message TEXT NOT NULL,
 created INTEGER NOT NULL,
 resolved INTEGER,
 resolved_by TEXT
);
CREATE INDEX reports_pending ON reports(resolved,created);
CREATE INDEX reports_actor_created ON reports(actor,created);
CREATE TABLE history(
 id TEXT PRIMARY KEY,
 actor TEXT NOT NULL,
 name TEXT NOT NULL,
 action TEXT NOT NULL,
 target TEXT NOT NULL,
 detail TEXT NOT NULL,
 created INTEGER NOT NULL
);
CREATE INDEX history_date ON history(created DESC);
CREATE TABLE media(
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL,
 mime TEXT NOT NULL CHECK(mime IN('image/png','image/jpeg','image/webp')),
 size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 1000000),
 ready INTEGER NOT NULL DEFAULT 0 CHECK(ready IN(0,1)),
 created INTEGER NOT NULL
);
CREATE INDEX media_owner_created ON media(owner,created);
CREATE TABLE historical_results(
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 winners TEXT NOT NULL CHECK(json_valid(winners)),
 note TEXT NOT NULL,
 created INTEGER NOT NULL
);
INSERT INTO competitions(id,title,base,end,phase,created,updated)
VALUES('nether-hub','Nether Hub Design Contest',1809834000000,1810006800000,'Auto',unixepoch()*1000,unixepoch()*1000);
-- Dates generated with UTC expressions rather than hand-maintained milliseconds.
UPDATE competitions SET base=unixepoch('2027-01-09T17:00:00Z')*1000,end=unixepoch('2027-01-11T17:00:00Z')*1000 WHERE id='nether-hub';
INSERT INTO historical_results(id,title,winners,note,created)
VALUES('starter-base','Starter Base Building Competition','["ScottRadish","Mr_Whalter","_Smooch_"]','Confirmed top three winners; individual placements and vote totals were not established.',unixepoch()*1000);
