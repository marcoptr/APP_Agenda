<?php

require_once __DIR__ . '/../vendor/autoload.php';

use PHPMailer\PHPMailer\PHPMailer;

function accodaEmail(PDO $pdo, string $email, string $nome, string $oggetto, string $corpo): void
{
    $stmt = $pdo->prepare(
        'INSERT INTO email_outbox (destinatario_email, destinatario_nome, oggetto, corpo)
         VALUES (:email, :nome, :oggetto, :corpo)'
    );
    $stmt->execute([
        ':email' => $email,
        ':nome' => $nome,
        ':oggetto' => $oggetto,
        ':corpo' => $corpo,
    ]);
}

function accodaConfermaAccount(PDO $pdo, int $idUtente, string $email, string $nome, string $cognome): void
{
    $token = bin2hex(random_bytes(32));
    $urlBase = rtrim(getenv('APP_PUBLIC_URL') ?: '', '/');
    if (!filter_var($urlBase, FILTER_VALIDATE_URL)) {
        throw new RuntimeException('URL pubblico dell’app non configurato');
    }
    $schema = strtolower((string)parse_url($urlBase, PHP_URL_SCHEME));
    if (!in_array($schema, ['http', 'https'], true)) {
        throw new RuntimeException('URL pubblico dell’app non valido');
    }

    $stmt = $pdo->prepare(
        "UPDATE utenti
         SET attivo = 0, stato = 'in_attesa', invito_token_hash = :hash,
             invito_scade_il = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 MINUTE)
         WHERE id = :id"
    );
    $stmt->execute([':hash' => hash('sha256', $token), ':id' => $idUtente]);

    $url = $urlBase . '/conferma-account?token=' . rawurlencode($token);
    $nominativo = trim($nome . ' ' . $cognome);
    $corpo = "Ciao {$nominativo},\n\n"
        . "sei stato aggiunto tra gli utenti dell’APP Agenda. Per accettare l’invito e attivare "
        . "il tuo account, apri questo link entro 60 minuti:\n\n{$url}\n\n"
        . "Dopo la scadenza, l’account risulterà rifiutato. Un amministratore potrà inviarti "
        . "nuovamente l’invito.\n\nSe non riconosci questa richiesta, ignora questa e-mail.";
    accodaEmail($pdo, $email, $nominativo, 'Conferma il tuo account Agenda', $corpo);
}

function accodaNotificaEvento(
    PDO $pdo,
    string $email,
    string $nome,
    string $gruppo,
    string $titolo,
    string $dettagli,
    bool $rimosso
): void {
    $stato = $rimosso ? 'sei stato rimosso da' : 'sei stato invitato a';
    $oggetto = $rimosso ? "Rimozione da un impegno: {$titolo}" : "Invito a un impegno: {$titolo}";
    $corpo = "Ciao {$nome},\n\n{$stato} un impegno dell’Agenda.\n"
        . "Gruppo: {$gruppo}\nImpegno: {$titolo}\n{$dettagli}\n\n"
        . "Accedi all’APP Agenda per visualizzare i dettagli.";
    accodaEmail($pdo, $email, $nome, $oggetto, $corpo);
}

function inviaEmailOutbox(array $messaggio): void
{
    $host = trim(getenv('SMTP_HOST') ?: '');
    $mittente = trim(getenv('MAIL_FROM_ADDRESS') ?: '');
    $porta = filter_var(getenv('SMTP_PORT') ?: '587', FILTER_VALIDATE_INT);
    $crittografia = strtolower(trim(getenv('SMTP_ENCRYPTION') ?: 'tls'));
    if (
        $host === ''
        || $porta === false
        || !filter_var($mittente, FILTER_VALIDATE_EMAIL)
        || !in_array($crittografia, ['tls', 'ssl', 'none'], true)
    ) {
        throw new RuntimeException('Configurazione SMTP incompleta o non valida');
    }

    $mail = new PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = $host;
    $mail->Port = $porta;
    $mail->SMTPAuth = (getenv('SMTP_USERNAME') ?: '') !== '';
    $mail->Username = getenv('SMTP_USERNAME') ?: '';
    $mail->Password = getenv('SMTP_PASSWORD') ?: '';
    $mail->Timeout = 15;
    $mail->CharSet = PHPMailer::CHARSET_UTF8;
    $mail->SMTPDebug = 0;
    if ($crittografia === 'tls') {
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    } elseif ($crittografia === 'ssl') {
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    } else {
        $mail->SMTPAutoTLS = false;
        $mail->SMTPSecure = '';
    }
    $mail->setFrom($mittente, getenv('MAIL_FROM_NAME') ?: 'Agenda');
    $mail->addAddress($messaggio['destinatario_email'], $messaggio['destinatario_nome']);
    $mail->Subject = $messaggio['oggetto'];
    $mail->Body = $messaggio['corpo'];
    $mail->isHTML(false);
    $mail->send();
}
