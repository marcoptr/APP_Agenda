-- One-time migration. Existing agenda entries are intentionally deleted, as requested.
DELETE FROM agenda_impegni;

CREATE TABLE gruppi (
    id INT NOT NULL PRIMARY KEY,
    titolo VARCHAR(150) NOT NULL,
    descrizione TEXT NULL,
    icona VARCHAR(32) NULL,
    link_esterno VARCHAR(2048) NULL,
    creato_il TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modificato_il TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE gruppi_utenti (
    id_gruppo INT NOT NULL,
    id_utente INT NOT NULL,
    id_ruolo INT NOT NULL DEFAULT 2,
    assegnato_il TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_gruppo, id_utente),
    INDEX idx_gruppi_utenti_utente (id_utente, id_gruppo),
    CONSTRAINT fk_gruppi_utenti_gruppo FOREIGN KEY (id_gruppo) REFERENCES gruppi(id) ON DELETE CASCADE,
    CONSTRAINT fk_gruppi_utenti_utente FOREIGN KEY (id_utente) REFERENCES utenti(id) ON DELETE CASCADE,
    CONSTRAINT fk_gruppi_utenti_ruolo FOREIGN KEY (id_ruolo) REFERENCES ruoli(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE agenda_impegni
    ADD COLUMN id_gruppo INT NOT NULL AFTER id,
    ADD INDEX idx_agenda_gruppo_date_range (id_gruppo, data_inizio, data_fine),
    ADD CONSTRAINT fk_agenda_gruppo FOREIGN KEY (id_gruppo) REFERENCES gruppi(id) ON DELETE CASCADE;
