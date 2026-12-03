<?php

const APP_TOKEN_SECRET = 'chiave_segreta_sviluppo_locale_2026';

function improntaConfigurazioneDatabase(array $config): string
{
    $values = [
        $config['host'],
        $config['port'],
        $config['username'],
        $config['password'],
        $config['schema'],
        $config['tls'],
        $config['tls_ca_path'],
    ];

    return hash_hmac('sha256', json_encode($values, JSON_THROW_ON_ERROR), APP_TOKEN_SECRET);
}

function creaToken(array $claims, array $databaseConfig): string
{
    $claims['db_config_version'] = improntaConfigurazioneDatabase($databaseConfig);
    $payload = base64_encode(json_encode($claims, JSON_THROW_ON_ERROR));
    $signature = hash_hmac('sha256', $payload, APP_TOKEN_SECRET);

    return "$payload.$signature";
}

function verificaToken(): array
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';

    if (!preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
        http_response_code(401);
        echo json_encode(['error' => 'Token mancante']);
        exit;
    }

    $parts = explode('.', $matches[1]);
    if (count($parts) !== 2) {
        http_response_code(401);
        echo json_encode(['error' => 'Token malformato']);
        exit;
    }

    [$payload, $signature] = $parts;
    if (!hash_equals(hash_hmac('sha256', $payload, APP_TOKEN_SECRET), $signature)) {
        http_response_code(401);
        echo json_encode(['error' => 'Firma token non valida']);
        exit;
    }

    $data = json_decode(base64_decode($payload), true);
    if (!$data || ($data['exp'] ?? 0) < time()) {
        http_response_code(401);
        echo json_encode(['error' => 'Token scaduto']);
        exit;
    }

    global $databaseConfig;
    if (
        !isset($data['db_config_version'])
        || !hash_equals(
            improntaConfigurazioneDatabase($databaseConfig),
            $data['db_config_version']
        )
    ) {
        http_response_code(401);
        echo json_encode(['error' => 'Configurazione database modificata. Accedi nuovamente.']);
        exit;
    }

    return $data;
}

function verificaAdmin(): array
{
    $data = verificaToken();

    if ((int)($data['id_ruolo'] ?? 0) !== 1) {
        http_response_code(403);
        echo json_encode(['error' => 'Accesso riservato agli amministratori']);
        exit;
    }

    return $data;
}
