ALTER TABLE utenti
    ADD COLUMN stato ENUM('attivo', 'disattivo', 'in_attesa', 'rifiutato') NOT NULL DEFAULT 'attivo',
    ADD COLUMN invito_token_hash CHAR(64) NULL,
    ADD COLUMN invito_scade_il DATETIME NULL;

UPDATE utenti SET stato = IF(attivo = 1, 'attivo', 'disattivo');

CREATE TABLE email_outbox (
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
