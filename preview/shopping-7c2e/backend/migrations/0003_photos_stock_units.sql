ALTER TABLE shops ADD COLUMN photos TEXT NOT NULL DEFAULT '[]';
ALTER TABLE items ADD COLUMN quantity_unit INTEGER NOT NULL DEFAULT 1 CHECK(quantity_unit IN(1,64,1728));
ALTER TABLE requests ADD COLUMN quantity_unit INTEGER NOT NULL DEFAULT 1 CHECK(quantity_unit IN(1,64,1728));
UPDATE items SET quantity_unit=CASE WHEN quantity%1728=0 THEN 1728 WHEN quantity%64=0 THEN 64 ELSE 1 END WHERE type='item';
UPDATE requests SET quantity_unit=CASE WHEN quantity>0 AND quantity%1728=0 THEN 1728 WHEN quantity>0 AND quantity%64=0 THEN 64 ELSE 1 END;
UPDATE items SET stock='unknown' WHERE type='item' AND stock IN('in','low');
CREATE TABLE shop_photos (id TEXT PRIMARY KEY, uploader TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX shop_photos_uploader ON shop_photos(uploader,created);
