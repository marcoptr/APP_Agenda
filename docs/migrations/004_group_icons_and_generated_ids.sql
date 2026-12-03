ALTER TABLE gruppi_utenti
    DROP FOREIGN KEY fk_gruppi_utenti_gruppo;

ALTER TABLE agenda_impegni
    DROP FOREIGN KEY fk_agenda_gruppo;

ALTER TABLE gruppi
    MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT,
    MODIFY COLUMN icona VARCHAR(40) NULL;

ALTER TABLE gruppi_utenti
    ADD CONSTRAINT fk_gruppi_utenti_gruppo
        FOREIGN KEY (id_gruppo) REFERENCES gruppi(id) ON DELETE CASCADE;

ALTER TABLE agenda_impegni
    ADD CONSTRAINT fk_agenda_gruppo
        FOREIGN KEY (id_gruppo) REFERENCES gruppi(id) ON DELETE CASCADE;
