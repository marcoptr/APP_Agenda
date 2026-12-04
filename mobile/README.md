# Mobile app

Applicazione React Native con Expo Router per l'accesso, la gestione degli utenti e la configurazione dell'app.

## Avvio

```bash
npm install
npm run web
```

Per Android o iOS si possono usare rispettivamente `npm run android` e `npm run ios`.
L'API PHP deve essere raggiungibile sulla porta `8088`; su Android viene usato
l'indirizzo dell'emulatore `10.0.2.2`.

## Struttura

- `src/app/`: schermate e navigazione (`login`, dashboard, gestione utenti e configurazione).
- `src/config/api.ts`: URL base dell'API.
- `src/context/AuthContext.tsx`: stato di autenticazione condiviso.
- `assets/`: icone e immagini configurate in `app.json`.

Dopo il login, ogni utente può cambiare la propria password dal menu. La procedura richiede
la password attuale e una nuova password di almeno 8 caratteri.

## Configurazione database

Gli amministratori possono aprire **Configura → Database** per impostare host, porta,
username, password, schema e uso di TLS. La prova di connessione verifica anche che
siano presenti le tabelle `ruoli`, `utenti` e `email_outbox`; per inizializzarle usare
`../docs/scripts.sql`.
La tabella `ruoli` contiene anche `descrizione`, mostrata nella barra superiore dopo il login.
Per un database esistente, applicare una volta `../docs/migrations/001_add_role_description.sql`
sullo schema configurato.
La voce **Configurazione** raccoglie la gestione dei gruppi per gli utenti autorizzati e le
impostazioni globali, queste ultime riservate agli amministratori di sistema. Le impostazioni
globali organizzano le funzioni in un sotto-menu (Database, APP, Ruoli e Utenti). Gli
amministratori possono gestire codice e descrizione dei ruoli; il ruolo ID 1 mantiene i
privilegi amministrativi e i ruoli assegnati non si possono eliminare.

## Gruppi e Agenda

Gli amministratori di sistema creano i gruppi; l'identificativo numerico univoco viene assegnato
automaticamente dal database.
Il creatore diventa il primo amministratore del gruppo. Gli amministratori di gruppo possono
modificare i dati del gruppo e creare, modificare ed eliminare gli impegni. Solo gli amministratori
del gruppo possono aggiungere un nuovo account al proprio gruppo dopo aver verificato l'e-mail;
il nuovo utente deve confermare l'invito. Gli account esistenti non attivi devono essere gestiti
da un amministratore dell'APP, che può associare utenti ai gruppi, gestirne i ruoli e modificare
o eliminare account. I ruoli del gruppo sono separati dai ruoli globali dell'account: un utente con ruolo
globale **Utente** può quindi essere amministratore di un gruppo, senza ottenere privilegi di
amministrazione dell'APP.

Ogni utente seleziona un gruppo attivo; l'Agenda mostra solo gli impegni di quel gruppo. Anche
l'API verifica l'appartenenza e il ruolo per ogni operazione, indipendentemente dai controlli
dell'interfaccia. Se il gruppo ha un link configurato, è possibile aprirlo toccando la sua icona
nell'Agenda: sul web si apre una nuova scheda, sui dispositivi mobili il browser predefinito.
Ogni gruppo deve mantenere almeno un amministratore.

Per database già aggiornati con l'Agenda, applicare una volta
`../docs/migrations/003_create_groups.sql` sullo schema configurato. Questa migrazione elimina
gli impegni attualmente presenti, come richiesto, quindi crea i gruppi e rende obbligatorio il
gruppo per ogni nuovo impegno. Per nuovi database, usare `../docs/scripts.sql`, che include lo
schema aggiornato. Dopo la migrazione, un amministratore di sistema deve creare il primo gruppo
e assegnare gli utenti.

Per un database che ha già applicato la migrazione 003, applicare anche una volta
`../docs/migrations/004_group_icons_and_generated_ids.sql`. La migrazione abilita gli identificativi
automatici dei gruppi e allarga il campo per salvare il nome dell'immagine dell'icona.

Applicare una volta `../docs/migrations/005_email_account_confirmation.sql` ai database esistenti.
I nuovi account restano in attesa di conferma; il link ricevuto via e-mail scade dopo 60 minuti,
dopodiché l'account risulta rifiutato. Gli amministratori possono reinviare l'invito senza limiti.
Copiare `.env.example` in `.env`, configurare SMTP e `APP_PUBLIC_URL` (senza aggiungere le credenziali
al repository) e avviare
anche il servizio `email-worker` di Docker Compose per spedire le e-mail e aggiornare gli inviti
scaduti. L'URL API del client web può essere configurato con `EXPO_PUBLIC_API_URL`.

Le icone dei gruppi si scelgono dalla postazione in uso, si ritagliano in formato quadrato e
vengono salvate nel volume condiviso `app_media`; sono quindi disponibili a tutti i dispositivi.
Sono accettati file PNG o JPG fino a 2 MB. Le immagini sono servite come risorse pubbliche:
caricare solo contenuti destinati agli utenti dell'app.

Gli impegni supportano titolo e note, modalità a orario oppure per l'intera giornata, e visibilità
a tutti i membri del gruppo o a una selezione di utenti dello stesso gruppo. Gli utenti standard
possono consultare gli impegni ma non crearli, modificarli o eliminarli.

La configurazione è globale e viene salvata dal backend nel volume Docker `app_config`,
fuori dalla cartella pubblica servita da Nginx. Il volume sopravvive a `docker compose down`;
non usare `docker compose down -v` se si vuole conservarlo. La password non viene restituita
all'app e lasciando il campo vuoto durante un aggiornamento viene mantenuta quella salvata.

Per un database remoto è consigliato abilitare TLS. Se il server usa una CA privata, il
relativo certificato deve essere disponibile nel container PHP e indicato tramite
`DB_TLS_CA_PATH`. In produzione, esporre l'API solo tramite HTTPS.

## Contenuti della Dashboard

Gli amministratori possono modificare il testo introduttivo e caricare un'immagine dalla
sezione **Configurazione → Impostazioni globali → APP**. L'immagine deve essere PNG o JPG e non superare 5 MB; viene
mostrata in un riquadro quadrato e può essere rimossa o sostituita. Nel browser è possibile
trascinare l'immagine nel riquadro per scegliere l'area da ritagliare; al salvataggio viene
generato un file quadrato PNG o JPG. Su Android e iOS il ritaglio è gestito dal selettore
immagini del sistema.

Il testo e il riferimento all'immagine vengono salvati nella tabella `app_configurazione`,
creata automaticamente nel database configurato. L'utente MySQL deve quindi poter creare
tabelle. I file immagine sono conservati nel volume Docker `app_media`, separato dal database
e dal volume `app_config`; anche questo volume viene eliminato da `docker compose down -v`.
Le immagini sono servite come risorse pubbliche: caricare solo contenuti destinati agli utenti
dell'app.
