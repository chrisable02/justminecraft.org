-- Preserve removed requests and all existing offers for moderation evidence.
ALTER TABLE wanted_listings ADD COLUMN moderated INTEGER NOT NULL DEFAULT 0 CHECK(moderated IN(0,1));
