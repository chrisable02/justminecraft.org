CREATE TABLE shops (
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL, owner_name TEXT NOT NULL,
 name TEXT NOT NULL, description TEXT NOT NULL, location TEXT NOT NULL, category TEXT NOT NULL,
 bulk INTEGER NOT NULL CHECK(bulk IN(0,1)), custom INTEGER NOT NULL CHECK(custom IN(0,1)),
 revision INTEGER NOT NULL DEFAULT 1, mutation TEXT NOT NULL, updated INTEGER NOT NULL, removed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX shops_owner ON shops(owner,removed);
CREATE TABLE items (
 id TEXT PRIMARY KEY, shop_id TEXT NOT NULL REFERENCES shops(id),
 name TEXT NOT NULL, item_id TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>=0),
 quantity INTEGER NOT NULL CHECK(quantity>0), stock TEXT NOT NULL CHECK(stock IN('in','low','out','unknown')),
 removed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX items_shop ON items(shop_id,removed);
CREATE TABLE requests (
 id TEXT PRIMARY KEY, shop_id TEXT NOT NULL REFERENCES shops(id),
 item_id TEXT REFERENCES items(id), item_name TEXT NOT NULL, shop_name TEXT NOT NULL,
 requester TEXT NOT NULL, requester_name TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN('restock','bulk','custom')), quantity INTEGER NOT NULL,
 note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','accepted','completed','declined','cancelled')),
 created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE UNIQUE INDEX unique_pending_restock ON requests(shop_id,item_id,requester) WHERE kind='restock' AND status IN('open','accepted');
CREATE INDEX requests_shop_status ON requests(shop_id,status,created);
CREATE INDEX requests_requester ON requests(requester,created);
CREATE TABLE preferences(account_id TEXT PRIMARY KEY, enabled INTEGER NOT NULL CHECK(enabled IN(0,1)),updated INTEGER NOT NULL);
CREATE TABLE deliveries(request_id TEXT PRIMARY KEY REFERENCES requests(id),account_id TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX deliveries_queue ON deliveries(status,created);
CREATE TABLE moderation(id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,created INTEGER NOT NULL);
