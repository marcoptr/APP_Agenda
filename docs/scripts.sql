USE `app_db`;

-- 1. Tabella Ruoli
CREATE TABLE IF NOT EXISTS ruoli (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(50) NOT NULL UNIQUE,
    descrizione VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Inserimento ruoli base (1 = admin, 2 = user)
INSERT IGNORE INTO ruoli (id, nome, descrizione) VALUES 
(1, 'admin', 'Amministratore di sistema'),
(2, 'user', 'Utente');

-- 2. Tabella Utenti
CREATE TABLE IF NOT EXISTS utenti (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    nome VARCHAR(100) NOT NULL,
    cognome VARCHAR(100) NOT NULL,
    id_ruolo INT NOT NULL DEFAULT 2,
    attivo BOOLEAN NOT NULL DEFAULT TRUE,
    creato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    modificato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_utente_ruolo FOREIGN KEY (id_ruolo) REFERENCES ruoli(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gruppi (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    titolo VARCHAR(150) NOT NULL,
    descrizione TEXT NULL,
    icona VARCHAR(40) NULL,
    link_esterno VARCHAR(2048) NULL,
    creato_il TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modificato_il TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gruppi_utenti (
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

CREATE TABLE IF NOT EXISTS agenda_impegni (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_gruppo INT NOT NULL,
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
    INDEX idx_agenda_gruppo_date_range (id_gruppo, data_inizio, data_fine),
    CONSTRAINT fk_agenda_gruppo FOREIGN KEY (id_gruppo) REFERENCES gruppi(id) ON DELETE CASCADE,
    CONSTRAINT fk_agenda_creatore FOREIGN KEY (creato_da) REFERENCES utenti(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS agenda_impegni_utenti (
    id_impegno INT NOT NULL,
    id_utente INT NOT NULL,
    PRIMARY KEY (id_impegno, id_utente),
    CONSTRAINT fk_agenda_utenti_impegno FOREIGN KEY (id_impegno) REFERENCES agenda_impegni(id) ON DELETE CASCADE,
    CONSTRAINT fk_agenda_utenti_utente FOREIGN KEY (id_utente) REFERENCES utenti(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

