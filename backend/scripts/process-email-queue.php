<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../lib/email.php';

$pdo->exec(
    "UPDATE utenti
     SET stato = 'rifiutato', invito_token_hash = NULL
     WHERE stato = 'in_attesa' AND invito_scade_il <= UTC_TIMESTAMP()"
);

$pdo->beginTransaction();
$stmt = $pdo->query(
    'SELECT id, destinatario_email, destinatario_nome, oggetto, corpo, tentativi
     FROM email_outbox
     WHERE inviato_il IS NULL AND invia_dopo <= UTC_TIMESTAMP()
     ORDER BY id
     LIMIT 1
     FOR UPDATE'
);
$messaggio = $stmt->fetch();
if (!$messaggio) {
    $pdo->commit();
    exit(0);
}

try {
    inviaEmailOutbox($messaggio);
    $stmt = $pdo->prepare('UPDATE email_outbox SET inviato_il = UTC_TIMESTAMP(), ultimo_errore = NULL WHERE id = :id');
    $stmt->execute([':id' => $messaggio['id']]);
    $pdo->commit();
} catch (Throwable $errore) {
    $stmt = $pdo->prepare(
        'UPDATE email_outbox
         SET tentativi = tentativi + 1,
             invia_dopo = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 5 MINUTE),
             ultimo_errore = :errore
         WHERE id = :id'
    );
    $stmt->execute([
        ':errore' => substr($errore->getMessage(), 0, 1000),
        ':id' => $messaggio['id'],
    ]);
    $pdo->commit();
    error_log('Email delivery failed for outbox item ' . $messaggio['id'] . ': ' . $errore->getMessage());
}
