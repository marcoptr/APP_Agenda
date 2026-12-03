# Contesto Progetto: App Mobile (React Native + Expo) con Backend PHP e MySQL su Docker

## 1. Stato Attuale e Obiettivo
- **Infrastruttura Docker:** Completamente funzionante e testata (**React Native Expo Web ➔ Nginx ➔ PHP 8.4 ➔ MySQL 8.4**).
- **Fase attuale:** Implementazione del modulo di **Autenticazione (Login)** e **Gestione Utenti (Pannello Admin CRUD)**.
- **Stato lavori:**
  - **Database MySQL (`app_db`):** Create le tabelle `ruoli` e `utenti`.
  - **Backend PHP (`backend/`):** Creati i file `config/db.php` (con seeding automatico dell'utente `admin` / `admin123`), `auth/login.php` e `api/utenti.php`.
  - **Frontend Mobile (`mobile/src/`):** Creati i file per il flusso Login ➔ Dashboard ➔ Gestione Utenti, ma al momento del caricamento su Expo Web (`http://localhost:8081`) veniva ancora visualizzata la vecchia schermata delle note del template iniziale.
- **Prossimo passo immediato in VS Code:** Ispezionare `mobile/src/`, ripulire eventuali residui del vecchio template Expo/Note (`components/`, `app/(tabs)/`, ecc.), verificare che `_layout.tsx` reindirizzi correttamente a `/login` e testare l'intero flusso end-to-end.

---

## 2. Architettura Docker e Porte Attive

| Servizio | Container Name | Porta Host : Container | URL / Dettagli |
| :--- | :--- | :--- | :--- |
| **Nginx (Web Server)** | `app_webserver` | `8088:80` | `http://localhost:8088` |
| **PHP 8.4 FPM** | `app_php` | Interna (`9000`) | Con estensioni `pdo` e `pdo_mysql` |
| **MySQL 8.4** | `app_mysql` | `3306:3306` | DB: `app_db`, User: `app_user`, Pass: `app_password`, Root: `root_password` |
| **phpMyAdmin** | `app_phpmyadmin` | `8082:80` | `http://localhost:8082` |
| **React Native (Expo)** | `app_expo` | `8081:8081` | `http://localhost:8081` (`npx expo start --web`) |

*(Nota operativa: per fermare Docker senza perdere i dati del volume `mysql_data`, usare sempre `docker compose down` oppure `docker compose stop`, **mai** `docker compose down -v`).*

---

## 3. Struttura Cartelle del Progetto

```text
progetto/
├── compose.yaml
├── nginx.conf
├── docs/
├── backend/
│   ├── config/
│   │   └── db.php          # Connessione PDO + Seeding automatico admin (admin / admin123)
│   ├── auth/
│   │   └── login.php       # POST login, verifica password_verify(), genera token HMAC
│   └── api/
│       └── utenti.php      # CRUD utenti (GET, POST, PUT, DELETE) protetto per id_ruolo = 1
└── mobile/
    ├── app.json
    ├── package.json
    └── src/
        ├── config/
        │   └── api.ts          # URL base (localhost:8088 su Web, 10.0.2.2:8088 su Android)
        ├── context/
        │   └── AuthContext.tsx # Stato utente loggato, token e aggiornamento profilo corrente
        └── app/
            ├── _layout.tsx     # AuthProvider + protezione rotte (redirect a /login se non loggato)
            ├── login.tsx       # Form di accesso (precompilato con admin / admin123)
            ├── index.tsx       # Dashboard post-login con accesso a Gestione Utenti (solo admin)
            └── utenti.tsx      # Lista, creazione, modifica (anche se stesso) ed eliminazione utenti
```

---

## 4. Schema Database MySQL (`app_db`)

```sql
USE app_db;

CREATE TABLE IF NOT EXISTS ruoli (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO ruoli (id, nome) VALUES 
(1, 'admin'),
(2, 'user');

CREATE TABLE IF NOT EXISTS utenti (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    nome VARCHAR(100) NOT NULL,
    cognome VARCHAR(100) NOT NULL,
    id_ruolo INT NOT NULL DEFAULT 2,
    attivo BOOLEAN NOT NULL DEFAULT TRUE,
    creato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    modificato_il TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_utente_ruolo FOREIGN KEY (id_ruolo) REFERENCES ruoli(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- **Credenziali Admin generate automaticamente da `backend/config/db.php` al primo avvio:**
  - **Username:** `admin`
  - **Password:** `admin123`
  - **Ruolo:** `1` (`admin`)

---

## 5. Note Tecniche e Punti di Attenzione per VS Code
1. **CORS:** Gli header `Access-Control-Allow-*` sono già gestiti in `nginx.conf`; non aggiungerli negli script PHP per evitare duplicazioni.
2. **Pulizia residui template:** Verificare ed eliminare eventuali file residui del vecchio template Expo/Note in `mobile/src/` (es. `components/`, `constants/`, `hooks/`, `app/(tabs)/`, `app/explore.tsx`) e in `backend/` (es. `backend/api.php`).
3. **Check specifici sul codice già scritto:**
   - In `backend/api/utenti.php` (funzione `verificaAdmin`): assicurarsi che l'estrazione del token da `preg_match` usi `$matches[1]` (`explode('.', $matches[1])`).
   - In `mobile/src/app/_layout.tsx`: assicurarsi che il controllo della rotta usi `segments[0] === 'login'` (poiché `useSegments()` restituisce un array).
4. **Sviluppi futuri concordati:**
   - Persistenza della sessione sul dispositivo (es. `AsyncStorage` / `localStorage` su Web) per non perdere il login al ricaricamento della pagina.
   - Definizione e sviluppo delle funzionalità principali dell'applicazione una volta validato il modulo utenti.
