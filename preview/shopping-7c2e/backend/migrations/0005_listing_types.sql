ALTER TABLE items ADD COLUMN listing_kind TEXT NOT NULL DEFAULT 'legacy' CHECK(listing_kind IN('legacy','vanilla','custom','service'));
ALTER TABLE items ADD COLUMN icon_id TEXT NOT NULL DEFAULT '';
UPDATE items SET icon_id=item_id, listing_kind=CASE WHEN type='service' THEN 'service' ELSE 'legacy' END;
