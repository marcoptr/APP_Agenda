<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../auth/token.php';
require_once __DIR__ . '/../lib/email.php';

$adminCorrente = verificaAdmin();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true) ?? [];

switch ($method) {
    case 'GET':
        $pdo->exec(
            "UPDATE utenti
             SET stato = 'rifiutato', invito_token_hash = NULL
             WHERE stato = 'in_attesa' AND invito_scade_il <= UTC_TIMESTAMP()"
        );
        if (($_GET['azione'] ?? '') === 'verifica_email') {
            $email = trim(is_string($_GET['email'] ?? null) ? $_GET['email'] : '');
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 150) {
                http_response_code(400);
                echo json_encode(['error' => 'Indirizzo e-mail non valido']);
                exit;
            }
            $stmt = $pdo->prepare(
                'SELECT nome, cognome FROM utenti WHERE email = :email LIMIT 1'
            );
            $stmt->execute([':email' => $email]);
            $utenteEsistente = $stmt->fetch();
            echo json_encode($utenteEsistente
                ? [
                    'trovato' => true,
                    'nome' => $utenteEsistente['nome'],
                    'cognome' => $utenteEsistente['cognome'],
                ]
                : ['trovato' => false]);
            break;
        }

        $stmt = $pdo->query("
            SELECT u.id, u.username, u.email, u.nome, u.cognome, u.id_ruolo,
                   r.nome AS ruolo_nome, r.descrizione AS ruolo_descrizione, u.attivo, u.stato,
                   u.creato_il, u.modificato_il
            FROM utenti u
            JOIN ruoli r ON u.id_ruolo = r.id
            ORDER BY u.id ASC
        ");
        $utenti = $stmt->fetchAll();
        foreach ($utenti as &$u) {
            $u['attivo'] = (bool)$u['attivo'];
        }
        echo json_encode($utenti);
        break;

    case 'POST':
        if (($_GET['azione'] ?? '') === 'rinvia_conferma') {
            $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            if ($id === false) {
                http_response_code(400);
                echo json_encode(['error' => 'ID utente non valido']);
                exit;
            }
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare(
                    "SELECT email, nome, cognome, stato
                     FROM utenti WHERE id = :id FOR UPDATE"
                );
                $stmt->execute([':id' => $id]);
                $utente = $stmt->fetch();
                if (!$utente || !in_array($utente['stato'], ['in_attesa', 'rifiutato'], true)) {
                    $pdo->rollBack();
                    http_response_code(409);
                    echo json_encode(['error' => 'È possibile inviare un nuovo invito solo a un account in attesa o rifiutato']);
                    exit;
                }
                accodaConfermaAccount($pdo, (int)$id, $utente['email'], $utente['nome'], $utente['cognome']);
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

        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';
        $email    = trim($input['email'] ?? '');
        $nome     = trim($input['nome'] ?? '');
        $cognome  = trim($input['cognome'] ?? '');
        $id_ruolo = (int)($input['id_ruolo'] ?? 0);
        if (empty($username) || empty($password) || empty($email) || empty($nome) || empty($cognome)) {
            http_response_code(400);
            echo json_encode(['error' => 'Tutti i campi obbligatori devono essere compilati']);
            exit;
        }

        $ruoloCheck = $pdo->prepare('SELECT id FROM ruoli WHERE id = :id');
        $ruoloCheck->execute([':id' => $id_ruolo]);
        if (!$ruoloCheck->fetchColumn()) {
            http_response_code(400);
            echo json_encode(['error' => 'Seleziona un ruolo valido']);
            exit;
        }

        try {
            $pdo->beginTransaction();
            $stmt = $pdo->prepare("
                INSERT INTO utenti (username, password, email, nome, cognome, id_ruolo, attivo, stato)
                VALUES (:username, :password, :email, :nome, :cognome, :id_ruolo, 0, 'in_attesa')
            ");
            $stmt->execute([
                ':username' => $username,
                ':password' => password_hash($password, PASSWORD_DEFAULT),
                ':email'    => $email,
                ':nome'     => $nome,
                ':cognome'  => $cognome,
                ':id_ruolo' => $id_ruolo,
            ]);
            $idUtente = (int)$pdo->lastInsertId();
            accodaConfermaAccount($pdo, $idUtente, $email, $nome, $cognome);
            $pdo->commit();
            http_response_code(201);
            echo json_encode(['message' => 'Utente creato; invito di conferma accodato', 'id' => $idUtente]);
        } catch (PDOException $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ((string)$e->getCode() !== '23000') {
                throw $e;
            }
            http_response_code(409);
            $stmtEmail = $pdo->prepare('SELECT nome, cognome FROM utenti WHERE email = :email LIMIT 1');
            $stmtEmail->execute([':email' => $email]);
            $utenteEsistente = $stmtEmail->fetch();
            if ($utenteEsistente) {
                echo json_encode([
                    'error' => 'E-mail già presente nel sistema',
                    'utente_esistente' => [
                        'nome' => $utenteEsistente['nome'],
                        'cognome' => $utenteEsistente['cognome'],
                    ],
                ]);
            } else {
                echo json_encode(['error' => 'Username già esistente']);
            }
        } catch (RuntimeException $errore) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            http_response_code(500);
            echo json_encode(['error' => $errore->getMessage()]);
        } catch (Throwable $errore) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $errore;
        }
        break;

    case 'PUT':
        $id = (int)($input['id'] ?? 0);
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID utente mancante']);
            exit;
        }

        $id_ruolo = (int)($input['id_ruolo'] ?? 0);
        $ruoloCheck = $pdo->prepare('SELECT id FROM ruoli WHERE id = :id');
        $ruoloCheck->execute([':id' => $id_ruolo]);
        if (!$ruoloCheck->fetchColumn()) {
            http_response_code(400);
            echo json_encode(['error' => 'Seleziona un ruolo valido']);
            exit;
        }

        $username = trim($input['username'] ?? '');
        $email    = trim($input['email'] ?? '');
        $nome     = trim($input['nome'] ?? '');
        $cognome  = trim($input['cognome'] ?? '');
        $statoRichiesto = $input['stato'] ?? null;
        if (!in_array($statoRichiesto, ['attivo', 'disattivo', 'in_attesa', 'rifiutato'], true)) {
            $statoRichiesto = isset($input['attivo']) && (bool)$input['attivo']
                ? 'attivo'
                : 'disattivo';
        }
        $stato = $statoRichiesto;
        $attivo = $stato === 'attivo' ? 1 : 0;
        $campiInvito = in_array($stato, ['attivo', 'disattivo'], true)
            ? ', invito_token_hash = NULL, invito_scade_il = NULL'
            : '';
        $nuovaPassword = $input['password'] ?? '';

        try {
            if (!empty($nuovaPassword)) {
                $stmt = $pdo->prepare("
                    UPDATE utenti 
                    SET username = :username, password = :password, email = :email, nome = :nome, cognome = :cognome,
                    id_ruolo = :id_ruolo, attivo = :attivo, stato = :stato$campiInvito
                    WHERE id = :id
                ");
                $stmt->execute([
                    ':username' => $username,
                    ':password' => password_hash($nuovaPassword, PASSWORD_DEFAULT),
                    ':email'    => $email,
                    ':nome'     => $nome,
                    ':cognome'  => $cognome,
                    ':id_ruolo' => $id_ruolo,
                    ':attivo'   => $attivo,
                    ':stato'    => $stato,
                    ':id'       => $id
                ]);
            } else {
                $stmt = $pdo->prepare("
                    UPDATE utenti 
                    SET username = :username, email = :email, nome = :nome, cognome = :cognome,
                    id_ruolo = :id_ruolo, attivo = :attivo, stato = :stato$campiInvito
                    WHERE id = :id
                ");
                $stmt->execute([
                    ':username' => $username,
                    ':email'    => $email,
                    ':nome'     => $nome,
                    ':cognome'  => $cognome,
                    ':id_ruolo' => $id_ruolo,
                    ':attivo'   => $attivo,
                    ':stato'    => $stato,
                    ':id'       => $id
                ]);
            }
            $stmtRuolo = $pdo->prepare('SELECT nome, descrizione FROM ruoli WHERE id = :id');
            $stmtRuolo->execute([':id' => $id_ruolo]);
            $ruolo = $stmtRuolo->fetch();
            echo json_encode([
                'message' => 'Utente aggiornato',
                'ruolo_nome' => $ruolo['nome'],
                'ruolo_descrizione' => $ruolo['descrizione'],
            ]);
        } catch (PDOException $e) {
            http_response_code(409);
            echo json_encode(['error' => 'Errore aggiornamento: username o email duplicati']);
        }
        break;

    case 'DELETE':
        $id = (int)($_GET['id'] ?? $input['id'] ?? 0);
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID utente mancante']);
            exit;
        }
        if ($id === (int)$adminCorrente['id']) {
            http_response_code(400);
            echo json_encode(['error' => 'Non puoi eliminare il tuo stesso account amministratore']);
            exit;
        }

        $stmt = $pdo->prepare("DELETE FROM utenti WHERE id = :id");
        $stmt->execute([':id' => $id]);
        echo json_encode(['message' => 'Utente eliminato']);
        break;

    default:
        http_response_code(405);
        echo json_encode(['error' => 'Metodo non consentito']);
}

