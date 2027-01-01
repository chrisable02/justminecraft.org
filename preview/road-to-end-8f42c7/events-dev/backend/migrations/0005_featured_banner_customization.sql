-- Singleton banner settings. NULL fields keep the current official competition's existing text.
CREATE TABLE featured_banner(
 id INTEGER PRIMARY KEY CHECK(id=1),
 event_id TEXT REFERENCES events(id),
 tag TEXT,
 title TEXT,
 description TEXT,
 image_mode TEXT NOT NULL DEFAULT 'default' CHECK(image_mode IN ('default','none','custom')),
 image TEXT,
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0)
);
INSERT INTO featured_banner(id) VALUES(1);
