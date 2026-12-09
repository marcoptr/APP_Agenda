-- Schema completo corrente per installazioni nuove. Il database app_db deve già esistere.
-- Per aggiornare un database esistente, applicare solo le migrazioni mancanti.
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
INSERT IGNORE INTO ruoli (nome, descrizione)
VALUES ('gestore_gruppi', 'Gestore gruppi');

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
    stato ENUM('attivo', 'disattivo', 'in_attesa', 'rifiutato') NOT NULL DEFAULT 'attivo',
    invito_token_hash CHAR(64) NULL,
    invito_scade_il DATETIME NULL,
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

CREATE TABLE IF NOT EXISTS email_outbox (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    destinatario_email VARCHAR(254) NOT NULL,
    destinatario_nome VARCHAR(201) NOT NULL DEFAULT '',
    oggetto VARCHAR(255) NOT NULL,
    corpo TEXT NOT NULL,
    tentativi INT UNSIGNED NOT NULL DEFAULT 0,
    invia_dopo DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    inviato_il DATETIME NULL,
    ultimo_errore VARCHAR(1000) NULL,
    creato_il TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email_outbox_pendente (inviato_il, invia_dopo, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS app_configurazione (
    id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    testo_dashboard TEXT NOT NULL,
    immagine VARCHAR(40) DEFAULT NULL,
    aggiornato_il TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO app_configurazione (id, testo_dashboard)
VALUES (1, '');

