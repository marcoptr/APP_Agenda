ALTER TABLE ruoli
    ADD COLUMN descrizione VARCHAR(100) NULL;

UPDATE ruoli
SET descrizione = CASE nome
    WHEN 'admin' THEN 'Amministratore di sistema'
    WHEN 'user' THEN 'Utente'
    ELSE nome
END
WHERE descrizione IS NULL OR descrizione = '';

ALTER TABLE ruoli
    MODIFY COLUMN descrizione VARCHAR(100) NOT NULL;
