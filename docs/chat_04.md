# Handoff sviluppo — 30 novembre 2026

Questo file riassume lo stato corrente per riprendere il lavoro da un'altra postazione.
Per lo storico precedente consultare anche [chat_03.md](./chat_03.md); questo handoff ne
aggiorna le decisioni più recenti.

## Progetto e avvio

- Workspace: `/home/marcop/prj-mobile`.
- App Expo/React Native con Expo Router in `mobile/`; backend PHP e MySQL in `backend/`;
  servizi gestiti con Docker Compose dalla cartella principale.
- I comandi e i dettagli di configurazione sono in [mobile/README.md](../mobile/README.md).
- Non trasferire token, password o credenziali DB; non sono inclusi in questo handoff.
- Lo stato di Git può differire tra postazioni: verificare il repository e le modifiche locali
  prima di intervenire.

## Decisioni e funzionalità attuali

### Gruppi, ruoli e permessi

- Gli amministratori dell'APP (ruolo globale ID 1) possono creare i gruppi, assegnare utenti,
  gestire i ruoli di gruppo e creare/modificare/eliminare gli account.
- Gli amministratori di gruppo possono modificare i dati del proprio gruppo e gestire gli
  impegni dell'Agenda, ma non vedere o gestire l'elenco utenti, associare utenti o modificarne
  i ruoli. La restrizione è applicata sia nell'interfaccia sia nelle API.
- I ruoli globali e quelli di gruppo sono distinti: un account globale **Utente** può essere
  amministratore di un gruppo.
- **Configurazione** compare nel menu principale solo agli amministratori dell'APP o di almeno
  un gruppo. L'hub mostra solo le opzioni consentite.

### Agenda

- L'Agenda è separata per gruppo. Accanto al titolo vengono mostrati icona e titolo del gruppo;
  la descrizione è inclusa nell'etichetta accessibile per VoiceOver/TalkBack.
- L'icona non è cliccabile se il gruppo non ha un link. Se il link è configurato, toccare
  l'icona apre una nuova scheda sul web o il browser predefinito su Android/iOS.
- Se l'utente appartiene a più gruppi, usa il pulsante separato **Cambia gruppo**.
- Gli amministratori di gruppo possono creare/modificare/eliminare impegni; utenti standard
  possono consultarli.

### Accesso e password

- Il login parte con username vuoto. La casella **Ricorda username o email su questo
  dispositivo** salva solo lo username, mai la password, tramite AsyncStorage.
- Tutti gli utenti autenticati hanno **Cambia password** nel menu principale, nel piè di menu
  subito sopra **Esci**.
- La schermata richiede password attuale, nuova password e conferma; la nuova deve contenere
  almeno 8 caratteri. Il backend aggiorna solo l'account associato al token autenticato.
- Il pulsante **Configurazione** nella schermata cambio password torna all'hub
  `/configurazione`.

## File principali modificati di recente

- [mobile/src/app/_layout.tsx](../mobile/src/app/_layout.tsx) — menu, accesso condizionale a
  Configurazione, footer con cambio password e logout.
- [mobile/src/app/configurazione.tsx](../mobile/src/app/configurazione.tsx) — hub e visibilità
  delle opzioni in base ai privilegi.
- [mobile/src/app/gruppi.tsx](../mobile/src/app/gruppi.tsx) — gestione del gruppo; gestione
  degli utenti disponibile solo agli amministratori dell'APP.
- [backend/api/gruppi.php](../backend/api/gruppi.php) — autorizzazione server-side delle
  operazioni su membri e ruoli.
- [mobile/src/app/agenda.tsx](../mobile/src/app/agenda.tsx) — selezione gruppo, titolo e icona,
  apertura del link esterno.
- [mobile/src/app/cambia-password.tsx](../mobile/src/app/cambia-password.tsx) — modulo cambio
  password.
- [backend/auth/change-password.php](../backend/auth/change-password.php) — endpoint autenticato
  per la modifica della password.
- [mobile/src/app/login.tsx](../mobile/src/app/login.tsx) e
  [mobile/package.json](../mobile/package.json) — username vuoto e opzione di memorizzazione;
  AsyncStorage è una dipendenza aggiunta.
- [mobile/README.md](../mobile/README.md) — documentazione aggiornata dei permessi e delle
  funzionalità recenti.

## Verifiche già eseguite

- `docker exec app_expo npx tsc --noEmit` — completato.
- `docker exec app_expo npm run lint` — completato.
- `php -l backend/api/gruppi.php` e `php -l backend/auth/change-password.php` — nessun errore
  sintattico.
- Nel browser è stato verificato un account con ruolo globale **Utente** e ruolo
  **Amministratore** nel gruppo: la gestione utenti non appare, mentre il pulsante
  **Nuovo impegno** è disponibile.
- La memorizzazione dello username è stata provata dopo reload; il dato temporaneo di test è
  stato rimosso.
- Il menu è stato verificato visivamente: **Cambia password** ed **Esci** sono ancorati insieme
  in fondo al pannello, nell'ordine richiesto.

## Punti da considerare alla ripresa

- Il cambio password non invalida eventuali token già emessi su altri dispositivi: i token sono
  stateless e durano sette giorni. Valutare in futuro una strategia di revoca sessioni se
  necessaria.
- Dopo l'installazione di AsyncStorage, npm ha segnalato tre vulnerabilità moderate nella
  scansione complessiva delle dipendenze; non è stata eseguita una correzione automatica.
- La sessione browser condivisa è volatile e può essere riportata al login da un reload; non
  usarla come fonte persistente di dati o credenziali.
