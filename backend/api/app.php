<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../auth/token.php';

$utenteCorrente = verificaToken();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST' && (int)($utenteCorrente['id_ruolo'] ?? 0) !== 1) {
    http_response_code(403);
    echo json_encode(['error' => 'Accesso riservato agli amministratori']);
    exit;
}

if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST, OPTIONS');
    http_response_code(405);
    echo json_encode(['error' => 'Metodo non consentito']);
    exit;
}

try {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS app_configurazione (
            id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
            testo_dashboard TEXT NOT NULL,
            immagine VARCHAR(40) DEFAULT NULL,
            aggiornato_il TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");
    $pdo->exec("
        INSERT IGNORE INTO app_configurazione (id, testo_dashboard)
        VALUES (1, '')
    ");
} catch (PDOException $error) {
    error_log('App settings schema error: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Impossibile inizializzare le impostazioni dell’app']);
    exit;
}

$directoryImmagini = getenv('APP_MEDIA_PATH') ?: '/var/lib/app-media';

if ($method === 'GET') {
    $settings = $pdo->query("
        SELECT testo_dashboard, immagine
        FROM app_configurazione
        WHERE id = 1
    ")->fetch();

    $immagine = $settings['immagine'] ?? null;
    if (
        !is_string($immagine)
        || !preg_match('/\A[a-f0-9]{32}\.(?:png|jpg)\z/D', $immagine)
        || !is_file($directoryImmagini . '/' . $immagine)
    ) {
        $immagine = null;
    }

    echo json_encode([
        'testo_dashboard' => $settings['testo_dashboard'] ?? '',
        'immagine' => $immagine,
    ]);
    exit;
}

$testoDashboard = $_POST['testo_dashboard'] ?? null;
if (
    !is_string($testoDashboard)
    || strlen($testoDashboard) > 20000
    || preg_match('//u', $testoDashboard) !== 1
) {
    http_response_code(400);
    echo json_encode(['error' => 'Il testo deve essere valido e non superare 20 KB']);
    exit;
}

$settings = $pdo->query("
    SELECT immagine
    FROM app_configurazione
    WHERE id = 1
")->fetch();
$immaginePrecedente = $settings['immagine'] ?? null;
$nuovaImmagine = $immaginePrecedente;
$percorsoNuovaImmagine = null;
$rimuoviImmagine = ($_POST['rimuovi_immagine'] ?? '') === '1';

$upload = $_FILES['immagine'] ?? null;
if (is_array($upload) && ($upload['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
    if (($upload['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        http_response_code(400);
        echo json_encode(['error' => 'Caricamento immagine non riuscito']);
        exit;
    }
    $filePath = $upload['tmp_name'] ?? null;
    $fileSize = $upload['size'] ?? null;
    if (
        !is_string($filePath)
        || !is_uploaded_file($filePath)
        || !is_int($fileSize)
        || $fileSize < 1
        || $fileSize > 5 * 1024 * 1024
    ) {
        http_response_code(400);
        echo json_encode(['error' => 'L’immagine non deve superare 5 MB']);
        exit;
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mimeType = $finfo->file($filePath);
    $imageDetails = @getimagesize($filePath);
    if (
        !in_array($mimeType, ['image/jpeg', 'image/png'], true)
        || $imageDetails === false
        || $imageDetails['mime'] !== $mimeType
    ) {
        http_response_code(400);
        echo json_encode(['error' => 'Sono supportate solo immagini PNG o JPG valide']);
        exit;
    }

    if (!is_dir($directoryImmagini) && !mkdir($directoryImmagini, 0755, true) && !is_dir($directoryImmagini)) {
        http_response_code(500);
        echo json_encode(['error' => 'Impossibile preparare la cartella delle immagini']);
        exit;
    }

    $estensione = $mimeType === 'image/png' ? 'png' : 'jpg';
    $nuovaImmagine = bin2hex(random_bytes(16)) . '.' . $estensione;
    $percorsoNuovaImmagine = $directoryImmagini . '/' . $nuovaImmagine;
    if (!move_uploaded_file($filePath, $percorsoNuovaImmagine)) {
        http_response_code(500);
        echo json_encode(['error' => 'Impossibile salvare l’immagine caricata']);
        exit;
    }
    if (!chmod($percorsoNuovaImmagine, 0644)) {
        if (!unlink($percorsoNuovaImmagine)) {
            error_log('Unable to remove image after chmod failure: ' . $percorsoNuovaImmagine);
        }
        http_response_code(500);
        echo json_encode(['error' => 'Impossibile impostare i permessi dell’immagine']);
        exit;
    }
} elseif ($rimuoviImmagine) {
    $nuovaImmagine = null;
}

try {
    $stmt = $pdo->prepare("
        UPDATE app_configurazione
        SET testo_dashboard = :testo_dashboard, immagine = :immagine
        WHERE id = 1
    ");
    $stmt->execute([
        ':testo_dashboard' => trim($testoDashboard),
        ':immagine' => $nuovaImmagine,
    ]);
} catch (PDOException $error) {
    if ($percorsoNuovaImmagine !== null && is_file($percorsoNuovaImmagine)) {
        if (!unlink($percorsoNuovaImmagine)) {
            error_log('Unable to remove unsaved dashboard image: ' . $percorsoNuovaImmagine);
        }
    }
    error_log('App settings save error: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Impossibile salvare le impostazioni dell’app']);
    exit;
}

if (
    $immaginePrecedente !== $nuovaImmagine
    && is_string($immaginePrecedente)
    && preg_match('/\A[a-f0-9]{32}\.(?:png|jpg)\z/D', $immaginePrecedente)
) {
    $percorsoPrecedente = $directoryImmagini . '/' . $immaginePrecedente;
    if (is_file($percorsoPrecedente) && !unlink($percorsoPrecedente)) {
        error_log('Unable to remove previous dashboard image: ' . $percorsoPrecedente);
    }
}

echo json_encode([
    'message' => 'Impostazioni dell’app salvate',
    'immagine' => $nuovaImmagine,
]);
