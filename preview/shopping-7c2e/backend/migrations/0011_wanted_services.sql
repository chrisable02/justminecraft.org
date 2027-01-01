ALTER TABLE wanted_listings ADD COLUMN kind TEXT NOT NULL DEFAULT 'item' CHECK(kind IN('item','service'));
ALTER TABLE wanted_listings ADD COLUMN title TEXT NOT NULL DEFAULT '';
