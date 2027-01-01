-- Operational status is independent of catalog lifecycle/revision.
ALTER TABLE shops ADD COLUMN inactive INTEGER NOT NULL DEFAULT 0 CHECK(inactive IN(0,1));
ALTER TABLE shops ADD COLUMN inactive_updated INTEGER;
ALTER TABLE shops ADD COLUMN inactive_revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shops ADD COLUMN inactive_mutation TEXT;
CREATE TABLE shopping_rules(
 id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL DEFAULT '',
 revision INTEGER NOT NULL DEFAULT 0, updated INTEGER, author_name TEXT,
 mutation TEXT
);
INSERT INTO shopping_rules(id) VALUES(1);
CREATE TABLE shopping_announcements(
 id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL,
 author_name TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1, mutation TEXT NOT NULL,
 removed INTEGER NOT NULL DEFAULT 0 CHECK(removed IN(0,1))
);
CREATE INDEX shopping_announcements_recent ON shopping_announcements(removed,created DESC);
CREATE TABLE council_deliveries(
 shop_id TEXT NOT NULL REFERENCES shops(id),
 status_revision INTEGER NOT NULL,
 account_id TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 created INTEGER NOT NULL, updated INTEGER NOT NULL,
 PRIMARY KEY(shop_id,status_revision,account_id)
);
CREATE INDEX council_deliveries_queue ON council_deliveries(status,created);
