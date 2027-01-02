-- Preserve wanted listings and their offers while allowing custom names and icons.
CREATE TABLE wanted_listings_v15 (
 id TEXT PRIMARY KEY, requester TEXT NOT NULL, requester_name TEXT NOT NULL,
 item_id TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0),
 quantity_unit INTEGER NOT NULL CHECK(quantity_unit IN(1,64,1728)),
 price INTEGER NOT NULL CHECK(price>=0), note TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','fulfilled','cancelled')),
 created INTEGER NOT NULL, expires INTEGER NOT NULL,
 currency_id TEXT NOT NULL DEFAULT 'diamond',
 kind TEXT NOT NULL DEFAULT 'item' CHECK(kind IN('item','custom','service')),
 title TEXT NOT NULL DEFAULT ''
);
INSERT INTO wanted_listings_v15(id,requester,requester_name,item_id,quantity,quantity_unit,price,note,status,created,expires,currency_id,kind,title)
 SELECT id,requester,requester_name,item_id,quantity,quantity_unit,price,note,status,created,expires,currency_id,kind,title FROM wanted_listings;
CREATE TABLE wanted_offers_v15 (
 listing_id TEXT NOT NULL REFERENCES wanted_listings_v15(id),
 account_id TEXT NOT NULL, account_name TEXT NOT NULL,
 created INTEGER NOT NULL, PRIMARY KEY(listing_id,account_id)
);
INSERT INTO wanted_offers_v15 SELECT listing_id,account_id,account_name,created FROM wanted_offers;
DROP TABLE wanted_offers;
DROP TABLE wanted_listings;
ALTER TABLE wanted_listings_v15 RENAME TO wanted_listings;
ALTER TABLE wanted_offers_v15 RENAME TO wanted_offers;
CREATE INDEX wanted_active ON wanted_listings(status,expires,created);
CREATE INDEX wanted_requester ON wanted_listings(requester,status,expires);
