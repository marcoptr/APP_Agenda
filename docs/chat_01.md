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
