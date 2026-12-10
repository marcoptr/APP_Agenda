DELETE au
FROM agenda_impegni_utenti au
JOIN agenda_impegni e ON e.id = au.id_impegno
WHERE NOT EXISTS (
    SELECT 1
    FROM gruppi_utenti gu
    WHERE gu.id_gruppo = e.id_gruppo
      AND gu.id_utente = au.id_utente
);
