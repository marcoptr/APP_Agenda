<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../auth/token.php';

verificaAdmin();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    echo json_encode([
        'host' => $databaseConfig['host'],
        'port' => $databaseConfig['port'],
        'username' => $databaseConfig['username'],
        'schema' => $databaseConfig['schema'],
        'tls' => (bool)$databaseConfig['tls'],
        'password_configured' => $databaseConfig['password'] !== '',
    ]);
    exit;
}

if ($method !== 'POST') {
    header('Allow: GET, POST, OPTIONS');
    http_response_code(405);
    echo json_encode(['error' => 'Metodo non consentito']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    http_response_code(400);
    echo json_encode(['error' => 'Richiesta JSON non valida']);
    exit;
}

$action = $input['action'] ?? '';
if (!in_array($action, ['test', 'save'], true)) {
    http_response_code(400);
    echo json_encode(['error' => 'Operazione non valida']);
    exit;
}

$host = trim((string)($input['host'] ?? ''));
$portValue = (string)($input['port'] ?? '');
$username = trim((string)($input['username'] ?? ''));
$schema = trim((string)($input['schema'] ?? ''));
$password = $input['password'] ?? '';
$tls = filter_var($input['tls'] ?? false, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

$domainPattern = '/\A(?=.{1,253}\z)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)(?:\.(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?))*\z/D';
$validHost = filter_var($host, FILTER_VALIDATE_IP) !== false || preg_match($domainPattern, $host) === 1;
if (!$validHost || !ctype_digit($portValue) || (int)$portValue < 1 || (int)$portValue > 65535) {
    http_response_code(400);
    echo json_encode(['error' => 'Inserisci un host valido e una porta tra 1 e 65535']);
    exit;
}

if (
    $username === ''
    || preg_match('/[\x00-\x1F\x7F]/', $username)
    || !preg_match('/\A[A-Za-z0-9_]{1,64}\z/D', $schema)
    || !is_string($password)
    || $tls === null
) {
    http_response_code(400);
    echo json_encode(['error' => 'Controlla username, password, schema e impostazione TLS']);
    exit;
}

if ($password === '') {
    $password = $databaseConfig['password'];
}
if ($password === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Inserisci la password del database']);
    exit;
}

$newConfig = [
    'host' => $host,
    'port' => (int)$portValue,
    'username' => $username,
    'password' => $password,
    'schema' => $schema,
    'tls' => $tls,
    'tls_ca_path' => $databaseConfig['tls_ca_path'],
];

try {
    $testConnection = connettiDatabase($newConfig);
    verificaSchemaDatabase($testConnection);
} catch (PDOException | RuntimeException | InvalidArgumentException $error) {
    http_response_code(422);
    echo json_encode(['error' => 'Connessione o schema non validi: ' . $error->getMessage()]);
    exit;
}

if ($action === 'test') {
    echo json_encode(['message' => 'Connessione e schema verificati correttamente']);
    exit;
}

try {
    salvaConfigurazioneDatabase($newConfig);
} catch (RuntimeException | JsonException $error) {
    http_response_code(500);
    echo json_encode(['error' => 'Impossibile salvare la configurazione: ' . $error->getMessage()]);
    exit;
}

echo json_encode(['message' => 'Configurazione database salvata']);
