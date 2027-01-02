ALTER TABLE items ADD COLUMN out_since INTEGER;
-- Legacy reports did not record an outage-start timestamp. Use the latest
-- report for an item that is currently out, so the review age is conservative.
UPDATE items SET out_since=(SELECT MAX(r.created) FROM requests r WHERE r.shop_id=items.shop_id AND r.item_id=items.id AND r.kind='restock')
WHERE removed=0 AND type='item' AND stock='out';
CREATE INDEX items_out_since ON items(out_since) WHERE removed=0 AND type='item' AND stock='out';
