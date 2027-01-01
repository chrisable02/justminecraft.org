ALTER TABLE shops ADD COLUMN draft INTEGER NOT NULL DEFAULT 0 CHECK(draft IN (0,1));
CREATE INDEX shops_public ON shops(draft,removed,updated);
