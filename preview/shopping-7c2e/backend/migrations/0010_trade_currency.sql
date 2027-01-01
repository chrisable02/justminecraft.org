ALTER TABLE items ADD COLUMN currency_id TEXT NOT NULL DEFAULT 'diamond';
ALTER TABLE wanted_listings ADD COLUMN currency_id TEXT NOT NULL DEFAULT 'diamond';
ALTER TABLE requests ADD COLUMN currency_id TEXT NOT NULL DEFAULT 'diamond';
ALTER TABLE requests ADD COLUMN offer_price INTEGER NOT NULL DEFAULT 0 CHECK(offer_price>=0);
