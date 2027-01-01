ALTER TABLE preferences ADD COLUMN restock_enabled INTEGER NOT NULL DEFAULT 0 CHECK(restock_enabled IN(0,1));
ALTER TABLE deliveries RENAME TO deliveries_before_restock;
CREATE TABLE deliveries (
 request_id TEXT NOT NULL REFERENCES requests(id),
 account_id TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL,
 event TEXT NOT NULL DEFAULT 'incoming' CHECK(event IN('incoming','restocked')),
 PRIMARY KEY(request_id,account_id,event)
);
INSERT INTO deliveries(request_id,account_id,status,created,updated)
 SELECT request_id,account_id,status,created,updated FROM deliveries_before_restock;
DROP TABLE deliveries_before_restock;
CREATE INDEX deliveries_queue ON deliveries(status,created);
