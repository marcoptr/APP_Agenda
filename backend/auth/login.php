<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/token.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Metodo non consentito']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$username = trim($input['username'] ?? '');
$password = $input['password'] ?? '';

if (empty($username) || empty($password)) {
    http_response_code(400);
    echo json_encode(['error' => 'Inserisci username e password']);
    exit;
}

$stmt = $pdo->prepare("
    SELECT u.*, r.nome AS ruolo_nome, r.descrizione AS ruolo_descrizione
    FROM utenti u 
    JOIN ruoli r ON u.id_ruolo = r.id 
    WHERE u.username = :username OR u.email = :username
    LIMIT 1
");
$stmt->execute([':username' => $username]);
$utente = $stmt->fetch();

if (!$utente || !password_verify($password, $utente['password'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Credenziali non valide']);
    exit;
}

if (
    $utente['stato'] === 'in_attesa'
    && $utente['invito_scade_il'] !== null
    && strtotime($utente['invito_scade_il'] . ' UTC') <= time()
) {
    $stmt = $pdo->prepare(
        "UPDATE utenti
         SET stato = 'rifiutato', invito_token_hash = NULL
         WHERE id = :id"
    );
    $stmt->execute([':id' => $utente['id']]);
    $utente['stato'] = 'rifiutato';
}

if (!$utente['attivo'] || $utente['stato'] !== 'attivo') {
    http_response_code(403);
    $messaggio = match ($utente['stato']) {
        'in_attesa' => 'Account in attesa di conferma. Apri il link ricevuto via e-mail.',
        'rifiutato' => 'Invito scaduto. Contatta un amministratore per ricevere una nuova e-mail.',
        default => 'Account disattivato. Contatta un amministratore.',
    };
    echo json_encode(['error' => $messaggio]);
    exit;
}

// Rimuoviamo l'hash prima di inviare i dati al frontend
unset($utente['password']);
$utente['attivo'] = (bool)$utente['attivo'];

$token = creaToken([
    'id' => $utente['id'],
    'id_ruolo' => $utente['id_ruolo'],
    'exp' => time() + (86400 * 7) // valido 7 giorni
], $databaseConfig);

echo json_encode([
    'message' => 'Login effettuato',
    'token' => $token,
    'utente' => $utente
]);

