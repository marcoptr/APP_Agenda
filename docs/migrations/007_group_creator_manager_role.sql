INSERT IGNORE INTO ruoli (nome, descrizione)
VALUES ('gestore_gruppi', 'Gestore gruppi');

UPDATE gruppi_utenti gu
JOIN utenti u ON u.id = gu.id_utente
JOIN ruoli ruolo_globale ON ruolo_globale.id = u.id_ruolo
    AND ruolo_globale.nome = 'gestore_gruppi'
JOIN ruoli ruolo_gruppo ON ruolo_gruppo.id = gu.id_ruolo
    AND ruolo_gruppo.id = 1
JOIN ruoli ruolo_gestore ON ruolo_gestore.nome = 'gestore_gruppi'
SET gu.id_ruolo = ruolo_gestore.id;
