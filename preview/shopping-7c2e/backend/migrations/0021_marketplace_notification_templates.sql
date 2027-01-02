CREATE TABLE marketplace_notification_templates(
 category TEXT PRIMARY KEY CHECK(category IN ('restock-report','order-request','restock-completed','shop-inactive')),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1000),
 revision INTEGER NOT NULL CHECK(revision>=1),
 updated INTEGER NOT NULL,
 actor_id TEXT NOT NULL
);
