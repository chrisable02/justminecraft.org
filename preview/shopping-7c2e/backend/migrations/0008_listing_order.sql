ALTER TABLE items ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order BETWEEN 0 AND 199);
CREATE INDEX items_shop_order ON items(shop_id,removed,sort_order);
