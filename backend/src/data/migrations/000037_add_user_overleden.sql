-- Overleden spelers: vinkje + (optioneel) jaartal. De ratinggrafiek loopt voor hen
-- niet verder dan het overlijdensjaar; op het profiel staat "† jaar" bij de naam.
ALTER TABLE User ADD COLUMN overleden BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE User ADD COLUMN overlijdensjaar INT NULL;
