CREATE TABLE IF NOT EXISTS agenda_impegni (
    id INT AUTO_INCREMENT PRIMARY KEY,
    creato_da INT NOT NULL,
    titolo VARCHAR(150) NOT NULL,
    descrizione TEXT NULL,
    tutto_il_giorno BOOLEAN NOT NULL DEFAULT FALSE,
    data_inizio DATE NOT NULL,
    data_fine DATE NOT NULL,
    ora_inizio TIME NULL,
    ora_fine TIME NULL,
    visibile_a_tutti BOOLEAN NOT NULL DEFAULT TRUE,
    creato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    modificato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_agenda_date_range (data_inizio, data_fine),
    CONSTRAINT fk_agenda_creatore FOREIGN KEY (creato_da) REFERENCES utenti(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS agenda_impegni_utenti (
    id_impegno INT NOT NULL,
    id_utente INT NOT NULL,
    PRIMARY KEY (id_impegno, id_utente),
    CONSTRAINT fk_agenda_utenti_impegno FOREIGN KEY (id_impegno) REFERENCES agenda_impegni(id) ON DELETE CASCADE,
    CONSTRAINT fk_agenda_utenti_utente FOREIGN KEY (id_utente) REFERENCES utenti(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
