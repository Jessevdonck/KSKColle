-- Notatie (PGN met commentaar) van een gespeelde partij.
-- Apart van Game zodat bestaande publieke game-endpoints de notatie nooit meesturen;
-- enkel de twee spelers van de partij kunnen ze lezen en aanpassen via /api/partijen.
CREATE TABLE GamePgn (
    game_id INTEGER NOT NULL,
    pgn MEDIUMTEXT NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    updated_by_id INTEGER NULL,

    PRIMARY KEY (game_id),
    INDEX GamePgn_updated_by_id_idx (updated_by_id),
    CONSTRAINT GamePgn_game_id_fkey FOREIGN KEY (game_id) REFERENCES Game (game_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT GamePgn_updated_by_id_fkey FOREIGN KEY (updated_by_id) REFERENCES User (user_id) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
