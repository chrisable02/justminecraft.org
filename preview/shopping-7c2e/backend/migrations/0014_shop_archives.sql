-- Archive visibility is independent of shop content and inactive status.
ALTER TABLE shops ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN(0,1));
ALTER TABLE shops ADD COLUMN archived_updated INTEGER;
ALTER TABLE shops ADD COLUMN archived_revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shops ADD COLUMN archived_mutation TEXT;
