ALTER TABLE shops ADD COLUMN categories TEXT NOT NULL DEFAULT '[]';
ALTER TABLE shops ADD COLUMN location_details TEXT NOT NULL DEFAULT 'null';
UPDATE shops SET categories=json_array(category);
