INSERT IGNORE INTO ruoli (nome, descrizione)
VALUES ('gestore_gruppi', 'Gestore gruppi');

UPDATE gruppi_utenti gu
JOIN ruoli ruolo_attuale ON ruolo_attuale.id = gu.id_ruolo
    AND ruolo_attuale.id = 1
JOIN ruoli ruolo_gestore ON ruolo_gestore.nome = 'gestore_gruppi'
SET gu.id_ruolo = ruolo_gestore.id;
