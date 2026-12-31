-- Future publication queue only. No backfill of old competitions, events or news.
CREATE TABLE notification_publications(
 id TEXT PRIMARY KEY,
 category TEXT NOT NULL CHECK(category IN('major-updates','changelogs','official-announcements','community-announcements','results')),
 target TEXT NOT NULL,
 title TEXT NOT NULL,
 created INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 source TEXT NOT NULL CHECK(source IN('news','competition','event'))
);
CREATE TABLE notification_launch(id INTEGER PRIMARY KEY CHECK(id=1),activated INTEGER NOT NULL);
INSERT INTO notification_launch VALUES(1,unixepoch()*1000);
CREATE INDEX notification_publication_expiry ON notification_publications(expires,category,created);
CREATE INDEX reminder_recent_sent ON reminder_deliveries(account_id,kind,status,created);
CREATE TRIGGER notification_new_official AFTER INSERT ON competitions
 WHEN NEW.event_id IS NULL AND NEW.archived=0 AND NEW.phase<>'results' AND lower(trim(NEW.title))<>'new competition'
 BEGIN
 INSERT OR IGNORE INTO notification_publications VALUES('competition:'||NEW.id,'official-announcements',NEW.id,NEW.title,NEW.created,NEW.created+86400000,'competition');
 END;
-- The existing Create Competition button first creates an unnamed draft.
CREATE TRIGGER notification_name_official AFTER UPDATE OF title ON competitions
 WHEN NEW.event_id IS NULL AND NEW.archived=0 AND NEW.phase<>'results'
 AND lower(trim(OLD.title))='new competition' AND lower(trim(NEW.title))<>'new competition'
 AND OLD.created>= (SELECT activated FROM notification_launch WHERE id=1)
 BEGIN
 INSERT OR IGNORE INTO notification_publications VALUES('competition:'||NEW.id,'official-announcements',NEW.id,NEW.title,NEW.updated,NEW.updated+86400000,'competition');
 END;
CREATE TRIGGER notification_new_community AFTER INSERT ON events
 WHEN NEW.removed=0 AND NEW.cancel=0 AND NEW.start>NEW.created
 BEGIN
 -- One announcement for a recurring series, rather than one for each date.
 INSERT OR IGNORE INTO notification_publications VALUES('event:'||NEW.owner||':'||NEW.created,'community-announcements',NEW.id,NEW.name,NEW.created,min(NEW.start,NEW.created+86400000),'event');
 END;
CREATE TRIGGER notification_results AFTER UPDATE OF phase ON competitions
 WHEN OLD.phase<>'results' AND NEW.phase='results'
 BEGIN
 INSERT OR IGNORE INTO notification_publications VALUES('results:'||NEW.id,'results',NEW.id,NEW.title,NEW.updated,NEW.updated+86400000,'competition');
 END;
