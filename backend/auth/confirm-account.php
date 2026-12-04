<?php
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    echo json_encode(['error' => 'Metodo non consentito']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$token = is_array($input) && is_string($input['token'] ?? null) ? $input['token'] : '';
if (!preg_match('/\A[a-f0-9]{64}\z/D', $token)) {
    http_response_code(400);
    echo json_encode(['error' => 'Link di conferma non valido']);
    exit;
}

$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare(
        "SELECT id, stato, invito_scade_il
         FROM utenti
         WHERE invito_token_hash = :hash
         FOR UPDATE"
    );
    $stmt->execute([':hash' => hash('sha256', $token)]);
    $invito = $stmt->fetch();
    if (!$invito) {
        $pdo->rollBack();
        http_response_code(410);
        echo json_encode(['error' => 'Link non valido o già utilizzato. Chiedi un nuovo invito a un amministratore.']);
        exit;
    }

    if ($invito['stato'] === 'attivo') {
        $pdo->commit();
        echo json_encode(['message' => 'Account già confermato. Ora puoi accedere all’APP.']);
        exit;
    }

    if ($invito['stato'] !== 'in_attesa') {
        $pdo->rollBack();
        http_response_code(410);
        echo json_encode(['error' => 'Link non valido o già utilizzato. Chiedi un nuovo invito a un amministratore.']);
        exit;
    }

    $scaduto = $invito['invito_scade_il'] === null
        || strtotime($invito['invito_scade_il'] . ' UTC') <= time();
    if ($scaduto) {
        $stmt = $pdo->prepare(
            "UPDATE utenti
             SET stato = 'rifiutato', invito_token_hash = NULL
             WHERE id = :id"
        );
        $stmt->execute([':id' => $invito['id']]);
        $pdo->commit();
        http_response_code(410);
        echo json_encode(['error' => 'Il link di conferma è scaduto. Chiedi a un amministratore di inviarti un nuovo invito.']);
        exit;
    }

    $stmt = $pdo->prepare(
        "UPDATE utenti
         SET attivo = 1, stato = 'attivo', invito_scade_il = NULL
         WHERE id = :id"
    );
    $stmt->execute([':id' => $invito['id']]);
    $pdo->commit();
    echo json_encode(['message' => 'Account confermato e attivato. Ora puoi accedere all’APP.']);
} catch (Throwable $errore) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $errore;
}
