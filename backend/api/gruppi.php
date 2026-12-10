<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../auth/token.php';
require_once __DIR__ . '/../lib/email.php';

$utenteCorrente = verificaToken();
$idUtente = (int)($utenteCorrente['id'] ?? 0);
$isAdminSistema = (int)($utenteCorrente['id_ruolo'] ?? 0) === 1;
$stmtRuoloUtente = $pdo->prepare('SELECT nome FROM ruoli WHERE id = :id');
$stmtRuoloUtente->execute([':id' => (int)($utenteCorrente['id_ruolo'] ?? 0)]);
$isGestoreGruppi = $stmtRuoloUtente->fetchColumn() === 'gestore_gruppi';
$method = $_SERVER['REQUEST_METHOD'];
$jsonInput = json_decode(file_get_contents('php://input'), true);
$input = is_array($jsonInput) ? $jsonInput : ($method === 'POST' ? $_POST : []);
$azione = $_GET['azione'] ?? $input['azione'] ?? '';
$pdo->exec(
    "UPDATE utenti
     SET stato = 'rifiutato', invito_token_hash = NULL
     WHERE stato = 'in_attesa' AND invito_scade_il <= UTC_TIMESTAMP()"
);

function erroreGruppi(int $status, string $messaggio): never
{
    http_response_code($status);
    echo json_encode(['error' => $messaggio]);
    exit;
}

function verificaAmministratoreApp(bool $isAdminSistema): void
{
    if (!$isAdminSistema) {
        erroreGruppi(403, 'Operazione riservata agli amministratori dell’APP');
    }
}

function idGruppoValido(mixed $value): int
{
    $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false) {
        erroreGruppi(400, 'Identificativo gruppo non valido');
    }
    return $id;
}

function verificaAmministratoreGruppo(PDO $pdo, int $idUtente, int $idGruppo, bool $isAdminSistema): void
{
    $stmtGruppo = $pdo->prepare('SELECT id FROM gruppi WHERE id = :id');
    $stmtGruppo->execute([':id' => $idGruppo]);
    if (!$stmtGruppo->fetchColumn()) {
        erroreGruppi(404, 'Gruppo non trovato');
    }
    if ($isAdminSistema) {
        return;
    }
    $stmt = $pdo->prepare(
        "SELECT 1
         FROM gruppi_utenti gu
         JOIN ruoli r ON r.id = gu.id_ruolo
         WHERE gu.id_gruppo = :gruppo AND gu.id_utente = :utente
           AND (r.id = 1 OR r.nome = 'gestore_gruppi')"
    );
    $stmt->execute([':gruppo' => $idGruppo, ':utente' => $idUtente]);
    if (!$stmt->fetchColumn()) {
        erroreGruppi(403, 'Operazione riservata ai gestori del gruppo');
    }
}

function ruoloGestisceGruppo(PDO $pdo, int $idRuolo): bool
{
    $stmt = $pdo->prepare("SELECT 1 FROM ruoli WHERE id = :ruolo AND (id = 1 OR nome = 'gestore_gruppi')");
    $stmt->execute([':ruolo' => $idRuolo]);
    return (bool)$stmt->fetchColumn();
}

function contaGestoriGruppo(PDO $pdo, int $idGruppo): int
{
    $stmt = $pdo->prepare(
        "SELECT COUNT(*)
         FROM gruppi_utenti gu
         JOIN ruoli r ON r.id = gu.id_ruolo
         WHERE gu.id_gruppo = :gruppo AND (r.id = 1 OR r.nome = 'gestore_gruppi')"
    );
    $stmt->execute([':gruppo' => $idGruppo]);
    return (int)$stmt->fetchColumn();
}

function validaDatiGruppo(array $input): array
{
    $titolo = trim(is_string($input['titolo'] ?? null) ? $input['titolo'] : '');
    $descrizione = trim(is_string($input['descrizione'] ?? null) ? $input['descrizione'] : '');
    $icona = trim(is_string($input['icona'] ?? null) ? $input['icona'] : '');
    $link = trim(is_string($input['link_esterno'] ?? null) ? $input['link_esterno'] : '');

    if ($titolo === '' || mb_strlen($titolo) > 150) {
        erroreGruppi(400, 'Il titolo è obbligatorio e non può superare 150 caratteri');
    }
    if (mb_strlen($descrizione) > 10000 || mb_strlen($icona) > 40) {
        erroreGruppi(400, 'Descrizione o icona non valida');
    }
    if ($link !== '' && (
        filter_var($link, FILTER_VALIDATE_URL) === false
        || !in_array(strtolower((string)parse_url($link, PHP_URL_SCHEME)), ['http', 'https'], true)
        || mb_strlen($link) > 2048
    )) {
        erroreGruppi(400, 'Il link esterno deve essere un URL HTTP o HTTPS valido');
    }

    return [
        'titolo' => $titolo,
        'descrizione' => $descrizione === '' ? null : $descrizione,
        'icona' => $icona === '' ? null : $icona,
        'link_esterno' => $link === '' ? null : $link,
    ];
}

function salvaIconaGruppo(): ?array
{
    $upload = $_FILES['icona'] ?? null;
    if (!is_array($upload) || ($upload['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if (($upload['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        erroreGruppi(400, 'Caricamento dell’icona non riuscito');
    }

    $filePath = $upload['tmp_name'] ?? null;
    $fileSize = $upload['size'] ?? null;
    if (
        !is_string($filePath)
        || !is_uploaded_file($filePath)
        || !is_int($fileSize)
        || $fileSize < 1
        || $fileSize > 2 * 1024 * 1024
    ) {
        erroreGruppi(400, 'L’icona non deve superare 2 MB');
    }

    $mimeType = (new finfo(FILEINFO_MIME_TYPE))->file($filePath);
    $imageDetails = @getimagesize($filePath);
    if (
        !in_array($mimeType, ['image/jpeg', 'image/png'], true)
        || $imageDetails === false
        || $imageDetails['mime'] !== $mimeType
        || $imageDetails[0] !== $imageDetails[1]
    ) {
        erroreGruppi(400, 'Seleziona un’immagine PNG o JPG quadrata e valida');
    }

    $directory = getenv('APP_MEDIA_PATH') ?: '/var/lib/app-media';
    if (!is_dir($directory) && !mkdir($directory, 0755, true) && !is_dir($directory)) {
        erroreGruppi(500, 'Impossibile preparare la cartella delle icone');
    }

    $extension = $mimeType === 'image/png' ? 'png' : 'jpg';
    $filename = bin2hex(random_bytes(16)) . '.' . $extension;
    $path = $directory . '/' . $filename;
    if (!move_uploaded_file($filePath, $path)) {
        erroreGruppi(500, 'Impossibile salvare l’icona caricata');
    }
    if (!chmod($path, 0644)) {
        if (!unlink($path)) {
            error_log('Unable to remove group icon after chmod failure: ' . $path);
        }
        erroreGruppi(500, 'Impossibile impostare i permessi dell’icona');
    }

    return ['filename' => $filename, 'path' => $path];
}

function eliminaIconaGruppo(mixed $filename): void
{
    if (
        !is_string($filename)
        || !preg_match('/\A[a-f0-9]{32}\.(?:png|jpg)\z/D', $filename)
    ) {
        return;
    }

    $path = (getenv('APP_MEDIA_PATH') ?: '/var/lib/app-media') . '/' . $filename;
    if (is_file($path) && !unlink($path)) {
        error_log('Unable to remove replaced group icon: ' . $path);
    }
}

$stmtUtente = $pdo->prepare('SELECT id FROM utenti WHERE id = :id AND attivo = 1');
$stmtUtente->execute([':id' => $idUtente]);
if (!$stmtUtente->fetchColumn()) {
    erroreGruppi(403, 'Account non attivo');
}

switch ($method) {
    case 'GET':
        if ($azione === 'ruoli') {
            verificaAmministratoreApp($isAdminSistema);
            $stmt = $pdo->query('SELECT id, nome, descrizione FROM ruoli WHERE id <> 1 ORDER BY id');
            echo json_encode($stmt->fetchAll());
            break;
        }

        if ($azione === 'verifica_email') {
            $idGruppo = idGruppoValido($_GET['id_gruppo'] ?? null);
            verificaAmministratoreGruppo($pdo, $idUtente, $idGruppo, $isAdminSistema);
            $email = trim(is_string($_GET['email'] ?? null) ? $_GET['email'] : '');
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 150) {
                erroreGruppi(400, 'Indirizzo e-mail non valido');
            }

            $stmt = $pdo->prepare("
                SELECT u.id, u.id_ruolo, u.nome, u.cognome, u.attivo, u.stato,
                       EXISTS (
                           SELECT 1 FROM gruppi_utenti gu
                           WHERE gu.id_gruppo = :gruppo AND gu.id_utente = u.id
                       ) AS gia_membro
                FROM utenti u
                WHERE u.email = :email
                LIMIT 1
            ");
            $stmt->execute([':gruppo' => $idGruppo, ':email' => $email]);
            $utente = $stmt->fetch();
            if (!$utente) {
                echo json_encode(['trovato' => false]);
                break;
            }

            $risultato = [
                'trovato' => true,
                'attivo' => (bool)$utente['attivo'],
                'stato' => $utente['stato'],
                'gia_membro' => (bool)$utente['gia_membro'],
                'amministratore_sistema' => (int)$utente['id_ruolo'] === 1,
                'nome' => $utente['nome'],
                'cognome' => $utente['cognome'],
            ];
            if (
                (bool)$utente['attivo']
                && !(bool)$utente['gia_membro']
                && (int)$utente['id_ruolo'] !== 1
            ) {
                $risultato['id'] = (int)$utente['id'];
            }
            echo json_encode($risultato);
            break;
        }

        if ($azione === 'membri' || $azione === 'utenti_disponibili') {
            $idGruppo = idGruppoValido($_GET['id_gruppo'] ?? null);
            verificaAmministratoreGruppo($pdo, $idUtente, $idGruppo, $isAdminSistema);

            if ($azione === 'membri') {
                if ($isAdminSistema) {
                    $stmt = $pdo->prepare("
                        SELECT u.id, u.username, u.email, u.nome, u.cognome, u.stato, gu.id_ruolo,
                               r.nome AS ruolo_nome, r.descrizione AS ruolo_descrizione,
                               rg.descrizione AS ruolo_globale_descrizione
                        FROM gruppi_utenti gu
                        JOIN utenti u ON u.id = gu.id_utente
                        JOIN ruoli r ON r.id = gu.id_ruolo
                        JOIN ruoli rg ON rg.id = u.id_ruolo
                        WHERE gu.id_gruppo = :gruppo AND u.id_ruolo <> 1
                        ORDER BY gu.id_ruolo ASC, u.nome, u.cognome
                    ");
                } else {
                    $stmt = $pdo->prepare("
                        SELECT u.id, u.email, u.nome, u.cognome, u.stato,
                               r.nome AS ruolo_nome, r.descrizione AS ruolo_descrizione
                        FROM gruppi_utenti gu
                        JOIN utenti u ON u.id = gu.id_utente
                        JOIN ruoli r ON r.id = gu.id_ruolo
                        WHERE gu.id_gruppo = :gruppo AND u.id_ruolo <> 1
                        ORDER BY u.nome, u.cognome
                    ");
                }
            } else {
                $stmt = $pdo->prepare("
                    SELECT u.id, u.username, u.email, u.nome, u.cognome
                    FROM utenti u
                    WHERE u.attivo = 1 AND u.stato = 'attivo' AND u.id_ruolo <> 1
                      AND NOT EXISTS (
                          SELECT 1 FROM gruppi_utenti gu
                          WHERE gu.id_gruppo = :gruppo AND gu.id_utente = u.id
                      )
                    ORDER BY u.nome, u.cognome
                ");
            }
            $stmt->execute([':gruppo' => $idGruppo]);
            echo json_encode($stmt->fetchAll());
            break;
        }

        if (isset($_GET['id'])) {
            $idGruppo = idGruppoValido($_GET['id']);
            $stmt = $pdo->prepare("
                SELECT g.id, g.titolo, g.descrizione, g.icona, g.link_esterno,
                       gu.id_ruolo, r.nome AS ruolo_nome, r.descrizione AS ruolo_descrizione
                FROM gruppi g
                LEFT JOIN gruppi_utenti gu
                  ON gu.id_gruppo = g.id AND gu.id_utente = :utente AND :admin_sistema = 0
                LEFT JOIN ruoli r ON r.id = gu.id_ruolo
                WHERE g.id = :gruppo
            ");
            $stmt->execute([
                ':utente' => $idUtente,
                ':admin_sistema' => (int)$isAdminSistema,
                ':gruppo' => $idGruppo,
            ]);
            $gruppo = $stmt->fetch();
            if (!$gruppo) {
                erroreGruppi(404, 'Gruppo non trovato');
            }
            if (!$isAdminSistema && $gruppo['id_ruolo'] === null) {
                erroreGruppi(403, 'Non fai parte di questo gruppo');
            }
            echo json_encode($gruppo);
            break;
        }

        $sql = "
            SELECT g.id, g.titolo, g.descrizione, g.icona, g.link_esterno,
                   gu.id_ruolo, r.nome AS ruolo_nome, r.descrizione AS ruolo_descrizione
            FROM gruppi g
            LEFT JOIN gruppi_utenti gu
              ON gu.id_gruppo = g.id AND gu.id_utente = :utente AND :admin_sistema = 0
            LEFT JOIN ruoli r ON r.id = gu.id_ruolo
        ";
        if (!$isAdminSistema) {
            $sql .= ' WHERE gu.id_utente IS NOT NULL';
        }
        $sql .= ' ORDER BY g.titolo, g.id';
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':utente' => $idUtente,
            ':admin_sistema' => (int)$isAdminSistema,
        ]);
        echo json_encode($stmt->fetchAll());
        break;

    case 'POST':
        if ($azione === 'salva_gruppo') {
            $idGruppo = null;
            if (isset($input['id']) && $input['id'] !== '') {
                $idGruppo = idGruppoValido($input['id']);
                verificaAmministratoreGruppo($pdo, $idUtente, $idGruppo, $isAdminSistema);
            } elseif (!$isAdminSistema && !$isGestoreGruppi) {
                erroreGruppi(403, 'Creare un gruppo è riservato agli amministratori di sistema e ai gestori dei gruppi');
            }

            $nuovoGruppo = $idGruppo === null;
            $gruppo = validaDatiGruppo($input);
            $iconaPrecedente = null;
            if ($idGruppo !== null) {
                $stmt = $pdo->prepare('SELECT icona FROM gruppi WHERE id = :id');
                $stmt->execute([':id' => $idGruppo]);
                $iconaPrecedente = $stmt->fetchColumn();
            }

            $iconaCaricata = salvaIconaGruppo();
            $icona = $iconaCaricata['filename']
                ?? ((($input['rimuovi_icona'] ?? '') === '1') ? null : $iconaPrecedente);

            try {
                $pdo->beginTransaction();
                if ($idGruppo === null) {
                    $stmt = $pdo->prepare(
                        'INSERT INTO gruppi (titolo, descrizione, icona, link_esterno) VALUES (:titolo, :descrizione, :icona, :link)'
                    );
                    $stmt->execute([
                        ':titolo' => $gruppo['titolo'],
                        ':descrizione' => $gruppo['descrizione'],
                        ':icona' => $icona,
                        ':link' => $gruppo['link_esterno'],
                    ]);
                    $idGruppo = (int)$pdo->lastInsertId();
                    if (!$isAdminSistema) {
                        $stmt = $pdo->prepare(
                            'INSERT INTO gruppi_utenti (id_gruppo, id_utente, id_ruolo) VALUES (:gruppo, :utente, :ruolo)'
                        );
                        $stmt->execute([
                            ':gruppo' => $idGruppo,
                            ':utente' => $idUtente,
                            ':ruolo' => (int)$utenteCorrente['id_ruolo'],
                        ]);
                    }
                } else {
                    $stmt = $pdo->prepare(
                        'UPDATE gruppi SET titolo = :titolo, descrizione = :descrizione, icona = :icona, link_esterno = :link WHERE id = :id'
                    );
                    $stmt->execute([
                        ':titolo' => $gruppo['titolo'],
                        ':descrizione' => $gruppo['descrizione'],
                        ':icona' => $icona,
                        ':link' => $gruppo['link_esterno'],
                        ':id' => $idGruppo,
                    ]);
                }
                $pdo->commit();
            } catch (Throwable $error) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                if ($iconaCaricata !== null && is_file($iconaCaricata['path']) && !unlink($iconaCaricata['path'])) {
                    error_log('Unable to remove unsaved group icon: ' . $iconaCaricata['path']);
                }
                throw $error;
            }

            if ($iconaPrecedente !== $icona) {
                eliminaIconaGruppo($iconaPrecedente);
            }
            http_response_code($nuovoGruppo ? 201 : 200);
            echo json_encode(['message' => 'Gruppo salvato', 'id' => $idGruppo, 'icona' => $icona]);
            break;
        }

        if ($azione === 'rinvia_conferma') {
            $idGruppo = idGruppoValido($input['id_gruppo'] ?? null);
            $idUtenteInvitato = filter_var(
                $input['id_utente'] ?? null,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );
            if ($idUtenteInvitato === false) {
                erroreGruppi(400, 'Identificativo utente non valido');
            }
            verificaAmministratoreGruppo($pdo, $idUtente, $idGruppo, $isAdminSistema);
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare(
                    "SELECT u.email, u.nome, u.cognome, u.stato
                     FROM gruppi_utenti gu
                     JOIN utenti u ON u.id = gu.id_utente
                     WHERE gu.id_gruppo = :gruppo AND gu.id_utente = :utente
                     FOR UPDATE"
                );
                $stmt->execute([':gruppo' => $idGruppo, ':utente' => $idUtenteInvitato]);
                $utenteInvitato = $stmt->fetch();
                if (
                    !$utenteInvitato
                    || !in_array($utenteInvitato['stato'], ['in_attesa', 'rifiutato'], true)
                ) {
                    $pdo->rollBack();
                    erroreGruppi(409, 'È possibile inviare un nuovo invito solo a un account in attesa o rifiutato');
                }
                accodaConfermaAccount(
                    $pdo,
                    $idUtenteInvitato,
                    $utenteInvitato['email'],
                    $utenteInvitato['nome'],
                    $utenteInvitato['cognome']
                );
                $pdo->commit();
                echo json_encode(['message' => 'Nuovo invito di conferma accodato']);
            } catch (Throwable $errore) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $errore;
            }
            break;
        }

        if ($azione === 'membro') {
            $idGruppo = idGruppoValido($input['id_gruppo'] ?? null);
            verificaAmministratoreGruppo($pdo, $idUtente, $idGruppo, $isAdminSistema);
            $idRuoloGruppo = $isAdminSistema
                ? filter_var($input['id_ruolo'] ?? 2, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])
                : 2;
            $ruoloCheck = $pdo->prepare('SELECT id FROM ruoli WHERE id = :id AND id <> 1');
            $ruoloCheck->execute([':id' => $idRuoloGruppo]);
            if (!$idRuoloGruppo || !$ruoloCheck->fetchColumn()) {
                erroreGruppi(400, 'Seleziona un ruolo di gruppo valido');
            }

            $idUtenteGruppo = filter_var(
                $input['id_utente'] ?? null,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );
            $nuovoUtente = null;
            if (array_key_exists('id_utente', $input)) {
                if ($idUtenteGruppo === false) {
                    erroreGruppi(400, 'Identificativo utente non valido');
                }
            } else {
                $username = trim(is_string($input['username'] ?? null) ? $input['username'] : '');
                $email = trim(is_string($input['email'] ?? null) ? $input['email'] : '');
                $nome = trim(is_string($input['nome'] ?? null) ? $input['nome'] : '');
                $cognome = trim(is_string($input['cognome'] ?? null) ? $input['cognome'] : '');
                $password = $input['password'] ?? null;
                if (
                    $username === '' || mb_strlen($username) > 50
                    || !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 150
                    || $nome === '' || mb_strlen($nome) > 100
                    || $cognome === '' || mb_strlen($cognome) > 100
                    || !is_string($password) || strlen($password) < 8
                ) {
                    erroreGruppi(400, 'Compila i dati dell’account e usa una password di almeno 8 caratteri');
                }
                $nuovoUtente = [
                    'username' => $username,
                    'email' => $email,
                    'nome' => $nome,
                    'cognome' => $cognome,
                    'password' => $password,
                ];
            }

            $pdo->beginTransaction();
            try {
                if ($nuovoUtente !== null) {
                    $stmt = $pdo->prepare("
                        INSERT INTO utenti (username, password, email, nome, cognome, id_ruolo, attivo, stato)
                        VALUES (:username, :password, :email, :nome, :cognome, 2, 0, 'in_attesa')
                    ");
                    $stmt->execute([
                        ':username' => $nuovoUtente['username'],
                        ':password' => password_hash($nuovoUtente['password'], PASSWORD_DEFAULT),
                        ':email' => $nuovoUtente['email'],
                        ':nome' => $nuovoUtente['nome'],
                        ':cognome' => $nuovoUtente['cognome'],
                    ]);
                    $idUtenteGruppo = (int)$pdo->lastInsertId();
                    accodaConfermaAccount(
                        $pdo,
                        $idUtenteGruppo,
                        $nuovoUtente['email'],
                        $nuovoUtente['nome'],
                        $nuovoUtente['cognome']
                    );
                } else {
                    $stmtAttivo = $pdo->prepare(
                        "SELECT id_ruolo FROM utenti WHERE id = :id AND attivo = 1 AND stato = 'attivo'"
                    );
                    $stmtAttivo->execute([':id' => $idUtenteGruppo]);
                    $ruoloGlobale = $stmtAttivo->fetchColumn();
                    if ($ruoloGlobale === false) {
                        erroreGruppi(400, 'L’utente selezionato non esiste o non è attivo');
                    }
                    if ((int)$ruoloGlobale === 1) {
                        erroreGruppi(400, 'Gli amministratori di sistema non possono essere aggiunti ai gruppi');
                    }
                }

                $stmt = $pdo->prepare(
                    'INSERT INTO gruppi_utenti (id_gruppo, id_utente, id_ruolo) VALUES (:gruppo, :utente, :ruolo)'
                );
                $stmt->execute([
                    ':gruppo' => $idGruppo,
                    ':utente' => $idUtenteGruppo,
                    ':ruolo' => $idRuoloGruppo,
                ]);
                $pdo->commit();
                http_response_code($nuovoUtente === null ? 200 : 201);
                echo json_encode([
                    'message' => $nuovoUtente === null
                        ? 'Utente assegnato al gruppo'
                        : 'Account creato e aggiunto al gruppo; invito di conferma accodato',
                    'id_utente' => $idUtenteGruppo,
                ]);
            } catch (PDOException $error) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                if ((string)$error->getCode() === '23000') {
                    erroreGruppi(409, 'Username o email già esistenti, oppure utente già presente nel gruppo');
                }
                throw $error;
            } catch (RuntimeException $error) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                erroreGruppi(500, $error->getMessage());
            } catch (Throwable $error) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $error;
            }
            break;
        }

        if (!$isAdminSistema && !$isGestoreGruppi) {
            erroreGruppi(403, 'Creare un gruppo è riservato agli amministratori di sistema e ai gestori dei gruppi');
        }
        $gruppo = validaDatiGruppo($input);
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO gruppi (titolo, descrizione, icona, link_esterno) VALUES (:titolo, :descrizione, :icona, :link)'
            );
            $stmt->execute([
                ':titolo' => $gruppo['titolo'],
                ':descrizione' => $gruppo['descrizione'],
                ':icona' => $gruppo['icona'],
                ':link' => $gruppo['link_esterno'],
            ]);
            $idGruppo = (int)$pdo->lastInsertId();
            if (!$isAdminSistema) {
                $stmt = $pdo->prepare(
                    'INSERT INTO gruppi_utenti (id_gruppo, id_utente, id_ruolo) VALUES (:gruppo, :utente, :ruolo)'
                );
                $stmt->execute([
                    ':gruppo' => $idGruppo,
                    ':utente' => $idUtente,
                    ':ruolo' => (int)$utenteCorrente['id_ruolo'],
                ]);
            }
            $pdo->commit();
            http_response_code(201);
            echo json_encode(['message' => 'Gruppo creato', 'id' => $idGruppo]);
        } catch (PDOException $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ((string)$error->getCode() === '23000') {
                erroreGruppi(409, 'Identificativo gruppo già utilizzato');
            }
            throw $error;
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        break;

    case 'PUT':
        if ($azione === 'membro') {
            verificaAmministratoreApp($isAdminSistema);
            $idGruppo = idGruppoValido($input['id_gruppo'] ?? null);
            verificaAmministratoreGruppo($pdo, $idUtente, $idGruppo, $isAdminSistema);
            $idUtenteGruppo = filter_var($input['id_utente'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $idRuolo = filter_var($input['id_ruolo'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            if ($idUtenteGruppo === false || $idRuolo === false) {
                erroreGruppi(400, 'Utente o ruolo non valido');
            }
            $ruoloCheck = $pdo->prepare('SELECT id FROM ruoli WHERE id = :id AND id <> 1');
            $ruoloCheck->execute([':id' => $idRuolo]);
            if (!$ruoloCheck->fetchColumn()) {
                erroreGruppi(400, 'Seleziona un ruolo disponibile');
            }

            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare('SELECT id FROM gruppi WHERE id = :gruppo FOR UPDATE');
                $stmt->execute([':gruppo' => $idGruppo]);
                if (!$stmt->fetchColumn()) {
                    $pdo->rollBack();
                    erroreGruppi(404, 'Gruppo non trovato');
                }
                $stmt = $pdo->prepare('SELECT id_ruolo FROM gruppi_utenti WHERE id_gruppo = :gruppo AND id_utente = :utente FOR UPDATE');
                $stmt->execute([':gruppo' => $idGruppo, ':utente' => $idUtenteGruppo]);
                $ruoloAttuale = $stmt->fetchColumn();
                if ($ruoloAttuale === false) {
                    $pdo->rollBack();
                    erroreGruppi(404, 'Utente non presente nel gruppo');
                }
                if (
                    ruoloGestisceGruppo($pdo, (int)$ruoloAttuale)
                    && !ruoloGestisceGruppo($pdo, (int)$idRuolo)
                    && contaGestoriGruppo($pdo, $idGruppo) <= 1
                ) {
                    $pdo->rollBack();
                    erroreGruppi(400, 'Il gruppo deve mantenere almeno un gestore');
                }
                $stmt = $pdo->prepare('UPDATE gruppi_utenti SET id_ruolo = :ruolo WHERE id_gruppo = :gruppo AND id_utente = :utente');
                $stmt->execute([':ruolo' => $idRuolo, ':gruppo' => $idGruppo, ':utente' => $idUtenteGruppo]);
                $pdo->commit();
                echo json_encode(['message' => 'Ruolo del gruppo aggiornato']);
            } catch (Throwable $error) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $error;
            }
            break;
        }

        $idGruppo = idGruppoValido($input['id'] ?? null);
        verificaAmministratoreGruppo($pdo, $idUtente, $idGruppo, $isAdminSistema);
        $gruppo = validaDatiGruppo($input);
        $sqlAggiornamento = 'UPDATE gruppi SET titolo = :titolo, descrizione = :descrizione, link_esterno = :link';
        $parametriAggiornamento = [
            ':titolo' => $gruppo['titolo'],
            ':descrizione' => $gruppo['descrizione'],
            ':link' => $gruppo['link_esterno'],
            ':id' => $idGruppo,
        ];
        if (array_key_exists('icona', $input)) {
            $sqlAggiornamento .= ', icona = :icona';
            $parametriAggiornamento[':icona'] = $gruppo['icona'];
        }
        $stmt = $pdo->prepare($sqlAggiornamento . ' WHERE id = :id');
        $stmt->execute($parametriAggiornamento);
        echo json_encode(['message' => 'Gruppo aggiornato']);
        break;

    case 'DELETE':
        $idGruppo = idGruppoValido($_GET['id_gruppo'] ?? $input['id_gruppo'] ?? null);
        $idUtenteGruppo = filter_var(
            $_GET['id_utente'] ?? $input['id_utente'] ?? null,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        );
        if ($idUtenteGruppo === false) {
            erroreGruppi(400, 'Identificativo utente non valido');
        }
        verificaAmministratoreGruppo($pdo, $idUtente, $idGruppo, $isAdminSistema);
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT id FROM gruppi WHERE id = :gruppo FOR UPDATE');
            $stmt->execute([':gruppo' => $idGruppo]);
            if (!$stmt->fetchColumn()) {
                $pdo->rollBack();
                erroreGruppi(404, 'Gruppo non trovato');
            }
            $stmt = $pdo->prepare('SELECT id_ruolo FROM gruppi_utenti WHERE id_gruppo = :gruppo AND id_utente = :utente FOR UPDATE');
            $stmt->execute([':gruppo' => $idGruppo, ':utente' => $idUtenteGruppo]);
            $ruoloRimosso = $stmt->fetchColumn();
            if ($ruoloRimosso === false) {
                $pdo->rollBack();
                erroreGruppi(404, 'Utente non presente nel gruppo');
            }
            if (
                ruoloGestisceGruppo($pdo, (int)$ruoloRimosso)
                && contaGestoriGruppo($pdo, $idGruppo) <= 1
            ) {
                $pdo->rollBack();
                erroreGruppi(400, 'Assegna prima un altro gestore del gruppo');
            }
            $stmt = $pdo->prepare(
                'DELETE au
                 FROM agenda_impegni_utenti au
                 JOIN agenda_impegni e ON e.id = au.id_impegno
                 WHERE e.id_gruppo = :gruppo AND au.id_utente = :utente'
            );
            $stmt->execute([':gruppo' => $idGruppo, ':utente' => $idUtenteGruppo]);
            $stmt = $pdo->prepare('DELETE FROM gruppi_utenti WHERE id_gruppo = :gruppo AND id_utente = :utente');
            $stmt->execute([':gruppo' => $idGruppo, ':utente' => $idUtenteGruppo]);
            $pdo->commit();
            echo json_encode(['message' => 'Utente rimosso dal gruppo']);
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        break;

    default:
        header('Allow: GET, POST, PUT, DELETE, OPTIONS');
        erroreGruppi(405, 'Metodo non consentito');
}
