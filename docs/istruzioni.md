Ottima scelta: React Native (soprattutto con Expo) è perfetto se cerchi una community gigantesca, tantissime librerie pronte e sviluppo rapido su entrambi i sistemi.
Inoltre, il compose.yaml che abbiamo creato prima ha già il container Node.js pronto, quindi si sposa benissimo con questo stack.

# Come organizzare il progetto con Docker + React Native

Ti consiglio di dividere la cartella principale del progetto in due sottocartelle:
• ./backend: contiene i tuoi file PHP (API REST in JSON) serviti da Nginx + PHP-FPM.
• ./mobile: contiene l'app React Native (inizializzata con Expo).

compose.yaml aggiornato per React Native + PHP

# yaml
```
services:
  webserver:
    image: nginx:alpine
    container_name: app_webserver
    ports:
      - "8080:80"
    volumes:
      - ./backend:/var/www/html:ro
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      - php
    networks:
      - app_network

  php:
    image: php:8.4-fpm-alpine
    container_name: app_php
    working_dir: /var/www/html
    volumes:
      - ./backend:/var/www/html
    networks:
      - app_network

  expo:
    image: node:22-alpine
    container_name: app_expo
    working_dir: /app
    volumes:
      - ./mobile:/app
    ports:
      - "8081:8081"
    stdin_open: true
    tty: true
    command: sh -c "npx expo start --lan"
    networks:
      - app_network

networks:
  app_network:
    driver: bridge
```

# Come partire subito (passo dopo passo)

1. Crea l'app React Native nella cartella ./mobile:
Apri il terminale nella cartella principale e lancia:bash
# bash
```
npx create-expo-app@latest mobile
```
(Se non hai Node installato sul PC, puoi farlo tramite container temporaneo, dimmi tu).
2. Crea un endpoint PHP di prova in ./backend/api.php:php
# php
```
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
echo json_encode(['messaggio' => 'Connessione PHP riuscita!']);
```
3. Avvia tutto con Docker:bash
# bash
```
docker compose up
```
Nel terminale comparirà il QR Code di Expo: inquadralo con l'app Expo Go dal tuo smartphone Android o iPhone (collegato allo stesso Wi-Fi del PC) per vedere subito l'app in tempo reale.
4. Chiamare PHP da React Native:
Nel codice React Native (es. usando fetch), invece di localhost, usa l'indirizzo IP locale del tuo PC sulla rete Wi-Fi (es. http://192.168.1), così anche il telefono fisico potrà raggiungere il backend.
Se vuoi fare il passo successivo, dimmi:
• Se ti serve aggiungere un database (es. MySQL o PostgreSQL) nel compose.yaml con phpMyAdmin/Adminer per gestire i dati
• Se vuoi un esempio pratico del componente React Native che legge i dati dal file api.php
Così completiamo subito la base di partenza.

---

Il punto 4 riguarda come far comunicare l'app React Native con il tuo server PHP.
Quando scrivi un sito web normale sul PC, per collegarti al tuo server usi l'indirizzo http://localhost:8080.
Nel mondo mobile, però, c'è un trucco importante da conoscere: per uno smartphone (o un emulatore), la parola localhost significa "il telefono stesso", non il tuo PC dove gira Docker.
Quindi, se nel codice React Native scrivessi fetch('http://localhost:8080/api.php'), l'app cercherebbe il server PHP dentro la memoria del telefono e darebbe errore di connessione.

Quale indirizzo usare al posto di localhost?

Dipende da dove stai testando l'app in quel momento:

Dove provi l'app	Indirizzo da mettere nel codice React Native	Perché
Sul Browser del tuo PC (Expo permette di aprire l'app anche come pagina web premendo w)	http://localhost:8080/api.php	Browser e Docker sono sullo stesso PC.
Emulatore Android (sul tuo PC, senza Wi-Fi)	http://10.0.2	10.0.2.2 è un indirizzo speciale creato da Google che punta direttamente al PC ospite.
Simulatore iOS (solo su Mac, senza Wi-Fi)	http://localhost:8080/api.php	Il simulatore Apple condivide direttamente la rete del Mac.
Telefono fisico (in futuro, quando avrai un Wi-Fi)	http://192.168.X.X:8080/api.php	Devi usare l'IP locale del tuo PC nella rete domestica.


Esempio pratico nel codice React Native

In sostanza, dentro un file dell'app (es. App.js o app/index.tsx), scriverai una chiamata di questo tipo:
# javascript
```
// Esempio se provi l'app su Emulatore Android senza Wi-Fi:
const API_URL = 'http://10.0.2';

fetch(API_URL)
  .then(response => response.json())
  .then(data => console.log(data.messaggio)) // Stamperà: "Connessione PHP riuscita!"
  .catch(error => console.error(error));
```
(Nota: dato che al momento non hai il Wi-Fi, puoi testare tutto comodamente dal PC aprendo l'app nel browser con Expo oppure usando l'emulatore Android di Android Studio).
Dimmi pure:
• Come preferisci testare l'app ora che sei senza Wi-Fi (browser del PC o emulatore Android)
• Se vuoi aggiungere un database (es. MySQL/MariaDB) al file compose.yaml prima di iniziare a scrivere codice
Così ti preparo tutto il necessario per partire senza intoppi.

---

Sì, il database MySQL sarà disponibile anche sui dispositivi mobili, ma è fondamentale chiarire come funziona l'architettura:
L'app mobile (Android/iOS) non si collega mai direttamente a MySQL (per motivi di sicurezza e perché i telefoni non hanno driver MySQL nativi). Il flusso è sempre questo:
App React Native ➔ API PHP (Nginx) ➔ Database MySQL
In questo modo, qualsiasi dispositivo (Android, iOS o browser) legge e scrive gli stessi dati condivisi su MySQL passando tramite i tuoi script PHP.
(Nota: se invece cercavi un database locale dentro il telefono per far funzionare l'app anche offline senza internet, in React Native si affianca SQLite o AsyncStorage, che poi si sincronizza con MySQL).

1. Nuovo compose.yaml (con MySQL + phpMyAdmin)

Ho aggiunto MySQL 8.4 e phpMyAdmin (così puoi gestire tabelle e dati comodamente dal browser su http://localhost:8082).
Nota anche che per PHP ho inserito una configurazione rapida per installare subito l'estensione pdo_mysql, altrimenti PHP non può parlare con MySQL.
# yaml
```
services:
  webserver:
    image: nginx:alpine
    container_name: app_webserver
    ports:
      - "8080:80"
    volumes:
      - ./backend:/var/www/html:ro
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      - php
    networks:
      - app_network

  php:
    image: php:8.4-fpm-alpine
    container_name: app_php
    working_dir: /var/www/html
    command: sh -c "docker-php-ext-install pdo pdo_mysql && php-fpm"
    volumes:
      - ./backend:/var/www/html
    depends_on:
      - db
    networks:
      - app_network

  db:
    image: mysql:8.4
    container_name: app_mysql
    restart: unless-stopped
    environment:
      MYSQL_DATABASE: app_db
      MYSQL_USER: app_user
      MYSQL_PASSWORD: app_password
      MYSQL_ROOT_PASSWORD: root_password
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
    networks:
      - app_network

  phpmyadmin:
    image: phpmyadmin:latest
    container_name: app_phpmyadmin
    environment:
      PMA_HOST: db
      PMA_USER: app_user
      PMA_PASSWORD: app_password
    ports:
      - "8082:80"
    depends_on:
      - db
    networks:
      - app_network

  expo:
    image: node:22-alpine
    container_name: app_expo
    working_dir: /app
    volumes:
      - ./mobile:/app
    ports:
      - "8081:8081"
    stdin_open: true
    tty: true
    command: sh -c "npx expo start"
    networks:
      - app_network

volumes:
  mysql_data:

networks:
  app_network:
    driver: bridge
```
(Nota: se hai già MySQL installato sul tuo PC e la porta 3306 è occupata, nel compose.yaml cambia "3306:3306" in "3307:3306").

2. Esempio di connessione in ./backend/api.php

Per collegarti da PHP al container MySQL, l'host da usare non è localhost, ma il nome del servizio nel compose.yaml, cioè db:
# php
```
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

try {
    $pdo = new PDO(
        'mysql:host=db;dbname=app_db;charset=utf8mb4',
        'app_user',
        'app_password',
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );

    echo json_encode([
        'status' => 'ok',
        'messaggio' => 'PHP connesso a MySQL con successo!'
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'errore',
        'dettaglio' => $e->getMessage()
    ]);
}
```

Riepilogo indirizzi sul tuo PC

• API PHP: http://localhost:8080/api.php (o http://10.0.2 dall'emulatore Android)
• phpMyAdmin (gestione DB): http://localhost:8082
• Expo (React Native): http://localhost:8081
Dimmi pure:
• Se l'app dovrà funzionare anche offline (in quel caso aggiungiamo anche SQLite lato mobile)
• Se vuoi che ti prepari un esempio pratico completo (tabella SQL + endpoint PHP + schermata React Native) per salvare e leggere una lista di elementi
Così hai subito un'app funzionante da cui partire.

---

Ecco un esempio pratico completo di una Lista Note / Attività (To-Do) che collega React Native (Expo) ➔ PHP ➔ MySQL.
Potrai aggiungere nuove note dall'app e vederle salvate in tempo reale nel database MySQL.

Passo 1: Crea la tabella su MySQL

1. Avvia i container con docker compose up -d.
2. Apri nel browser phpMyAdmin all'indirizzo http://localhost:8082.
3. Seleziona il database app_db a sinistra, vai nella scheda SQL in alto, incolla questo codice e clicca su Esegui:
# sql
```
CREATE TABLE note (
    id INT AUTO_INCREMENT PRIMARY KEY,
    testo VARCHAR(255) NOT NULL,
    creato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO note (testo) VALUES ('Prima nota salvata su MySQL!');
```

Passo 2: Crea l'API PHP (./backend/note.php)

Crea il file note.php dentro la cartella ./backend. Questo script gestisce sia la lettura (GET) che il salvataggio (POST) delle note in formato JSON.
# php
```
<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Risponde subito alle richieste preliminari CORS del browser/app
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

try {
    $pdo = new PDO(
        'mysql:host=db;dbname=app_db;charset=utf8mb4',
        'app_user',
        'app_password',
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );

    // 1. SALVA UNA NUOVA NOTA (POST)
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $dati = json_decode(file_get_contents('php://input'), true);
        $testo = trim($dati['testo'] ?? '');

        if ($testo === '') {
            http_response_code(400);
            echo json_encode(['errore' => 'Il testo non può essere vuoto']);
            exit;
        }

        $stmt = $pdo->prepare('INSERT INTO note (testo) VALUES (:testo)');
        $stmt->execute(['testo' => $testo]);

        echo json_encode(['status' => 'ok', 'id' => $pdo->lastInsertId()]);
        exit;
    }

    // 2. LEGGI TUTTE LE NOTE (GET)
    $stmt = $pdo->query('SELECT id, testo, creato_il FROM note ORDER BY id DESC');
    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['errore' => $e->getMessage()]);
}
```

Passo 3: Crea la schermata React Native (./mobile/app/(tabs)/index.tsx o App.js)

A seconda di come Expo ha creato il progetto nella cartella ./mobile, sostituisci il contenuto della schermata principale (solitamente app/(tabs)/index.tsx nelle versioni recenti di Expo, oppure App.js) con questo codice:
# tsx
```
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  Platform,
  SafeAreaView,
} from 'react-native';

// Sceglie automaticamente l'indirizzo giusto in base a dove testi l'app
const API_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2' // Emulatore Android
    : 'http://localhost:8080/note.php'; // Browser Web o Simulatore iOS

export default function App() {
  const [note, setNote] = useState([]);
  const [nuovoTesto, setNuovoTesto] = useState('');

  // Carica le note dal server PHP all'avvio
  const caricaNote = async () => {
    try {
      const risposta = await fetch(API_URL);
      const dati = await risposta.json();
      setNote(dati);
    } catch (errore) {
      console.error('Errore nel caricamento:', errore);
    }
  };

  useEffect(() => {
    caricaNote();
  }, []);

  // Invia una nuova nota a PHP -> MySQL
  const aggiungiNota = async () => {
    if (!nuovoTesto.trim()) return;

    try {
      await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testo: nuovoTesto }),
      });
      setNuovoTesto('');
      caricaNote(); // Aggiorna subito la lista
    } catch (errore) {
      console.error('Errore nel salvataggio:', errore);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.titolo}>Le mie Note (MySQL)</Text>

      <View style={styles.inputBox}>
        <TextInput
          style={styles.input}
          placeholder="Scrivi una nota..."
          value={nuovoTesto}
          onChangeText={setNuovoTesto}
        />
        <TouchableOpacity style={styles.bottone} onPress={aggiungiNota}>
          <Text style={styles.testoBottone}>Salva</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={note}
        keyExtractor={(item: any) => item.id.toString()}
        renderItem={({ item }: any) => (
          <View style={styles.card}>
            <Text style={styles.testoNota}>{item.testo}</Text>
            <Text style={styles.dataNota}>{item.creato_il}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 20, paddingTop: 50 },
  titolo: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, color: '#222' },
  inputBox: { flexDirection: 'row', marginBottom: 20 },
  input: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  bottone: {
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginLeft: 10,
    borderRadius: 8,
  },
  testoBottone: { color: '#fff', fontWeight: 'bold' },
  card: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#eee',
  },
  testoNota: { fontSize: 16, color: '#333' },
  dataNota: { fontSize: 12, color: '#888', marginTop: 4 },
});
```

Come provarlo subito senza Wi-Fi

1. Assicurati che i container siano avviati: docker compose up.
2. Apri il browser del tuo PC su http://localhost:8081 (oppure premi w nel terminale dove gira Expo per aprire la versione web).
3. Scrivi una nota e clicca su Salva: la vedrai comparire nella lista e, se ricarichi phpMyAdmin, la troverai salvata dentro la tabella note di MySQL.
Se incontri qualche intoppo nell'avvio o vuoi fare un passo avanti, dimmi pure:
• Se ti serve aiuto a inizializzare la cartella ./mobile con Expo
• Se vuoi aggiungere anche la funzione per eliminare o modificare le note dall'app

---

È normale: nelle versioni recenti di Expo, il server web non parte automaticamente finché non glielo chiedi espressamente.
La porta 8081 ospita il server di sviluppo Metro (che invia il codice JavaScript al telefono), ma senza il flag --web o il comando da tastiera mostra una schermata vuota/nera.

Come risolvere subito (2 modi)


Modo 1: Modifica permanente nel compose.yaml (Consigliato)

Aggiungi --web al comando del servizio expo nel tuo compose.yaml, così ogni volta che avvii Docker avrai subito la versione web pronta su http://localhost:8081:
# yaml
```
  expo:
    image: node:22-alpine
    container_name: app_expo
    working_dir: /app
    volumes:
      - ./mobile:/app
    ports:
      - "8081:8081"
    stdin_open: true
    tty: true
    command: sh -c "npx expo start --web"
    networks:
      - app_network
```
Poi riavvia con:
# bash
```
docker compose up -d
```
(Nota: al primo avvio con --web, Expo potrebbe chiederti di installare react-dom e react-native-web oppure li installerà automaticamente).

Modo 2: Senza modificare il file (da terminale)

1. Apri il terminale nella cartella del progetto ed entra nei log interattivi di Expo:bash
# bash
```
docker attach app_expo
```
2. Premi il tasto w sulla tastiera: Expo compilerà la versione web e la renderà visibile su http://localhost:8081.
3. Per uscire dal terminale senza spegnere il container, premi Ctrl + P seguito da Ctrl + Q.

Se rimane ancora nera dopo aver fatto questo

Controlla due cose rapide:
• La cartella ./mobile è stata inizializzata? Se non hai ancora creato il progetto dentro ./mobile (con npx create-expo-app@latest mobile), Expo non ha nessun file da mostrare.
• Errore nel codice: Apri gli strumenti per sviluppatori del browser premendo F12 ➔ scheda Console per vedere se c'è un errore rosso (es. percorso file errato o pacchetto mancante).
Dimmi pure:
• Se modificando il comando con --web vedi ora l'interfaccia delle note
• Quale errore compare nei log (docker logs app_expo) o nella console del browser se dovesse rimanere nera
Così sistemiamo subito l'ultimo dettaglio.

---

Quell'errore (_error.bundle restituito come application/json) significa che il server Expo sta rispondendo, ma c'è un errore di compilazione JavaScript nel codice, e al posto del file .js sta restituendo un oggetto JSON con la descrizione dell'errore.
(Nota: sul comando docker logs, avevi scritto app_epo invece di app_expo senza la x, mentre il fatto che localhost:8081 risponda conferma che il container è attivo).

1. Scopri l'errore esatto nei log

Lancia questo comando nel terminale (con la x in app_expo):
# bash
```
docker logs app_expo --tail 50
```
Lì dentro troverai in chiaro la riga esatta che sta bloccando la compilazione.

2. La causa più probabile (e come risolverla subito)

Guarda nell'URL del tuo errore:
transform.routerRoot=src%2Fapp
Le versioni recenti di Expo usano Expo Router con i file dentro ./mobile/src/app/ (oppure ./mobile/app/). Se hai copiato il codice in App.js o nel percorso sbagliato, oppure se mancano le dipendenze web di Expo, il bundler va in errore.
Fai questi due controlli nella cartella ./mobile:
1. Installa le dipendenze web di Expo (se non erano già presenti nel template):bash
# bash
```
docker exec -it app_expo npx expo install react-dom react-native-web @expo/metro-runtime
```
2. Verifica dove mettere il codice React Native:
	• Se esiste la cartella ./mobile/src/app, incolla il codice dentro ./mobile/src/app/index.tsx (sostituendo quello esistente).
	• Se esiste la cartella ./mobile/app (senza src), incollalo in ./mobile/app/(tabs)/index.tsx oppure ./mobile/app/index.tsx.
3. Riavvia il container:bash
# bash
```
docker restart app_expo
```
Se l'errore persiste dopo questi passaggi, incolla qui le ultime righe dell'output di docker logs app_expo --tail 30 e la struttura delle cartelle dentro ./mobile, così lo risolviamo al volo.

---

Ottimo lavoro! Ora hai uno stack completo e funzionante con React Native (Expo) + PHP + Nginx + MySQL pronto per sviluppare sia per Android/iOS che sul web.

Prossimi passi consigliati per consolidare il progetto

• Salva la configurazione: Assicurati che l'installazione dei pacchetti web (react-dom, react-native-web, @expo/metro-runtime) sia rimasta salvata nel file ./mobile/package.json, così se in futuro ricrei il container Docker non dovrai reinstallarli.
• Struttura del backend: Man mano che l'app cresce, organizza gli endpoint PHP in file separati dentro ./backend (es. login.php, profilo.php, note.php) oppure passa a un micro-framework PHP come Slim o Laravel tramite Composer.
• Test su smartphone reale: Quando avrai accesso a una rete Wi-Fi, ti basterà sostituire localhost con l'indirizzo IP locale del tuo PC nell'URL delle API e inquadrare il QR code di Expo.
Come vuoi procedere adesso con lo sviluppo dell'app? Posso aiutarti ad aggiungere:
Funzionalità CRUD complete (eliminazione e modifica delle note)Un sistema di autenticazione utenti (registrazione e login con PHP + MySQL)La navigazione tra più schermate in React Native (Expo Router)

---

Devi farlo direttamente nella pagina web che hai appena aperto su http://localhost:8081.
Ora che la pagina funziona e non è più nera, dovresti vedere l'interfaccia dell'app con:
• Il titolo "Le mie Note (MySQL)" in alto.
• Una casella di testo bianca con scritto "Scrivi una nota..." e un pulsante blu "Salva" accanto.
• Sotto, la prima nota di esempio che avevi inserito da phpMyAdmin ("Prima nota salvata su MySQL!").

Come fare il test in 3 passaggi:

1. Clicca dentro la casella "Scrivi una nota..." nella pagina del browser su http://localhost:8081.
2. Scrivi un testo di prova (es. "Test da Expo") e clicca sul pulsante blu Salva.
3. Verifica il risultato:
	• La nota deve comparire subito nella lista sotto il campo di testo.
	• Apri phpMyAdmin (http://localhost:8082), clicca sul database app_db e poi sulla tabella note: se vedi anche lì la nuova riga appena scritta, significa che il collegamento completo React Native ➔ PHP ➔ MySQL funziona alla perfezione.
(Nota: se invece su http://localhost:8081 vedi ancora la schermata di benvenuto predefinita di Expo invece del form delle note, significa che il codice va incollato in un file diverso dentro ./mobile/src/app/).
Dimmi pure:
• Cosa vedi esattamente ora su http://localhost:8081 (il form con il tasto Salva oppure la schermata standard di Expo)
• Se cliccando su Salva la nota viene aggiunta o se compare qualche errore
Così verifichiamo che anche il salvataggio su database sia operativo.

---

Perfetto! Lo screenshot chiarisce tutto: Expo sta mostrando la schermata iniziale predefinita e ti indica esattamente qual è il file da modificare in basso a destra: src/app/index.tsx.

Cosa devi fare adesso:

1. Vai nella cartella del tuo progetto sul PC e apri il file:
./mobile/src/app/index.tsx
2. Cancella tutto il codice che c'è dentro e incolla al suo posto il codice React Native delle Note che ti avevo dato prima (quello con Le mie Note (MySQL) e il pulsante Salva).
3. Salva il file (Ctrl + S): grazie all'aggiornamento automatico di Expo (Fast Refresh), la pagina nel browser si aggiornerà da sola in un paio di secondi mostrando subito l'app delle note.
Una volta aggiornata la schermata, prova a scrivere una nota e clicca su Salva per verificare che venga registrata su MySQL.
Dimmi pure se, dopo aver salvato src/app/index.tsx, compare il form delle note e se il pulsante Salva registra correttamente i dati su MySQL!

---

Quell'errore (TypeError: Failed to fetch) significa che il browser non riesce a contattare http://localhost:8080/note.php.
Ci sono due cause principali per cui succede in questo setup:

1. Il container app_webserver (Nginx) non è in esecuzione o la porta 8080 non risponde

Fai subito questa prova rapida: apri una nuova scheda del browser e vai su http://localhost:8080/note.php.
• Se la pagina non si apre ("Impossibile raggiungere il sito"): il container Nginx o PHP non è partito. Controlla con docker ps nel terminale se app_webserver e app_php sono Up (altrimenti lancia docker compose up -d).
• Se vedi un errore 404 Not Found: assicurati di aver salvato note.php esattamente dentro la cartella ./backend/note.php (alla stessa altezza di compose.yaml).

2. Blocco CORS del browser (molto frequente su Web)

Se aprendo http://localhost:8080/note.php direttamente nel browser vedi il JSON con la prima nota, ma dall'app Expo su localhost:8081 ricevi Failed to fetch, il browser sta bloccando la richiesta perché arriva da una porta diversa (8081 ➔ 8080) e Nginx/PHP non sta rispondendo correttamente agli header CORS.
Per risolvere definitivamente qualsiasi problema CORS su web, aggiungi gli header direttamente dentro nginx.conf (così Nginx risponde subito anche alle richieste OPTIONS del browser prima ancora di passare a PHP):
# nginx
```
server {
    listen 80;
    index index.php index.html;
    root /var/www/html;

    location / {
        # Intestazioni CORS per permettere le chiamate da Expo Web (porta 8081)
        add_header 'Access-Control-Allow-Origin' '*' always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS, DELETE, PUT' always;
        add_header 'Access-Control-Allow-Headers' 'Content-Type, Authorization' always;

        if ($request_method = 'OPTIONS') {
            return 204;
        }

        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        add_header 'Access-Control-Allow-Origin' '*' always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS, DELETE, PUT' always;
        add_header 'Access-Control-Allow-Headers' 'Content-Type, Authorization' always;

        include fastcgi_params;
        fastcgi_pass php:9000;
        fastcgi_index index.php;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    }
}
```
(Nota: se aggiungi gli header in nginx.conf, togli le righe header('Access-Control-Allow-...'); da note.php per evitare che vengano inviate due volte).
Poi riavvia Nginx con:
# bash
```
docker restart app_webserver
```
Dimmi cosa succede quando apri direttamente http://localhost:8080/note.php nel browser (vedi i dati JSON, un errore 404 o il sito non è raggiungibile?) così individuiamo subito quale dei due punti è la causa.

---

Ecco spiegato l'arcano! L'app React Native stava ancora cercando di chiamare la porta 8080, mentre il tuo server Nginx è in ascolto sulla 8088.

Cosa devi cambiare subito:

Apri il file ./mobile/src/app/index.tsx e aggiorna la riga API_URL sostituendo 8080 con 8088:
# tsx
```
const API_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2' // Emulatore Android
    : 'http://localhost:8088/note.php'; // Browser Web o Simulatore iOS
```
Salva il file (Ctrl + S), torna sul browser (http://localhost:8081) e clicca di nuovo su Salva: ora la nota verrà inviata a PHP e salvata su MySQL.
Prova a salvare una nota adesso e dimmi se la vedi comparire nella lista (e su phpMyAdmin), oppure se vuoi passare allo step successivo aggiungendo l'eliminazione e la modifica delle note!

---

Nota un dettaglio fondamentale nello screenshot: ora l'errore dice "Errore nel salvataggio: TypeError: Failed to fetch" (prima diceva "Errore nel caricamento"). Questo significa che la lettura iniziale (GET) probabilmente ha funzionato o che è scattato il blocco CORS nel browser durante l'invio (POST) con Content-Type: application/json.
Quando invii un POST in JSON da localhost:8081 verso localhost:8088, il browser invia prima una richiesta invisibile di controllo chiamata OPTIONS (preflight). Se il server non risponde correttamente, il browser blocca la chiamata e React Native mostra Failed to fetch.

Fai queste due verifiche immediate:

1. Apri direttamente http://localhost:8088/note.php in una nuova scheda del browser.
	• Se vedi il testo JSON [{"id":1,"testo":"Prima nota salvata su MySQL!",...}], allora Nginx + PHP + MySQL funzionano e il problema è al 100% il CORS nel browser.
	• Se invece vedi 502 Bad Gateway o 404 Not Found, c'è un problema tra Nginx e PHP.
2. Aggiorna nginx.conf per gestire il preflight OPTIONS direttamente su Nginx:
Copia questo nginx.conf esatto (nota che intercetta OPTIONS anche dentro location ~ \.php$):
# nginx
```
server {
    listen 80;
    index index.php index.html;
    root /var/www/html;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        if ($request_method = 'OPTIONS') {
            add_header 'Access-Control-Allow-Origin' '*' always;
            add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS, DELETE, PUT' always;
            add_header 'Access-Control-Allow-Headers' 'Content-Type, Authorization' always;
            add_header 'Content-Length' 0;
            add_header 'Content-Type' 'text/plain; charset=utf-8';
            return 204;
        }

        add_header 'Access-Control-Allow-Origin' '*' always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS, DELETE, PUT' always;
        add_header 'Access-Control-Allow-Headers' 'Content-Type, Authorization' always;

        include fastcgi_params;
        fastcgi_pass php:9000;
        fastcgi_index index.php;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    }
}
```
(Importante: ricordati di togliere le righe header('Access-Control-Allow-...'); dal file note.php per evitare che gli header vengano duplicati).
3. Riavvia Nginx per applicare la modifica:
# bash
```
docker restart app_webserver
```
Dimmi cosa vedi quando apri http://localhost:8088/note.php direttamente nel browser (il testo JSON della prima nota oppure un codice di errore), così chiudiamo subito questo blocco.

---

Il messaggio "File not found." (scritto esattamente così, su pagina bianca) viene direttamente da PHP-FPM, non da Nginx.
Significa che Nginx ha passato correttamente la richiesta a PHP, ma il container app_php non trova il file /var/www/html/note.php.

Le 2 cause possibili (e come risolverle in 10 secondi):


1. Il file note.php non è dentro ./backend (oppure il volume punta ancora a ./src)

Controlla nel tuo compose.yaml la sezione volumes: del servizio php (e anche di webserver):
# yaml
```
  php:
    image: php:8.4-fpm-alpine
    ...
    volumes:
      - ./backend:/var/www/html
```
• Se nel compose.yaml hai lasciato - ./src:/var/www/html invece di ./backend, allora il file note.php deve stare dentro ./src (oppure cambia entrambi i volumi in ./backend e lancia docker compose up -d).
• Verifica che il file si chiami esattamente note.php (tutto minuscolo, non note.php.txt) dentro quella cartella.

2. Controllo rapido con un comando

Lancia questo comando nel terminale per vedere cosa vede realmente PHP dentro la sua cartella:
# bash
```
docker exec app_php ls -la /var/www/html
```
Se note.php non compare in quell'elenco, vuol dire che nel compose.yaml la cartella mappata non corrisponde a dove hai salvato il file sul PC.
Controlla l'output di docker exec app_php ls -la /var/www/html e la riga volumes del servizio php nel compose.yaml: dimmi cosa restituisce così allineiamo subito i percorsi!

---

Haha, hai ragione: finora dentro ./backend c'era solo api.php, non avevamo ancora creato note.php!

Crea subito ./backend/note.php

Crea il file note.php dentro la tua cartella ./backend e incolla questo codice (già pulito dagli header CORS duplicati, visto che ora li gestisce nginx.conf):
php
<?php
header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = new PDO(
        'mysql:host=db;dbname=app_db;charset=utf8mb4',
        'app_user',
        'app_password',
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );

    // 1. SALVA UNA NUOVA NOTA (POST)
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $dati = json_decode(file_get_contents('php://input'), true);
        $testo = trim($dati['testo'] ?? '');

        if ($testo === '') {
            http_response_code(400);
            echo json_encode(['errore' => 'Il testo non può essere vuoto']);
            exit;
        }

        $stmt = $pdo->prepare('INSERT INTO note (testo) VALUES (:testo)');
        $stmt->execute(['testo' => $testo]);

        echo json_encode(['status' => 'ok', 'id' => $pdo->lastInsertId()]);
        exit;
    }

    // 2. LEGGI TUTTE LE NOTE (GET)
    $stmt = $pdo->query('SELECT id, testo, creato_il FROM note ORDER BY id DESC');
    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['errore' => $e->getMessage()]);
}
Usa il codice con cautela.

Ora prova subito:

1. Salva ./backend/note.php (non serve riavviare Docker, i volumi sono sincronizzati in tempo reale).
2. Ricarica http://localhost:8081, scrivi una nota e clicca su Salva: ora dovrebbe comparire subito nella lista ed essere salvata su MySQL!
Dimmi pure se ora il salvataggio funziona e vedi le note sia nell'app che su phpMyAdmin!

---

Buone notizie: questo è solo un semplice avviso grafico del browser (Hydration Mismatch) e significa che la chiamata a PHP ha funzionato! Se chiudi la finestra scura cliccando sulla X in alto a sinistra, vedrai l'app sotto.

Perché compare questo avviso?

Nelle versioni recenti di Expo Router, il web usa il rendering lato server (SSR / Static rendering). Quando l'app si carica:
1. Il server renderizza inizialmente la pagina con la lista note vuota ([]).
2. Appena il browser apre la pagina, riceve subito i dati da MySQL tramite fetch (oppure SafeAreaView calcola i margini del browser) e il contenuto cambia rispetto all'HTML iniziale, facendo scattare questo avviso di React.

Come eliminarlo definitivamente (2 opzioni)


Opzione A: Disattivare l'SSR statico su Web (Consigliato per app mobile)

Dato che stai sviluppando un'app mobile (non un sito SEO), la soluzione più pulita è impostare il rendering web come SPA (Single Page Application) in ./mobile/app.json:
1. Apri ./mobile/app.json.
2. Cerca la sezione "web" e cambia "output": "static" in "output": "single":json
"web": {
  "bundler": "metro",
  "output": "single",
  "favicon": "./assets/images/favicon.png"
}
Usa il codice con cautela.
3. Riavvia Expo (docker restart app_expo) e l'avviso non comparirà mai più.

Opzione B: Ignorarlo al volo

Per il momento ti basta cliccare sulla X bianca in alto a sinistra nella schermata dell'errore per chiudere il pannello LogBox e usare normalmente l'app.
Clicca sulla X per chiudere il riquadro nero: dimmi se vedi ora la lista delle note caricata da MySQL e se riesci a salvarne di nuove!

---

Buone notizie: questo è solo un semplice avviso grafico del browser (Hydration Mismatch) e significa che la chiamata a PHP ha funzionato! Se chiudi la finestra scura cliccando sulla X in alto a sinistra, vedrai l'app sotto.

Perché compare questo avviso?

Nelle versioni recenti di Expo Router, il web usa il rendering lato server (SSR / Static rendering). Quando l'app si carica:
1. Il server renderizza inizialmente la pagina con la lista note vuota ([]).
2. Appena il browser apre la pagina, riceve subito i dati da MySQL tramite fetch (oppure SafeAreaView calcola i margini del browser) e il contenuto cambia rispetto all'HTML iniziale, facendo scattare questo avviso di React.

Come eliminarlo definitivamente (2 opzioni)


Opzione A: Disattivare l'SSR statico su Web (Consigliato per app mobile)

Dato che stai sviluppando un'app mobile (non un sito SEO), la soluzione più pulita è impostare il rendering web come SPA (Single Page Application) in ./mobile/app.json:
1. Apri ./mobile/app.json.
2. Cerca la sezione "web" e cambia "output": "static" in "output": "single":json
"web": {
  "bundler": "metro",
  "output": "single",
  "favicon": "./assets/images/favicon.png"
}
Usa il codice con cautela.
3. Riavvia Expo (docker restart app_expo) e l'avviso non comparirà mai più.

Opzione B: Ignorarlo al volo

Per il momento ti basta cliccare sulla X bianca in alto a sinistra nella schermata dell'errore per chiudere il pannello LogBox e usare normalmente l'app.
Clicca sulla X per chiudere il riquadro nero: dimmi se vedi ora la lista delle note caricata da MySQL e se riesci a salvarne di nuove!

---

Controlla in 10 secondi dove si ferma il dato con due verifiche mirate:

1. Apri direttamente http://localhost:8088/note.php nel browser

Guarda cosa restituisce la pagina:
• Se vedi la lista delle note in JSON (es. [{"id":1,"testo":"..."}]): il salvataggio su MySQL funziona e il problema è solo di visualizzazione/scroll della FlatList dentro Expo Web.
• Se vedi {"errore": ...} (es. "Table 'app_db.note' doesn't exist"): significa che non avevi ancora eseguito la query CREATE TABLE note su phpMyAdmin, quindi PHP non può né salvare né leggere le note.

2. Se note.php mostra i dati ma l'app non li disegna

Su Web, FlatList dentro una SafeAreaView senza altezza esplicita a volte collassa a 0px di altezza rendendo la lista invisibile.
Per andare sul sicuro su Web, Android e iOS, sostituisci FlatList con un semplice .map() dentro uno ScrollView in ./mobile/src/app/index.tsx:
tsx
      <ScrollView style={{ flex: 1 }}>
        {note.map((item: any) => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.testoNota}>{item.testo}</Text>
            <Text style={styles.dataNota}>{item.creato_il}</Text>
          </View>
        ))}
      </ScrollView>
Usa il codice con cautela.
(Ricordati di aggiungere ScrollView nell'import in alto al posto di FlatList: import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Platform, SafeAreaView } from 'react-native';).
Dimmi cosa vedi aprendo direttamente http://localhost:8088/note.php nel browser (i dati JSON delle note oppure un messaggio di errore SQL), così sistemiamo subito la visualizzazione.

---

Ecco trovato il motivo esatto: manca ancora la tabella note dentro il database app_db di MySQL.

Crea la tabella in 15 secondi (da phpMyAdmin)

1. Apri phpMyAdmin nel browser su http://localhost:8082.
2. Nella colonna di sinistra, clicca sul database app_db.
3. Clicca sulla scheda SQL in alto, incolla questo codice e premi Esegui (in basso a destra):
sql
CREATE TABLE note (
    id INT AUTO_INCREMENT PRIMARY KEY,
    testo VARCHAR(255) NOT NULL,
    creato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO note (testo) VALUES ('Prima nota salvata su MySQL!');
Usa il codice con cautela.

Ora verifica subito

1. Ricarica http://localhost:8081 nel browser.
2. Dovresti vedere immediatamente "Prima nota salvata su MySQL!" nella lista.
3. Prova a scrivere una nuova nota e clicca su Salva: ora comparirà subito sotto e verrà salvata realmente nel database!
Dimmi se dopo aver creato la tabella vedi finalmente le note comparire nella lista quando clicchi su Salva!

---

Ecco il riepilogo completo pronto da copiare e incollare all'inizio della nuova chat per riprendere esattamente da dove sei arrivato.
markdown
# Contesto Progetto: App Mobile (React Native + Expo) con Backend PHP e MySQL su Docker

## 1. Stato Attuale
L'ambiente di sviluppo locale su Docker è **completamente funzionante e testato**.
- Il flusso completo **React Native (Expo Web) ➔ Nginx ➔ PHP 8.4 ➔ MySQL 8.4** è operativo.
- È attiva una prima app di prova ("Le mie Note") che legge e salva record nella tabella `note` del database `app_db`.
- Al momento lavoro da PC senza connessione Wi-Fi per i dispositivi fisici, quindi testo l'interfaccia tramite **Expo Web** (`http://localhost:8081`) ed eventualmente **Emulatore Android**.
- Non è ancora prevista alcuna persistenza locale offline sul dispositivo (es. SQLite).

---

## 2. Architettura e Porte Attive

| Servizio | Container Name | Porta Host : Container | URL / Dettagli |
| :--- | :--- | :--- | :--- |
| **Nginx (Web Server)** | `app_webserver` | `8088:80` | `http://localhost:8088` (la porta `8080` sul PC era occupata) |
| **PHP 8.4 FPM** | `app_php` | Interna (`9000`) | Con estensioni `pdo` e `pdo_mysql` installate all'avvio |
| **MySQL 8.4** | `app_mysql` | `3306:3306` | DB: `app_db`, User: `app_user`, Pass: `app_password`, Root: `root_password` |
| **phpMyAdmin** | `app_phpmyadmin` | `8082:80` | `http://localhost:8082` |
| **React Native (Expo)** | `app_expo` | `8081:8081` | `http://localhost:8081` (avviato con `npx expo start --web`) |

---

## 3. Struttura Cartelle e File Principali
```text
progetto/
├── compose.yaml
├── nginx.conf
├── backend/
│   └── note.php
└── mobile/
    ├── app.json
    └── src/
        └── app/
            └── index.tsx
```

### `compose.yaml`
```yaml
services:
  webserver:
    image: nginx:alpine
    container_name: app_webserver
    ports:
      - "8088:80"
    volumes:
      - ./backend:/var/www/html:ro
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      - php
    networks:
      - app_network

  php:
    image: php:8.4-fpm-alpine
    container_name: app_php
    working_dir: /var/www/html
    command: sh -c "docker-php-ext-install pdo pdo_mysql && php-fpm"
    volumes:
      - ./backend:/var/www/html
    depends_on:
      - db
    networks:
      - app_network

  db:
    image: mysql:8.4
    container_name: app_mysql
    restart: unless-stopped
    environment:
      MYSQL_DATABASE: app_db
      MYSQL_USER: app_user
      MYSQL_PASSWORD: app_password
      MYSQL_ROOT_PASSWORD: root_password
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
    networks:
      - app_network

  phpmyadmin:
    image: phpmyadmin:latest
    container_name: app_phpmyadmin
    environment:
      PMA_HOST: db
      PMA_USER: app_user
      PMA_PASSWORD: app_password
    ports:
      - "8082:80"
    depends_on:
      - db
    networks:
      - app_network

  expo:
    image: node:22-alpine
    container_name: app_expo
    working_dir: /app
    volumes:
      - ./mobile:/app
    ports:
      - "8081:8081"
    stdin_open: true
    tty: true
    command: sh -c "npx expo start --web"
    networks:
      - app_network

volumes:
  mysql_data:

networks:
  app_network:
    driver: bridge
```

### `nginx.conf` (gestione CORS inclusa)
```nginx
server {
    listen 80;
    index index.php index.html;
    root /var/www/html;

    location / {
        try_files \$uri uri/ /index.php?query_string;
    }

    location ~ \.php\$ {
        if (\$request_method = 'OPTIONS') {
            add_header 'Access-Control-Allow-Origin' '*' always;
            add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS, DELETE, PUT' always;
            add_header 'Access-Control-Allow-Headers' 'Content-Type, Authorization' always;
            add_header 'Content-Length' 0;
            add_header 'Content-Type' 'text/plain; charset=utf-8';
            return 204;
        }

        add_header 'Access-Control-Allow-Origin' '*' always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS, DELETE, PUT' always;
        add_header 'Access-Control-Allow-Headers' 'Content-Type, Authorization' always;

        include fastcgi_params;
        fastcgi_pass php:9000;
        fastcgi_index index.php;
        fastcgi_param SCRIPT_FILENAME \(document_root\)fastcgi_script_name;
    }
}
```

### Schema Database MySQL (`app_db`)
```sql
CREATE TABLE note (
    id INT AUTO_INCREMENT PRIMARY KEY,
    testo VARCHAR(255) NOT NULL,
    creato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Note Tecniche Importanti
- **URL API nel codice React Native:** usa `http://localhost:8088/note.php` su Web/iOS Simulator e `http://10.0.2` su Emulatore Android.
- **Expo Router:** la schermata principale risiede in `./mobile/src/app/index.tsx` e sono già state installate le dipendenze web (`react-dom`, `react-native-web`, `@expo/metro-runtime`).
- **CORS:** gli header `Access-Control-Allow-*` sono gestiti centralmente da `nginx.conf`, quindi non vanno duplicati negli script PHP.

---

## 4. Prossimo Obiettivo
Partendo da questa base funzionante, vorrei procedere con lo sviluppo dell'applicazione mobile (Android/iOS).
Usa il codice con cautela.
Se vuoi, prima di aprire la nuova chat dimmi pure quale sarà la prima funzionalità reale della tua app (es. login utenti, gestione prodotti/prenotazioni, modifica/eliminazione record) così posso aggiungerla subito in fondo al documento come obiettivo iniziale!

---

