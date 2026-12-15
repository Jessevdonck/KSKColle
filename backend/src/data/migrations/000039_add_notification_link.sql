-- Interne link (bv. /partijen/123) waar een notificatie naartoe verwijst.
ALTER TABLE Notification ADD COLUMN link VARCHAR(255) NULL;
