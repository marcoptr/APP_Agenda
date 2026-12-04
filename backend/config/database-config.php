<?php

function percorsoConfigurazioneDatabase(): string
{
    return getenv('APP_DB_CONFIG_PATH') ?: '/var/lib/app-config/database.json';
}

function configurazioneDatabasePredefinita(): array
{
    $port = filter_var(getenv('DB_PORT') ?: '3306', FILTER_VALIDATE_INT);

    return [
        'host' => getenv('DB_HOST') ?: 'db',
        'port' => $port === false ? 3306 : $port,
        'username' => getenv('DB_USERNAME') ?: 'app_user',
        'password' => getenv('DB_PASSWORD') ?: 'app_password',
        'schema' => getenv('DB_SCHEMA') ?: 'app_db',
        'tls' => filter_var(getenv('DB_TLS') ?: 'false', FILTER_VALIDATE_BOOLEAN),
        'tls_ca_path' => getenv('DB_TLS_CA_PATH') ?: '',
    ];
}

function caricaConfigurazioneDatabase(): array
{
    $path = percorsoConfigurazioneDatabase();
    if (!is_file($path)) {
        return configurazioneDatabasePredefinita();
    }

    $contents = file_get_contents($path);
    if ($contents === false) {
        throw new RuntimeException('Impossibile leggere la configurazione del database');
    }

    $savedConfig = json_decode($contents, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($savedConfig)) {
        throw new RuntimeException('La configurazione del database non è valida');
    }

    $config = array_merge(configurazioneDatabasePredefinita(), $savedConfig);
    if ($config['tls_ca_path'] === '') {
        $config['tls_ca_path'] = configurazioneDatabasePredefinita()['tls_ca_path'];
    }

    return $config;
}

function connettiDatabase(array $config): PDO
{
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $config['host'],
        $config['port'],
        $config['schema']
    );
    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ];

    if ($config['tls']) {
        $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
        if ($config['tls_ca_path'] !== '') {
            if (!is_file($config['tls_ca_path']) || !is_readable($config['tls_ca_path'])) {
                throw new InvalidArgumentException('Il certificato CA TLS indicato non è leggibile');
            }
            $options[PDO::MYSQL_ATTR_SSL_CA] = $config['tls_ca_path'];
        }
    }

    $pdo = new PDO($dsn, $config['username'], $config['password'], $options);

    if ($config['tls']) {
        $status = $pdo->query("SHOW STATUS LIKE 'Ssl_cipher'")->fetch();
        if (empty($status['Value'])) {
            throw new RuntimeException('Il server non ha attivato TLS per la connessione');
        }
    }

    return $pdo;
}

function verificaSchemaDatabase(PDO $pdo): void
{
    $pdo->query('SELECT id, nome, descrizione FROM ruoli LIMIT 0');
    $pdo->query(
        'SELECT id, username, password, email, nome, cognome, id_ruolo, attivo FROM utenti LIMIT 0'
    );
    $pdo->query('SELECT stato, invito_token_hash, invito_scade_il FROM utenti LIMIT 0');
    $pdo->query('SELECT id, destinatario_email, oggetto, corpo FROM email_outbox LIMIT 0');
    $pdo->query(
        'SELECT id, creato_da, titolo, data_inizio, data_fine FROM agenda_impegni LIMIT 0'
    );
    $pdo->query('SELECT id_impegno, id_utente FROM agenda_impegni_utenti LIMIT 0');
}

function salvaConfigurazioneDatabase(array $config): void
{
    $path = percorsoConfigurazioneDatabase();
    $directory = dirname($path);

    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Impossibile creare la directory di configurazione');
    }

    $temporaryPath = tempnam($directory, '.database-config-');
    if ($temporaryPath === false) {
        throw new RuntimeException('Impossibile preparare la configurazione del database');
    }

    try {
        $json = json_encode($config, JSON_THROW_ON_ERROR | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
        if (file_put_contents($temporaryPath, $json, LOCK_EX) === false) {
            throw new RuntimeException('Impossibile scrivere la configurazione del database');
        }
        if (!chmod($temporaryPath, 0600) || !rename($temporaryPath, $path)) {
            throw new RuntimeException('Impossibile salvare la configurazione del database');
        }
    } finally {
        if (is_file($temporaryPath)) {
            unlink($temporaryPath);
        }
    }
}
