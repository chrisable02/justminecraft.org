CREATE TABLE wanted_listings (
 id TEXT PRIMARY KEY, requester TEXT NOT NULL, requester_name TEXT NOT NULL,
 item_id TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0),
 quantity_unit INTEGER NOT NULL CHECK(quantity_unit IN(1,64,1728)),
 price INTEGER NOT NULL CHECK(price>=0), note TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','fulfilled','cancelled')),
 created INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX wanted_active ON wanted_listings(status,expires,created);
CREATE INDEX wanted_requester ON wanted_listings(requester,status,expires);
CREATE TABLE wanted_offers (
 listing_id TEXT NOT NULL REFERENCES wanted_listings(id),
 account_id TEXT NOT NULL, account_name TEXT NOT NULL,
 created INTEGER NOT NULL, PRIMARY KEY(listing_id,account_id)
);
