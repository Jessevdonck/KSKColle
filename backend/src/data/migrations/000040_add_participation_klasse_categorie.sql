-- Categorie uit Sevilla (1, 2, ...) per deelname: bij een samengevoegde klasse
-- ("Vierde en Vijfde Klasse") speelt categorie 1 in de hogere en categorie 2 in de lagere klasse.
ALTER TABLE Participation ADD COLUMN klasse_categorie INT NULL;
