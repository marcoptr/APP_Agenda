<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../auth/token.php';

$adminCorrente = verificaAdmin();
$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true) ?? [];

switch ($method) {
    case 'GET':
        $stmt = $pdo->query("
            SELECT u.id, u.username, u.email, u.nome, u.cognome, u.id_ruolo, r.nome AS ruolo_nome, r.descrizione AS ruolo_descrizione, u.attivo, u.creato_il, u.modificato_il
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
        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';
        $email    = trim($input['email'] ?? '');
        $nome     = trim($input['nome'] ?? '');
        $cognome  = trim($input['cognome'] ?? '');
        $id_ruolo = (int)($input['id_ruolo'] ?? 0);
        $attivo   = isset($input['attivo']) ? (int)(bool)$input['attivo'] : 1;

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
            $stmt = $pdo->prepare("
                INSERT INTO utenti (username, password, email, nome, cognome, id_ruolo, attivo)
                VALUES (:username, :password, :email, :nome, :cognome, :id_ruolo, :attivo)
            ");
            $stmt->execute([
                ':username' => $username,
                ':password' => password_hash($password, PASSWORD_DEFAULT),
                ':email'    => $email,
                ':nome'     => $nome,
                ':cognome'  => $cognome,
                ':id_ruolo' => $id_ruolo,
                ':attivo'   => $attivo
            ]);
            http_response_code(201);
            echo json_encode(['message' => 'Utente creato', 'id' => $pdo->lastInsertId()]);
        } catch (PDOException $e) {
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
        $attivo   = isset($input['attivo']) ? (int)(bool)$input['attivo'] : 1;
        $nuovaPassword = $input['password'] ?? '';

        try {
            if (!empty($nuovaPassword)) {
                $stmt = $pdo->prepare("
                    UPDATE utenti 
                    SET username = :username, password = :password, email = :email, nome = :nome, cognome = :cognome, id_ruolo = :id_ruolo, attivo = :attivo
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
                    ':id'       => $id
                ]);
            } else {
                $stmt = $pdo->prepare("
                    UPDATE utenti 
                    SET username = :username, email = :email, nome = :nome, cognome = :cognome, id_ruolo = :id_ruolo, attivo = :attivo
                    WHERE id = :id
                ");
                $stmt->execute([
                    ':username' => $username,
                    ':email'    => $email,
                    ':nome'     => $nome,
                    ':cognome'  => $cognome,
                    ':id_ruolo' => $id_ruolo,
                    ':attivo'   => $attivo,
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

