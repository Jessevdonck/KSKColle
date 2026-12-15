-- Locatie van een kalenderactiviteit. Leeg = het clublokaal (Café De Graanmaat);
-- de kalenders tonen dan die standaardlocatie.
ALTER TABLE CalendarEvent ADD COLUMN locatie VARCHAR(191) NULL;
