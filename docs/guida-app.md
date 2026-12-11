# Guida all'uso di Agenda

Questa guida descrive le funzioni attualmente disponibili nell'app Agenda, sia da browser sia
dall'app mobile. Le operazioni disponibili dipendono dal ruolo globale dell'account e dal ruolo
assegnato all'utente in ciascun gruppo.

## Ruoli e autorizzazioni

I ruoli globali e quelli assegnati nei gruppi sono distinti:

| Profilo | Funzioni principali |
| --- | --- |
| **Amministratore di sistema** | Gestisce tutti gli account e i ruoli, le impostazioni globali, tutti i gruppi e le loro associazioni. Può consultare tutte le Agende, ma non creare, modificare o eliminare impegni. |
| **Gestore gruppi** | Può creare gruppi. Nei gruppi di cui è gestore può modificare i dati del gruppo, gestire gli utenti e creare, modificare ed eliminare impegni. Non accede alle impostazioni globali né amministra gli account a livello applicativo. |
| **Utente** | Consulta le Agende dei gruppi a cui è stato assegnato e gli impegni visibili a tutti o per i quali è stato invitato. Non può modificare gruppi o impegni. |

Il ruolo globale determina le autorizzazioni sull'applicazione; il ruolo nel gruppo determina
le autorizzazioni in quello specifico gruppo. Un utente con ruolo globale **Utente**, per esempio,
può essere **Gestore gruppi** di un gruppo senza diventare amministratore di sistema.

L'amministratore di sistema non viene aggiunto come membro dei gruppi: può comunque consultarne
le Agende e gestire le impostazioni dei gruppi. Il gestore può agire soltanto nei gruppi ai quali
è associato con il ruolo **Gestore gruppi**.

## Accesso e navigazione

1. Accedi con username oppure indirizzo e-mail e password.
2. Seleziona **Ricorda username o email** per salvare lo username su quel dispositivo; la password
   non viene salvata. L'icona accanto al campo password permette di mostrarla o nasconderla.
3. Dopo l'accesso, l'amministratore di sistema apre la **Dashboard**; gestori e utenti aprono
   l'**Agenda**. La Dashboard resta raggiungibile dal menu.
4. Dal menu laterale si raggiungono Dashboard, Agenda, Configurazione (se autorizzati), cambio
   password e uscita.

## Funzioni comuni

### Dashboard

La Dashboard mostra il testo e l'immagine configurati dall'amministratore di sistema. Se non sono
stati impostati, l'app mostra un testo o un riquadro sostitutivo.

### Agenda

La schermata Agenda mostra il calendario mensile e gli impegni del giorno selezionato.

- Usa le frecce per cambiare mese e seleziona un giorno nel calendario per mostrarne gli impegni.
- Il selettore dei gruppi permette di cambiare Agenda; se l'elenco è lungo, cerca il gruppo per nome.
- Un utente vede solo i gruppi di cui è membro. Il gestore vede i gruppi che amministra e
  l'amministratore di sistema può selezionare tutti i gruppi.
- Se configurato, il collegamento esterno del gruppo è apribile dall'icona del gruppo.
- L'amministratore di sistema e il gestore possono espandere l'elenco delle persone pertinenti
  all'impegno con **Mostra utenti del gruppo**. Per gli impegni limitati agli invitati, l'elenco
  riguarda gli utenti invitati.

#### Visibilità degli impegni

Un impegno può essere visibile a tutti i membri attivi del gruppo oppure soltanto agli utenti
selezionati. Quando è limitato agli invitati, il creatore mantiene sempre accesso all'impegno.
L'amministratore di sistema può consultare gli impegni di tutti i gruppi indipendentemente da
questa impostazione; resta in sola lettura.

#### Creare o modificare un impegno

Il gestore del gruppo selezionato usa **Nuovo impegno** oppure **Modifica** su un impegno esistente.
Il modulo permette di impostare:

- titolo obbligatorio e note facoltative;
- impegno per l'intera giornata oppure con orari;
- data di inizio e di fine, anche su più giorni;
- visibilità a tutti i membri oppure solo a utenti selezionati.

Premi **Salva** per applicare le modifiche. Per eliminare un impegno usa **Elimina** e conferma
l'operazione. Le modifiche e le eliminazioni sono consentite solo ai gestori del gruppo.

### Cambio password

Dal menu apri **Cambia password**. Inserisci la password attuale, la nuova password (almeno otto
caratteri) e la conferma. La nuova password deve essere diversa da quella attuale.
Se non ricordi la password, chiedi all'amministratore di sistema di aggiornarla dalla gestione
utenti.

## Amministratore di sistema

### Gestire utenti e account

Apri **Configurazione → Impostazioni globali → Utenti** per:

- creare account e assegnare un ruolo globale;
- modificare i dati, il ruolo e lo stato di un account;
- reinviare l'invito a un account in attesa di conferma o con invito scaduto;
- eliminare un account, quando consentito.

La creazione da questa schermata crea l'account ma non lo assegna a un gruppo; l'associazione si
gestisce successivamente da **Configurazione → Gruppi**.

La schermata distingue il ruolo globale dell'account dallo stato: **In attesa** e **Rifiutato**
indicano rispettivamente un invito non ancora confermato e uno scaduto. Gli account non attivi
non possono accedere.

### Gestire gruppi e relativi utenti

Da **Configurazione → Gruppi** l'amministratore può creare gruppi, modificarne titolo, descrizione,
icona e collegamento esterno, e gestire i membri. Può aggiungere account attivi esistenti, creare
nuovi account e assegnare i ruoli nel gruppo. Il ruolo di amministratore di sistema non è
assegnabile come ruolo di membro.

Un gruppo creato dall'amministratore non lo aggiunge automaticamente tra i suoi membri. Le
associazioni e i ruoli possono essere gestiti in un secondo momento.

### Impostazioni globali

Da **Configurazione → Impostazioni globali** sono disponibili:

- **Database**: configurare host, porta, utente, password, schema e connessione TLS; provare la
  connessione e salvare la configurazione. Dopo il salvataggio è richiesto un nuovo accesso.
- **APP**: modificare il testo e l'immagine della Dashboard.
- **Ruoli**: creare, modificare ed eliminare ruoli globali secondo i vincoli dell'app. Il ruolo
  amministratore di sistema e il ruolo Gestore gruppi sono protetti; un ruolo assegnato non può
  essere eliminato finché ci sono account che lo utilizzano.
- **Utenti**: aprire la gestione degli account descritta sopra.

## Gestore gruppi

### Creare e gestire gruppi

Il gestore apre **Configurazione → Gruppi**. Può creare un gruppo e viene aggiunto automaticamente
come primo gestore del gruppo creato. Può quindi modificare i dati dei gruppi di cui è gestore:
titolo, descrizione, icona quadrata PNG/JPG e URL esterno HTTP/HTTPS.

Il pulsante **Apri Agenda del gruppo** porta all'Agenda corrispondente. Non sono disponibili le
impostazioni globali né la gestione dei ruoli globali degli account.

### Gestire gli utenti dei gruppi

Apri **Configurazione → Utenti** (schermata **Utenti dei gruppi**) per selezionare uno dei gruppi
di cui sei gestore.

- **Aggiungere un account attivo esistente**: cercalo per nome, username o e-mail e premi **+**.
  Può essere già membro di altri gruppi; non può essere un amministratore di sistema né essere
  già associato al gruppo selezionato.
- **Creare un nuovo account per il gruppo**: premi **Nuovo utente**, compila i dati e verifica
  l'e-mail. L'account viene aggiunto al gruppo con ruolo globale Utente e resta in attesa finché
  la persona non conferma l'invito.
- **Rimuovere un membro**: premi **−** e conferma. L'account non viene eliminato dal sistema;
  vengono revocate anche le sue autorizzazioni esplicite agli impegni del gruppo. Per mantenere
  il gruppo gestibile, non è possibile rimuoverne l'ultimo gestore.
- **Reinviare un invito**: per un account in attesa o con invito scaduto, usa l'azione di reinvio
  disponibile accanto al membro.

Il gestore può aggiungere e rimuovere membri, ma la gestione dei ruoli nel gruppo resta
all'amministratore di sistema.

## Utente

Un utente accede all'Agenda e può scegliere tra i gruppi ai quali è stato assegnato. Può consultare
gli impegni visibili a tutti i membri del gruppo e quelli per i quali è stato selezionato come
invitato. Non può visualizzare le Agende degli altri gruppi, gestire i membri o modificare gli
impegni. Può aprire la Dashboard dal menu e cambiare la propria password.

## Inviti e posta elettronica

### Conferma del nuovo account

Quando un amministratore di sistema crea un account o un gestore crea un nuovo utente per un
gruppo, l'app accoda un'e-mail di conferma. Il collegamento:

- porta alla schermata **Conferma account**;
- è valido per 60 minuti;
- attiva l'account dopo la conferma, consentendo poi di accedere con le credenziali create.
  Se l'account è già attivo, la schermata informa che la conferma è già avvenuta.

Se il collegamento è scaduto, l'account risulta **Rifiutato** e un amministratore di sistema o il
gestore del gruppo può reinviare l'invito. Gli account già esistenti e attivi possono essere
aggiunti direttamente ai gruppi senza una nuova conferma e-mail.

### Notifiche degli impegni

L'app accoda anche notifiche e-mail relative agli impegni. Quando un impegno viene creato o
modificato, ricevono un invito le persone che diventano destinatarie; chi non è più destinatario
riceve una notifica di rimozione. In caso di eliminazione dell'impegno, la notifica di rimozione
è inviata ai destinatari precedenti. Gli impegni visibili a tutti coinvolgono i membri attivi del
gruppo; quelli riservati riguardano gli utenti selezionati.

### Requisiti di invio sul server

L'invio è asincrono: l'app accoda i messaggi e un servizio worker li invia. Per il funzionamento
in ambiente online l'amministratore del server deve configurare l'URL pubblico dell'app e il
servizio SMTP, avviare il worker e verificare che la casella del destinatario non blocchi i
messaggi. In caso di errore SMTP, il worker riprova dopo cinque minuti. In particolare, il backend
usa le variabili `APP_PUBLIC_URL`, `SMTP_HOST`, `SMTP_PORT`,
`SMTP_ENCRYPTION`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM_ADDRESS` e `MAIL_FROM_NAME`.
I valori effettivi dipendono dal provider e non vanno inseriti in questa guida.

Se non arriva un invito, controllare anche la cartella spam e chiedere all'amministratore o al
gestore di reinviarlo. La schermata mostra che il messaggio è stato accodato: questo non garantisce
da solo che il provider SMTP lo abbia consegnato.
