<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../auth/token.php';
require_once __DIR__ . '/../lib/email.php';

$utenteCorrente = verificaToken();
$idUtente = (int)($utenteCorrente['id'] ?? 0);
$isAdminSistema = (int)($utenteCorrente['id_ruolo'] ?? 0) === 1;
$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);
$input = is_array($input) ? $input : [];

function verificaAccessoAgendaGruppo(
    PDO $pdo,
    int $idUtente,
    int $idGruppo,
    bool $richiedeAdmin = false,
    bool $isAdminSistema = false
): int
{
    if ($isAdminSistema) {
        $stmtGruppo = $pdo->prepare('SELECT 1 FROM gruppi WHERE id = :gruppo');
        $stmtGruppo->execute([':gruppo' => $idGruppo]);
        if (!$stmtGruppo->fetchColumn()) {
            http_response_code(404);
            echo json_encode(['error' => 'Gruppo non trovato']);
            exit;
        }
        if ($richiedeAdmin) {
            http_response_code(403);
            echo json_encode(['error' => 'L’amministratore di sistema può consultare le agende ma non modificarle']);
            exit;
        }
        return 0;
    }

    $stmt = $pdo->prepare(
        'SELECT gu.id_ruolo, r.nome AS ruolo_nome
         FROM gruppi_utenti gu
         JOIN ruoli r ON r.id = gu.id_ruolo
         WHERE gu.id_gruppo = :gruppo AND gu.id_utente = :utente'
    );
    $stmt->execute([':gruppo' => $idGruppo, ':utente' => $idUtente]);
    $ruolo = $stmt->fetch();
    if (!$ruolo) {
        http_response_code(403);
        echo json_encode(['error' => 'Non fai parte di questo gruppo']);
        exit;
    }
    if ($richiedeAdmin && (int)$ruolo['id_ruolo'] !== 1 && $ruolo['ruolo_nome'] !== 'gestore_gruppi') {
        http_response_code(403);
        echo json_encode(['error' => 'Solo i gestori del gruppo possono gestire gli impegni']);
        exit;
    }
    return (int)$ruolo['id_ruolo'];
}

function gruppoAgendaValido(mixed $value): int
{
    $idGruppo = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($idGruppo === false) {
        http_response_code(400);
        echo json_encode(['error' => 'Seleziona un gruppo valido']);
        exit;
    }
    return $idGruppo;
}

function ruoloGestisceAgenda(PDO $pdo, int $idRuolo): bool
{
    $stmt = $pdo->prepare("SELECT 1 FROM ruoli WHERE id = :ruolo AND (id = 1 OR nome = 'gestore_gruppi')");
    $stmt->execute([':ruolo' => $idRuolo]);
    return (bool)$stmt->fetchColumn();
}

$stmtUtente = $pdo->prepare(
    "SELECT id FROM utenti WHERE id = :id AND attivo = 1 AND stato = 'attivo'"
);
$stmtUtente->execute([':id' => $idUtente]);
if (!$stmtUtente->fetchColumn()) {
    http_response_code(403);
    echo json_encode(['error' => 'Account non attivo']);
    exit;
}

function dataAgendaValida(mixed $value, string $campo): string
{
    if (!is_string($value) || !preg_match('/\A\d{4}-\d{2}-\d{2}\z/D', $value)) {
        http_response_code(400);
        echo json_encode(['error' => "Inserisci una data valida per $campo (AAAA-MM-GG)"]);
        exit;
    }

    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if (!$date || $date->format('Y-m-d') !== $value) {
        http_response_code(400);
        echo json_encode(['error' => "Inserisci una data valida per $campo"]);
        exit;
    }

    return $value;
}

function preparaImpegno(array $input, int $idUtente, int $idGruppo, PDO $pdo): array
{
    $titoloValore = $input['titolo'] ?? null;
    $descrizioneValore = $input['descrizione'] ?? '';
    if (!is_string($titoloValore) || !is_string($descrizioneValore)) {
        http_response_code(400);
        echo json_encode(['error' => 'Titolo o note non validi']);
        exit;
    }

    $titolo = trim($titoloValore);
    $descrizione = trim($descrizioneValore);
    if ($titolo === '' || preg_match('/\A.{1,150}\z/usD', $titolo) !== 1) {
        http_response_code(400);
        echo json_encode(['error' => 'Il titolo è obbligatorio e non può superare 150 caratteri']);
        exit;
    }

    $tuttoIlGiorno = filter_var(
        $input['tutto_il_giorno'] ?? false,
        FILTER_VALIDATE_BOOLEAN,
        FILTER_NULL_ON_FAILURE
    );
    $visibileATutti = filter_var(
        $input['visibile_a_tutti'] ?? true,
        FILTER_VALIDATE_BOOLEAN,
        FILTER_NULL_ON_FAILURE
    );
    if ($tuttoIlGiorno === null || $visibileATutti === null) {
        http_response_code(400);
        echo json_encode(['error' => 'Modalità dell’impegno non valida']);
        exit;
    }

    $dataInizio = dataAgendaValida($input['data_inizio'] ?? null, 'inizio');
    $dataFine = dataAgendaValida($input['data_fine'] ?? null, 'fine');
    if ($dataFine < $dataInizio) {
        http_response_code(400);
        echo json_encode(['error' => 'La data di fine non può precedere la data di inizio']);
        exit;
    }

    $oraInizio = null;
    $oraFine = null;
    if (!$tuttoIlGiorno) {
        $oraInizio = $input['ora_inizio'] ?? null;
        $oraFine = $input['ora_fine'] ?? null;
        foreach (['ora_inizio' => $oraInizio, 'ora_fine' => $oraFine] as $campo => $ora) {
            if (!is_string($ora) || !preg_match('/\A(?:[01]\d|2[0-3]):[0-5]\d\z/D', $ora)) {
                http_response_code(400);
                echo json_encode(['error' => "Inserisci un orario valido per $campo (HH:MM)"]);
                exit;
            }
        }
        $oraInizio .= ':00';
        $oraFine .= ':00';
        if ($dataInizio === $dataFine && $oraFine <= $oraInizio) {
            http_response_code(400);
            echo json_encode(['error' => 'L’orario di fine deve essere successivo a quello di inizio']);
            exit;
        }
    }

    $idsUtenti = $input['utenti_autorizzati'] ?? [];
    if (!is_array($idsUtenti)) {
        http_response_code(400);
        echo json_encode(['error' => 'Elenco utenti autorizzati non valido']);
        exit;
    }

    $idsValidati = [];
    foreach ($idsUtenti as $id) {
        $idValidato = filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($idValidato === false) {
            http_response_code(400);
            echo json_encode(['error' => 'Elenco utenti autorizzati non valido']);
            exit;
        }
        $idsValidati[] = $idValidato;
    }
    $idsUtenti = array_values(array_unique($idsValidati));
    if (!$visibileATutti) {
        $idsUtenti[] = $idUtente;
        $idsUtenti = array_values(array_unique($idsUtenti));
        $placeholderUtenti = [];
        $parametriUtenti = [];
        foreach ($idsUtenti as $indice => $id) {
            $placeholder = ':utente_' . $indice;
            $placeholderUtenti[] = $placeholder;
            $parametriUtenti[$placeholder] = $id;
        }
        $stmtDestinatari = $pdo->prepare(
            "SELECT u.id FROM utenti u
             JOIN gruppi_utenti gu ON gu.id_utente = u.id AND gu.id_gruppo = :gruppo
             WHERE u.attivo = 1 AND u.stato = 'attivo'
               AND u.id IN (" . implode(', ', $placeholderUtenti) . ')'
        );
        $stmtDestinatari->execute([':gruppo' => $idGruppo] + $parametriUtenti);
        $idsValidi = array_map('intval', array_column($stmtDestinatari->fetchAll(), 'id'));
        if (count($idsValidi) !== count($idsUtenti)) {
            http_response_code(400);
            echo json_encode(['error' => 'Uno o più utenti selezionati non sono attivi o non fanno parte del gruppo']);
            exit;
        }
    } else {
        $idsUtenti = [];
    }

    return [
        'titolo' => $titolo,
        'descrizione' => $descrizione === '' ? null : $descrizione,
        'tutto_il_giorno' => $tuttoIlGiorno,
        'data_inizio' => $dataInizio,
        'data_fine' => $dataFine,
        'ora_inizio' => $oraInizio,
        'ora_fine' => $oraFine,
        'visibile_a_tutti' => $visibileATutti,
        'utenti_autorizzati' => $idsUtenti,
    ];
}

function sostituisciUtentiAutorizzati(PDO $pdo, int $idImpegno, array $impegno): void
{
    $stmtRimuovi = $pdo->prepare('DELETE FROM agenda_impegni_utenti WHERE id_impegno = :id');
    $stmtRimuovi->execute([':id' => $idImpegno]);

    if ($impegno['visibile_a_tutti']) {
        return;
    }

    $stmtInserisci = $pdo->prepare(
        'INSERT INTO agenda_impegni_utenti (id_impegno, id_utente) VALUES (:id_impegno, :id_utente)'
    );
    foreach ($impegno['utenti_autorizzati'] as $idAutorizzato) {
        $stmtInserisci->execute([':id_impegno' => $idImpegno, ':id_utente' => $idAutorizzato]);
    }
}

function destinatariNotificaImpegno(PDO $pdo, int $idGruppo, int $creatoDa, bool $visibileATutti, array $idsUtenti): array
{
    if ($visibileATutti) {
        $stmt = $pdo->prepare(
            "SELECT u.id, u.email, u.nome, u.cognome
             FROM utenti u
             JOIN gruppi_utenti gu ON gu.id_utente = u.id AND gu.id_gruppo = :gruppo
             WHERE u.attivo = 1 AND u.stato = 'attivo' AND u.id <> :creatore"
        );
        $stmt->execute([':gruppo' => $idGruppo, ':creatore' => $creatoDa]);
    } elseif ($idsUtenti === []) {
        return [];
    } else {
        $placeholders = [];
        $parametri = [];
        foreach (array_values(array_unique($idsUtenti)) as $indice => $id) {
            $placeholder = ':utente_' . $indice;
            $placeholders[] = $placeholder;
            $parametri[$placeholder] = $id;
        }
        $stmt = $pdo->prepare(
            'SELECT u.id, u.email, u.nome, u.cognome
             FROM utenti u
             JOIN gruppi_utenti gu ON gu.id_utente = u.id AND gu.id_gruppo = :gruppo
             WHERE u.id IN (' . implode(', ', $placeholders) . ') AND u.id <> :creatore'
        );
        $stmt->execute([':gruppo' => $idGruppo, ':creatore' => $creatoDa] + $parametri);
    }

    $destinatari = [];
    foreach ($stmt->fetchAll() as $destinatario) {
        $destinatari[(int)$destinatario['id']] = $destinatario;
    }
    return $destinatari;
}

function dettagliNotificaImpegno(array $impegno): string
{
    $data = $impegno['data_inizio'] === $impegno['data_fine']
        ? 'Data: ' . $impegno['data_inizio']
        : 'Date: ' . $impegno['data_inizio'] . ' – ' . $impegno['data_fine'];
    if (!(bool)$impegno['tutto_il_giorno']) {
        $data .= "\nOrario: " . substr((string)$impegno['ora_inizio'], 0, 5)
            . '–' . substr((string)$impegno['ora_fine'], 0, 5);
    } else {
        $data .= "\nTutto il giorno";
    }
    return $data;
}

function accodaDeltaNotificheImpegno(
    PDO $pdo,
    array $precedenti,
    array $successivi,
    string $gruppo,
    string $titolo,
    string $dettagli
): void {
    foreach (array_diff_key($successivi, $precedenti) as $destinatario) {
        accodaNotificaEvento(
            $pdo,
            $destinatario['email'],
            trim($destinatario['nome'] . ' ' . $destinatario['cognome']),
            $gruppo,
            $titolo,
            $dettagli,
            false
        );
    }
    foreach (array_diff_key($precedenti, $successivi) as $destinatario) {
        accodaNotificaEvento(
            $pdo,
            $destinatario['email'],
            trim($destinatario['nome'] . ' ' . $destinatario['cognome']),
            $gruppo,
            $titolo,
            $dettagli,
            true
        );
    }
}

switch ($method) {
    case 'GET':
        $idGruppo = gruppoAgendaValido($_GET['id_gruppo'] ?? null);
        $idRuoloGruppo = verificaAccessoAgendaGruppo($pdo, $idUtente, $idGruppo, false, $isAdminSistema);

        if (($_GET['azione'] ?? '') === 'utenti') {
            $stmt = $pdo->prepare(
                "SELECT u.id, u.nome, u.cognome, u.username
                 FROM utenti u
                 JOIN gruppi_utenti gu ON gu.id_utente = u.id AND gu.id_gruppo = :gruppo
                 WHERE u.attivo = 1 AND u.stato = 'attivo'
                   AND u.id <> :id AND u.id_ruolo <> 1
                 ORDER BY u.nome, u.cognome"
            );
            $stmt->execute([':id' => $idUtente, ':gruppo' => $idGruppo]);
            echo json_encode($stmt->fetchAll());
            break;
        }

        $mese = $_GET['mese'] ?? date('Y-m');
        if (!is_string($mese) || !preg_match('/\A\d{4}-\d{2}\z/D', $mese)) {
            http_response_code(400);
            echo json_encode(['error' => 'Il mese deve avere formato AAAA-MM']);
            exit;
        }
        $inizioMese = DateTimeImmutable::createFromFormat('!Y-m-d', $mese . '-01');
        if (!$inizioMese || $inizioMese->format('Y-m') !== $mese) {
            http_response_code(400);
            echo json_encode(['error' => 'Mese non valido']);
            exit;
        }
        $fineMese = $inizioMese->modify('last day of this month')->format('Y-m-d');
        $stmt = $pdo->prepare("
            SELECT e.id, e.id_gruppo, g.titolo AS gruppo_titolo,
                   e.creato_da, e.titolo, e.descrizione, e.tutto_il_giorno,
                   e.data_inizio, e.data_fine, e.ora_inizio, e.ora_fine,
                   e.visibile_a_tutti, e.creato_il, u.nome AS creatore_nome,
                   u.cognome AS creatore_cognome,
                   GROUP_CONCAT(DISTINCT au.id_utente ORDER BY au.id_utente) AS utenti_autorizzati
            FROM agenda_impegni e
            JOIN gruppi g ON g.id = e.id_gruppo
            JOIN utenti u ON u.id = e.creato_da
            LEFT JOIN agenda_impegni_utenti au ON au.id_impegno = e.id
            WHERE e.id_gruppo = :gruppo
              AND e.data_inizio <= :fine_mese
              AND e.data_fine >= :inizio_mese
              AND (
                  e.visibile_a_tutti = 1
                  OR e.creato_da = :creatore
                  OR EXISTS (
                      SELECT 1 FROM agenda_impegni_utenti permesso
                      WHERE permesso.id_impegno = e.id AND permesso.id_utente = :utente
                  )
                  OR :admin_sistema = 1
              )
            GROUP BY e.id, g.titolo, u.nome, u.cognome
            ORDER BY e.data_inizio, e.ora_inizio, e.titolo
        ");
        $stmt->execute([
            ':gruppo' => $idGruppo,
            ':fine_mese' => $fineMese,
            ':inizio_mese' => $inizioMese->format('Y-m-d'),
            ':creatore' => $idUtente,
            ':utente' => $idUtente,
            ':admin_sistema' => (int)$isAdminSistema,
        ]);
        $impegni = $stmt->fetchAll();
        foreach ($impegni as &$impegno) {
            $impegno['id'] = (int)$impegno['id'];
            $impegno['id_gruppo'] = (int)$impegno['id_gruppo'];
            $impegno['creato_da'] = (int)$impegno['creato_da'];
            $impegno['tutto_il_giorno'] = (bool)$impegno['tutto_il_giorno'];
            $impegno['visibile_a_tutti'] = (bool)$impegno['visibile_a_tutti'];
            $impegno['utenti_autorizzati'] = $impegno['utenti_autorizzati'] === null
                ? []
                : array_map('intval', explode(',', $impegno['utenti_autorizzati']));
        }
        unset($impegno);

        if (($isAdminSistema || ruoloGestisceAgenda($pdo, $idRuoloGruppo)) && $impegni !== []) {
            $placeholderImpegni = [];
            $parametriImpegni = [];
            foreach ($impegni as $indice => $impegno) {
                $placeholder = ':impegno_' . $indice;
                $placeholderImpegni[] = $placeholder;
                $parametriImpegni[$placeholder] = $impegno['id'];
            }
            $stmtInvitati = $pdo->prepare(
                "SELECT e.id AS id_impegno, u.id, u.nome, u.cognome
                 FROM agenda_impegni e
                 JOIN utenti u ON (
                     (e.visibile_a_tutti = 1 AND u.attivo = 1 AND u.stato = 'attivo' AND EXISTS (
                         SELECT 1 FROM gruppi_utenti gu
                         WHERE gu.id_gruppo = e.id_gruppo AND gu.id_utente = u.id
                     ))
                     OR (e.visibile_a_tutti = 0 AND EXISTS (
                         SELECT 1 FROM agenda_impegni_utenti au
                         WHERE au.id_impegno = e.id AND au.id_utente = u.id
                     ))
                 )
                 WHERE e.id IN (" . implode(', ', $placeholderImpegni) . ")
                   AND u.id_ruolo <> 1
                   AND EXISTS (
                       SELECT 1 FROM gruppi_utenti gu
                       WHERE gu.id_gruppo = e.id_gruppo AND gu.id_utente = u.id
                   )
                 ORDER BY u.nome, u.cognome"
            );
            $stmtInvitati->execute($parametriImpegni);
            $invitatiPerImpegno = [];
            foreach ($stmtInvitati->fetchAll() as $invitato) {
                $idImpegno = (int)$invitato['id_impegno'];
                $invitatiPerImpegno[$idImpegno][] = [
                    'id' => (int)$invitato['id'],
                    'nome' => $invitato['nome'],
                    'cognome' => $invitato['cognome'],
                ];
            }
            foreach ($impegni as &$impegno) {
                $impegno['utenti_invitati'] = $invitatiPerImpegno[$impegno['id']] ?? [];
            }
            unset($impegno);
        } else {
            foreach ($impegni as &$impegno) {
                unset($impegno['gruppo_titolo']);
                unset($impegno['id_gruppo']);
            }
            unset($impegno);
        }
        echo json_encode($impegni);
        break;

    case 'POST':
        $idGruppo = gruppoAgendaValido($input['id_gruppo'] ?? null);
        verificaAccessoAgendaGruppo($pdo, $idUtente, $idGruppo, true, $isAdminSistema);
        $impegno = preparaImpegno($input, $idUtente, $idGruppo, $pdo);
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("
                INSERT INTO agenda_impegni (
                    id_gruppo, creato_da, titolo, descrizione, tutto_il_giorno, data_inizio, data_fine,
                    ora_inizio, ora_fine, visibile_a_tutti
                ) VALUES (
                    :gruppo, :creato_da, :titolo, :descrizione, :tutto_il_giorno, :data_inizio, :data_fine,
                    :ora_inizio, :ora_fine, :visibile_a_tutti
                )
            ");
            $stmt->execute([
                ':gruppo' => $idGruppo,
                ':creato_da' => $idUtente,
                ':titolo' => $impegno['titolo'],
                ':descrizione' => $impegno['descrizione'],
                ':tutto_il_giorno' => (int)$impegno['tutto_il_giorno'],
                ':data_inizio' => $impegno['data_inizio'],
                ':data_fine' => $impegno['data_fine'],
                ':ora_inizio' => $impegno['ora_inizio'],
                ':ora_fine' => $impegno['ora_fine'],
                ':visibile_a_tutti' => (int)$impegno['visibile_a_tutti'],
            ]);
            $idImpegno = (int)$pdo->lastInsertId();
            sostituisciUtentiAutorizzati($pdo, $idImpegno, $impegno);
            $stmtGruppo = $pdo->prepare('SELECT titolo FROM gruppi WHERE id = :id');
            $stmtGruppo->execute([':id' => $idGruppo]);
            $titoloGruppo = (string)$stmtGruppo->fetchColumn();
            $nuoviDestinatari = destinatariNotificaImpegno(
                $pdo,
                $idGruppo,
                $idUtente,
                $impegno['visibile_a_tutti'],
                $impegno['utenti_autorizzati']
            );
            accodaDeltaNotificheImpegno(
                $pdo,
                [],
                $nuoviDestinatari,
                $titoloGruppo,
                $impegno['titolo'],
                dettagliNotificaImpegno($impegno)
            );
            $pdo->commit();
            http_response_code(201);
            echo json_encode(['message' => 'Impegno creato', 'id' => $idImpegno]);
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        break;

    case 'PUT':
        $idGruppo = gruppoAgendaValido($input['id_gruppo'] ?? null);
        verificaAccessoAgendaGruppo($pdo, $idUtente, $idGruppo, true, $isAdminSistema);
        $idImpegno = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if (!$idImpegno) {
            http_response_code(400);
            echo json_encode(['error' => 'ID impegno non valido']);
            exit;
        }
        $check = $pdo->prepare('SELECT id_gruppo, creato_da FROM agenda_impegni WHERE id = :id');
        $check->execute([':id' => $idImpegno]);
        $recordCheck = $check->fetch();
        if (!$recordCheck || (int)$recordCheck['id_gruppo'] !== $idGruppo) {
            http_response_code(404);
            echo json_encode(['error' => 'Impegno non trovato']);
            exit;
        }

        $impegno = preparaImpegno($input, $idUtente, $idGruppo, $pdo);
        $pdo->beginTransaction();
        try {
            $stmtGruppo = $pdo->prepare('SELECT titolo FROM gruppi WHERE id = :id');
            $stmtGruppo->execute([':id' => $idGruppo]);
            $titoloGruppo = (string)$stmtGruppo->fetchColumn();
            $stmtPrecedenti = $pdo->prepare(
                'SELECT visibile_a_tutti FROM agenda_impegni WHERE id = :id FOR UPDATE'
            );
            $stmtPrecedenti->execute([':id' => $idImpegno]);
            $eraVisibileATutti = (bool)$stmtPrecedenti->fetchColumn();
            $stmtIdsPrecedenti = $pdo->prepare(
                'SELECT id_utente FROM agenda_impegni_utenti WHERE id_impegno = :id'
            );
            $stmtIdsPrecedenti->execute([':id' => $idImpegno]);
            $idsPrecedenti = array_map('intval', array_column($stmtIdsPrecedenti->fetchAll(), 'id_utente'));
            $destinatariPrecedenti = destinatariNotificaImpegno(
                $pdo,
                $idGruppo,
                (int)$recordCheck['creato_da'],
                $eraVisibileATutti,
                $idsPrecedenti
            );
            $stmt = $pdo->prepare("
                UPDATE agenda_impegni
                SET titolo = :titolo, descrizione = :descrizione, tutto_il_giorno = :tutto_il_giorno,
                    data_inizio = :data_inizio, data_fine = :data_fine, ora_inizio = :ora_inizio,
                    ora_fine = :ora_fine, visibile_a_tutti = :visibile_a_tutti
                WHERE id = :id
            ");
            $stmt->execute([
                ':titolo' => $impegno['titolo'],
                ':descrizione' => $impegno['descrizione'],
                ':tutto_il_giorno' => (int)$impegno['tutto_il_giorno'],
                ':data_inizio' => $impegno['data_inizio'],
                ':data_fine' => $impegno['data_fine'],
                ':ora_inizio' => $impegno['ora_inizio'],
                ':ora_fine' => $impegno['ora_fine'],
                ':visibile_a_tutti' => (int)$impegno['visibile_a_tutti'],
                ':id' => $idImpegno,
            ]);
            sostituisciUtentiAutorizzati($pdo, $idImpegno, $impegno);
            $destinatariSuccessivi = destinatariNotificaImpegno(
                $pdo,
                $idGruppo,
                (int)$recordCheck['creato_da'],
                $impegno['visibile_a_tutti'],
                $impegno['utenti_autorizzati']
            );
            accodaDeltaNotificheImpegno(
                $pdo,
                $destinatariPrecedenti,
                $destinatariSuccessivi,
                $titoloGruppo,
                $impegno['titolo'],
                dettagliNotificaImpegno($impegno)
            );
            $pdo->commit();
            echo json_encode(['message' => 'Impegno aggiornato']);
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        break;

    case 'DELETE':
        $idGruppo = gruppoAgendaValido($_GET['id_gruppo'] ?? $input['id_gruppo'] ?? null);
        verificaAccessoAgendaGruppo($pdo, $idUtente, $idGruppo, true, $isAdminSistema);
        $idImpegno = filter_var($_GET['id'] ?? $input['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if (!$idImpegno) {
            http_response_code(400);
            echo json_encode(['error' => 'ID impegno non valido']);
            exit;
        }
        $check = $pdo->prepare('SELECT * FROM agenda_impegni WHERE id = :id');
        $check->execute([':id' => $idImpegno]);
        $impegnoEsistente = $check->fetch();
        if (!$impegnoEsistente || (int)$impegnoEsistente['id_gruppo'] !== $idGruppo) {
            http_response_code(404);
            echo json_encode(['error' => 'Impegno non trovato']);
            exit;
        }
        $pdo->beginTransaction();
        try {
            $stmtIds = $pdo->prepare('SELECT id_utente FROM agenda_impegni_utenti WHERE id_impegno = :id');
            $stmtIds->execute([':id' => $idImpegno]);
            $idsInvitati = array_map('intval', array_column($stmtIds->fetchAll(), 'id_utente'));
            $destinatariPrecedenti = destinatariNotificaImpegno(
                $pdo,
                $idGruppo,
                (int)$impegnoEsistente['creato_da'],
                (bool)$impegnoEsistente['visibile_a_tutti'],
                $idsInvitati
            );
            $stmtGruppo = $pdo->prepare('SELECT titolo FROM gruppi WHERE id = :id');
            $stmtGruppo->execute([':id' => $idGruppo]);
            accodaDeltaNotificheImpegno(
                $pdo,
                $destinatariPrecedenti,
                [],
                (string)$stmtGruppo->fetchColumn(),
                $impegnoEsistente['titolo'],
                dettagliNotificaImpegno($impegnoEsistente)
            );
            $stmt = $pdo->prepare('DELETE FROM agenda_impegni WHERE id = :id');
            $stmt->execute([':id' => $idImpegno]);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        echo json_encode(['message' => 'Impegno eliminato']);
        break;

    default:
        header('Allow: GET, POST, PUT, DELETE, OPTIONS');
        http_response_code(405);
        echo json_encode(['error' => 'Metodo non consentito']);
}
