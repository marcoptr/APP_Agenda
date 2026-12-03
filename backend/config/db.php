<?php
require_once __DIR__ . '/database-config.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $databaseConfig = caricaConfigurazioneDatabase();
    $pdo = connettiDatabase($databaseConfig);

    // Seeding automatico Admin se non esiste alcun amministratore (id_ruolo = 1)
    $stmtCheck = $pdo->query("SELECT COUNT(*) FROM utenti WHERE id_ruolo = 1");
    if ($stmtCheck->fetchColumn() == 0) {
        $hashDefault = password_hash('admin123', PASSWORD_DEFAULT);
        $stmtInsert = $pdo->prepare("
            INSERT INTO utenti (username, password, email, nome, cognome, id_ruolo, attivo)
            VALUES (:username, :password, :email, :nome, :cognome, 1, 1)
        ");
        $stmtInsert->execute([
            ':username' => 'admin',
            ':password' => $hashDefault,
            ':email'    => 'admin@example.com',
            ':nome'     => 'Amministratore',
            ':cognome'  => 'Sistema'
        ]);
    }
} catch (PDOException | RuntimeException | JsonException | InvalidArgumentException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Errore connessione DB: ' . $e->getMessage()]);
    exit;
}

