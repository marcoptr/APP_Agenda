<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/token.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Metodo non consentito']);
    exit;
}

$utenteCorrente = verificaToken();
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    http_response_code(400);
    echo json_encode(['error' => 'Richiesta non valida']);
    exit;
}

$passwordAttuale = $input['password_attuale'] ?? null;
$nuovaPassword = $input['nuova_password'] ?? null;
$confermaPassword = $input['conferma_password'] ?? null;
if (
    !is_string($passwordAttuale) || $passwordAttuale === ''
    || !is_string($nuovaPassword) || mb_strlen($nuovaPassword) < 8
    || !is_string($confermaPassword) || $confermaPassword === ''
) {
    http_response_code(400);
    echo json_encode(['error' => 'Inserisci la password attuale e una nuova password di almeno 8 caratteri']);
    exit;
}
if ($nuovaPassword !== $confermaPassword) {
    http_response_code(400);
    echo json_encode(['error' => 'La conferma della nuova password non corrisponde']);
    exit;
}

$stmt = $pdo->prepare('SELECT password, attivo FROM utenti WHERE id = :id');
$stmt->execute([':id' => (int)($utenteCorrente['id'] ?? 0)]);
$account = $stmt->fetch();
if (!$account || !(bool)$account['attivo']) {
    http_response_code(403);
    echo json_encode(['error' => 'Account non attivo']);
    exit;
}
if (!password_verify($passwordAttuale, $account['password'])) {
    http_response_code(400);
    echo json_encode(['error' => 'La password attuale non è corretta']);
    exit;
}
if (password_verify($nuovaPassword, $account['password'])) {
    http_response_code(400);
    echo json_encode(['error' => 'La nuova password deve essere diversa da quella attuale']);
    exit;
}

$stmt = $pdo->prepare('UPDATE utenti SET password = :password WHERE id = :id');
$stmt->execute([
    ':password' => password_hash($nuovaPassword, PASSWORD_DEFAULT),
    ':id' => (int)$utenteCorrente['id'],
]);

echo json_encode(['message' => 'Password aggiornata correttamente']);
