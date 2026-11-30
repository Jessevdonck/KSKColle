-- Uitstappen (externe toernooien/activiteiten) en wie zich ervoor aanmeldt.
-- Getoond op de homepage, beheerd via het adminpaneel.
CREATE TABLE Uitstap (
    uitstap_id INTEGER NOT NULL AUTO_INCREMENT,
    titel VARCHAR(191) NOT NULL,
    datum DATETIME(3) NOT NULL,
    startuur VARCHAR(191) NULL,
    locatie VARCHAR(191) NULL,
    beschrijving TEXT NULL,
    link VARCHAR(191) NULL,
    deadline DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (uitstap_id),
    INDEX Uitstap_datum_idx (datum)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE UitstapDeelnemer (
    uitstap_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (uitstap_id, user_id),
    INDEX UitstapDeelnemer_user_id_idx (user_id),
    CONSTRAINT UitstapDeelnemer_uitstap_id_fkey FOREIGN KEY (uitstap_id) REFERENCES Uitstap (uitstap_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT UitstapDeelnemer_user_id_fkey FOREIGN KEY (user_id) REFERENCES User (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
