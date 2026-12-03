# Riepilogo stato progetto — 30 novembre 2026

## Contesto

Applicazione Expo/React Native con Expo Router e backend PHP/MySQL, orchestrati con Docker
Compose. La workspace è `/home/marcop/prj-mobile`; il repository Git si trova nella
sottocartella `mobile/`.

## Funzionalità completate

### Struttura e accesso

- Ripulita la struttura Expo Router e spostate le schermate sotto `mobile/src/app/`.
- Implementati login, sessione utente, gestione utenti e protezione delle schermate
  amministrative.
- Corretto il charset della connessione MySQL a `utf8mb4`; rimossa dal database locale la
  vecchia tabella `note`.
- Il campo password del login viene svuotato dopo l'accesso.

### Interfaccia e navigazione

- Shell responsive con barra superiore (saluto e ruolo), menu laterale e barra inferiore.
- Il menu principale include Dashboard, Configura per gli amministratori e logout; la gestione
  utenti è l'ultima voce del sotto-menu Configura.
- La voce **Agenda** è disponibile a tutti gli utenti autenticati.
- La Dashboard non mostra più i dati del profilo.

### Configurazione database

- **Configura → Database** consente agli amministratori di impostare host, porta, username,
  password, schema e TLS, oltre a provare connessione e schema.
- La configurazione è globale e salvata dal backend nel volume Docker `app_config`; la password
  non viene restituita all'app e un campo password vuoto mantiene quella esistente.
- I token sono legati alla configurazione del database e richiedono un nuovo accesso quando
  questa cambia.
- La tabella `ruoli` contiene `descrizione`; il login la restituisce e la barra superiore la
  mostra senza tradurre il ruolo nel frontend. Per database esistenti usare la migrazione
  `docs/migrations/001_add_role_description.sql`.

### Gestione ruoli

- Configura mostra un sotto-menu con le sezioni Database, APP, Ruoli e Utenti.
- Gli amministratori possono creare e modificare codice e descrizione dei ruoli; la gestione
  utenti carica le descrizioni dal database per nuovo utente e modifica.
- Creazione e modifica dei ruoli avvengono in una finestra modale, che impedisce di intervenire
  sull'elenco sottostante mentre il modulo è aperto.
- Il ruolo ID 1 conserva i privilegi amministrativi e non può essere eliminato. Gli altri ruoli
  si possono eliminare solo quando non sono assegnati a utenti.

### Gestione utenti

- La sezione è raggiungibile da **Configura → Utenti** e contiene due aree: **Gestione utenti**
  e **Elenco utenti**. Il modulo di creazione e modifica si apre in una finestra modale.
- Nome e cognome, username esplicito, email a larghezza piena, ruolo e stato sono mostrati
  nell'elenco; le azioni sono allineate alla riga del nome.

### Agenda condivisa

- L'Agenda presenta una vista mensile e l'elenco degli impegni che l'utente seleziona per
  giornata. Gli impegni possono avere un orario di inizio/fine anche su date diverse, oppure
  occupare l'intera giornata su uno o più giorni.
- I campi iniziali sono titolo e note. La visibilità è pubblica per impostazione predefinita;
  in alternativa il creatore seleziona gli utenti abilitati. Il creatore è sempre autorizzato
  a vedere, modificare ed eliminare il proprio impegno.
- API e schema MySQL sono in `backend/api/agenda.php` e
  `docs/migrations/002_create_agenda.sql`; per database nuovi le tabelle sono anche in
  `docs/scripts.sql`.

### Contenuti della Dashboard

- **Configura → APP** permette agli amministratori di salvare il testo introduttivo e caricare o
  rimuovere un'immagine PNG/JPG (massimo 5 MB).
- Testo e riferimento immagine sono memorizzati nella tabella `app_configurazione`, creata
  automaticamente nel database configurato. L'utente MySQL deve poter creare tabelle.
- I file immagine sono salvati nel volume persistente `app_media` e serviti come risorse
  pubbliche; non caricare immagini riservate.
- La Dashboard carica i contenuti dal backend e mostra l'immagine in un riquadro quadrato.
- Nel browser il ritaglio è trascinabile: l'utente sposta l'immagine nel riquadro quadrato e
  al salvataggio viene generato il file ritagliato. Su Android/iOS si usa il ritaglio nativo.

## Verifiche eseguite

- `npm run lint`, `tsc --noEmit` ed export Expo Web.
- Sintassi PHP, configurazione Docker Compose, PHP-FPM e Nginx.
- Verificati login, caricamento e salvataggio dei parametri DB, persistenza dopo un nuovo
  accesso, salvataggio/lettura del testo Dashboard e upload/servizio statico dell'immagine.
- Verificato che un utente non amministratore riceva HTTP 403 tentando di aggiornare le
  impostazioni APP.
- Verificati tramite API creazione/modifica/eliminazione di ruoli, assegnazione a un utente,
  descrizioni restituite e protezione dei ruoli amministrativi o già assegnati; i record di test
  sono stati rimossi.
- Verificata la modifica utente via API con un account temporaneo, poi rimosso; gli account
  esistenti non sono stati modificati durante il test.
- Applicata al database locale la migrazione Agenda; verificate via API pianificazioni a orario
  su date diverse e per intera giornata multi-giorno, visibilità pubblica e per utenti
  selezionati, permessi del creatore e rifiuto di date non valide. I record temporanei sono
  stati rimossi.
- Verificato nel browser il menu Agenda, il calendario mensile e la selezione degli utenti
  autorizzati.
- Verificato nel browser il trascinamento e la generazione di un ritaglio quadrato 300×300 da
  un'immagine 600×300; la richiesta di salvataggio è stata intercettata e non ha modificato
  backend o database.
- La verifica successiva ha confermato che le impostazioni APP già salvate (testo e immagine)
  sono rimaste intatte.

## Note e punti aperti

- Il ritaglio web è client-side e produce un file quadrato con lato massimo di 2048 pixel.
- Le immagini sono pubbliche; in produzione API e asset devono essere serviti via HTTPS.
- Prima di un deploy pubblico, spostare i segreti di sviluppo e le credenziali DB in una
  gestione sicura dei segreti.
- `docker compose down -v` elimina anche i volumi `mysql_data`, `app_config` e `app_media`.

## File principali

- [Dashboard](../mobile/src/app/index.tsx)
- [Configurazione Database e APP](../mobile/src/app/configura.tsx)
- [Gestione utenti](../mobile/src/app/utenti.tsx)
- [Gestione ruoli](../mobile/src/components/RolesManager.tsx)
- [API ruoli](../backend/api/ruoli.php)
- [Layout e menu](../mobile/src/app/_layout.tsx)
- [API configurazione APP](../backend/api/app.php)
- [Verifica token](../backend/auth/token.php)
- [Compose](../compose.yaml)
- [Configurazione Nginx](../nginx.conf)
- [README mobile](../mobile/README.md)
