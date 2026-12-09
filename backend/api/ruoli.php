<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../auth/token.php';

verificaAdmin();

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);
$input = is_array($input) ? $input : [];

function validaDatiRuolo(array $input): array
{
    $nome = trim((string)($input['nome'] ?? ''));
    $descrizione = trim((string)($input['descrizione'] ?? ''));

    if (!preg_match('/\A[A-Za-z][A-Za-z0-9_-]{0,49}\z/D', $nome)) {
        http_response_code(400);
        echo json_encode(['error' => 'Il codice ruolo deve iniziare con una lettera e contenere solo lettere, numeri, trattini o underscore']);
        exit;
    }

    if (!preg_match('/\A[^\x00-\x1F\x7F]{1,100}\z/u', $descrizione)) {
        http_response_code(400);
        echo json_encode(['error' => 'Inserisci una descrizione valida di massimo 100 caratteri']);
        exit;
    }

    return [$nome, $descrizione];
}

switch ($method) {
    case 'GET':
        $stmt = $pdo->query("
            SELECT r.id, r.nome, r.descrizione, COUNT(u.id) AS utenti_assegnati
            FROM ruoli r
            LEFT JOIN utenti u ON u.id_ruolo = r.id
            GROUP BY r.id, r.nome, r.descrizione
            ORDER BY r.id
        ");
        $ruoli = $stmt->fetchAll();
        foreach ($ruoli as &$ruolo) {
            $ruolo['id'] = (int)$ruolo['id'];
            $ruolo['utenti_assegnati'] = (int)$ruolo['utenti_assegnati'];
        }
        echo json_encode($ruoli);
        break;

    case 'POST':
        [$nome, $descrizione] = validaDatiRuolo($input);
        try {
            $stmt = $pdo->prepare('INSERT INTO ruoli (nome, descrizione) VALUES (:nome, :descrizione)');
            $stmt->execute([':nome' => $nome, ':descrizione' => $descrizione]);
            http_response_code(201);
            echo json_encode(['message' => 'Ruolo creato', 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $error) {
            if ($error->getCode() !== '23000') {
                throw $error;
            }
            http_response_code(409);
            echo json_encode(['error' => 'Esiste già un ruolo con questo codice']);
        }
        break;

    case 'PUT':
        $id = (int)($input['id'] ?? 0);
        if ($id < 1) {
            http_response_code(400);
            echo json_encode(['error' => 'ID ruolo non valido']);
            exit;
        }
        [$nome, $descrizione] = validaDatiRuolo($input);

        $check = $pdo->prepare('SELECT id FROM ruoli WHERE id = :id');
        $check->execute([':id' => $id]);
        if (!$check->fetchColumn()) {
            http_response_code(404);
            echo json_encode(['error' => 'Ruolo non trovato']);
            exit;
        }

        $check = $pdo->prepare('SELECT nome FROM ruoli WHERE id = :id');
        $check->execute([':id' => $id]);
        if ($check->fetchColumn() === 'gestore_gruppi' && $nome !== 'gestore_gruppi') {
            http_response_code(400);
            echo json_encode(['error' => 'Il codice del ruolo Gestore gruppi non può essere modificato']);
            exit;
        }

        try {
            $stmt = $pdo->prepare('UPDATE ruoli SET nome = :nome, descrizione = :descrizione WHERE id = :id');
            $stmt->execute([':nome' => $nome, ':descrizione' => $descrizione, ':id' => $id]);
            echo json_encode(['message' => 'Ruolo aggiornato']);
        } catch (PDOException $error) {
            if ($error->getCode() !== '23000') {
                throw $error;
            }
            http_response_code(409);
            echo json_encode(['error' => 'Esiste già un ruolo con questo codice']);
        }
        break;

    case 'DELETE':
        $id = (int)($_GET['id'] ?? $input['id'] ?? 0);
        if ($id < 1) {
            http_response_code(400);
            echo json_encode(['error' => 'ID ruolo non valido']);
            exit;
        }
        if ($id === 1) {
            http_response_code(400);
            echo json_encode(['error' => 'Il ruolo amministratore non può essere eliminato']);
            exit;
        }

        $check = $pdo->prepare('SELECT nome FROM ruoli WHERE id = :id');
        $check->execute([':id' => $id]);
        $nomeRuolo = $check->fetchColumn();
        if ($nomeRuolo === false) {
            http_response_code(404);
            echo json_encode(['error' => 'Ruolo non trovato']);
            exit;
        }
        if ($nomeRuolo === 'gestore_gruppi') {
            http_response_code(400);
            echo json_encode(['error' => 'Il ruolo Gestore gruppi non può essere eliminato']);
            exit;
        }

        $count = $pdo->prepare('SELECT COUNT(*) FROM utenti WHERE id_ruolo = :id');
        $count->execute([':id' => $id]);
        if ((int)$count->fetchColumn() > 0) {
            http_response_code(409);
            echo json_encode(['error' => 'Riassegna gli utenti prima di eliminare questo ruolo']);
            exit;
        }

        try {
            $stmt = $pdo->prepare('DELETE FROM ruoli WHERE id = :id');
            $stmt->execute([':id' => $id]);
            echo json_encode(['message' => 'Ruolo eliminato']);
        } catch (PDOException $error) {
            if ($error->getCode() !== '23000') {
                throw $error;
            }
            http_response_code(409);
            echo json_encode(['error' => 'Il ruolo è ancora assegnato a uno o più utenti']);
        }
        break;

    default:
        header('Allow: GET, POST, PUT, DELETE, OPTIONS');
        http_response_code(405);
        echo json_encode(['error' => 'Metodo non consentito']);
}
