-- Store editable public banner copy separately from the official competition title and voting settings.
ALTER TABLE competitions ADD COLUMN featured_tag TEXT;
ALTER TABLE competitions ADD COLUMN featured_title TEXT;
ALTER TABLE competitions ADD COLUMN featured_description TEXT;
