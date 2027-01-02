-- Private Council enquiries. Only the requester and authorized Council may read them.
CREATE TABLE council_enquiries(
 id TEXT PRIMARY KEY,
 sender_id TEXT NOT NULL,
 sender_name TEXT NOT NULL,
 subject TEXT NOT NULL CHECK(subject IN('application','shop_question','concern','rules_claims','other')),
 message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 2000),
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN('new','in_progress','resolved')),
 reply TEXT NOT NULL DEFAULT '' CHECK(length(reply)<=2000),
 reply_author_id TEXT,
 reply_author_name TEXT,
 replied INTEGER,
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 mutation TEXT NOT NULL
);
CREATE INDEX council_enquiries_sender ON council_enquiries(sender_id,created DESC,id DESC);
CREATE INDEX council_enquiries_recent ON council_enquiries(status,created DESC,id DESC);
