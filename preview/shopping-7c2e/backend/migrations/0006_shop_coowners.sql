CREATE TABLE shop_coowners (
 shop_id TEXT NOT NULL REFERENCES shops(id), account_id TEXT NOT NULL, account_name TEXT NOT NULL,
 PRIMARY KEY(shop_id,account_id)
);
CREATE INDEX shop_coowners_account ON shop_coowners(account_id,shop_id);
ALTER TABLE deliveries RENAME TO deliveries_single_owner;
CREATE TABLE deliveries (
 request_id TEXT NOT NULL REFERENCES requests(id), account_id TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, updated INTEGER NOT NULL,
 PRIMARY KEY(request_id,account_id)
);
INSERT INTO deliveries SELECT request_id,account_id,status,created,updated FROM deliveries_single_owner;
DROP TABLE deliveries_single_owner;
CREATE INDEX deliveries_queue ON deliveries(status,created);
