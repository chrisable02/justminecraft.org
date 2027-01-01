ALTER TABLE shops ADD COLUMN created INTEGER NOT NULL DEFAULT 0;
UPDATE shops SET created=updated WHERE created=0;
ALTER TABLE items ADD COLUMN type TEXT NOT NULL DEFAULT 'item' CHECK(type IN('item','service'));
ALTER TABLE items ADD COLUMN unit TEXT NOT NULL DEFAULT '';
CREATE TABLE shop_updates (
 id TEXT PRIMARY KEY, shop_id TEXT NOT NULL REFERENCES shops(id),
 kind TEXT NOT NULL CHECK(kind IN('new','stock')), summary TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX shop_updates_recent ON shop_updates(created DESC);
CREATE INDEX shops_created ON shops(created DESC);
