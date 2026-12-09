# Testare l'app su Android

Questa procedura genera in locale un APK installabile su un telefono Android, senza Expo Go e senza caricare il progetto sui servizi di build Expo. I comandi sono pensati per il progetto in WSL Ubuntu.

## Prerequisiti

- Docker e il backend dell'app funzionanti.
- Un tunnel HTTPS (ad esempio ngrok) che inoltri alla porta API `8088`. Il tunnel deve rimanere attivo durante il test.
- Node.js 24.
- JDK 17.
- Android SDK con gli strumenti richiesti dal progetto.
- Spazio libero sufficiente: la generazione dell'APK può richiedere diversi minuti e risorse.

Non eseguire `npm`, `npx` o Gradle con `sudo`.

## Node.js e dipendenze

Dal terminale WSL, seleziona Node.js 24. Se è installato `nvm`:

```bash
nvm install 24
nvm use 24
node --version
```

La versione mostrata deve essere 24.x. Installa le dipendenze dalla cartella mobile:

```bash
cd /home/marcop/prj-mobile/mobile
npm ci
```

Se `npm ci` segnala `EACCES` su `node_modules`, verifica che non sia stato creato in precedenza da `root`. Solo in quel caso correggi i permessi delle cartelle interessate e ripeti `npm ci`:

```bash
sudo chown -R "$USER":"$(id -gn)" /home/marcop/prj-mobile/mobile/node_modules
```

Se Expo segnala un errore di permessi su `package.json` o `.expo`, correggi solo i relativi percorsi:

```bash
sudo chown "$USER":"$(id -gn)" /home/marcop/prj-mobile/mobile/package.json
sudo chown -R "$USER":"$(id -gn)" /home/marcop/prj-mobile/mobile/.expo
```

## JDK e Android SDK

Installa un JDK completo, non solo il runtime:

```bash
sudo apt update
sudo apt install openjdk-17-jdk
```

Installa Android Command-line Tools. Su Ubuntu è disponibile il pacchetto `google-android-cmdline-tools-19.0-installer`; durante la configurazione seleziona il mirror ufficiale Google:

```bash
sudo apt install google-android-cmdline-tools-19.0-installer
sdkmanager --version
```

Configura l'SDK nella home WSL e installa i pacchetti richiesti dal progetto:

```bash
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

mkdir -p "$ANDROID_HOME"
sdkmanager --sdk_root="$ANDROID_HOME" --licenses
sdkmanager --sdk_root="$ANDROID_HOME" --install \
  "platform-tools" \
  "platforms;android-37.0" \
  "build-tools;37.0.0" \
  "ndk;27.1.12297006"
```

Accetta le licenze quando richiesto. In questa configurazione il pacchetto della piattaforma si chiama `platforms;android-37.0` (non `platforms;android-37`).

Controlla che Java e il compilatore siano entrambi 17 e che l'SDK sia visibile:

```bash
java -version
javac -version
ls "$ANDROID_HOME/platforms"
```

`JAVA_HOME` e `PATH` valgono solo nel terminale corrente. Per non reimpostarli a ogni sessione, aggiungi le righe `export` sopra a `~/.bashrc` e poi esegui `source ~/.bashrc`.

## Preparare il progetto e generare l'APK

Avvia il backend Docker e il tunnel HTTPS verso l'API sulla porta `8088`. Usa l'URL HTTPS attuale del tunnel: è incorporato nell'app durante la build. Se l'URL cambia, occorre generare un nuovo APK.

Dal terminale WSL:

```bash
cd /home/marcop/prj-mobile/mobile

export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
export EXPO_PUBLIC_API_URL="https://<URL-ngrok-attuale>"

npx expo prebuild --platform android
cd android
./gradlew --no-daemon --max-workers=2 assembleRelease
```

Sostituisci `https://<URL-ngrok-attuale>` con l'URL HTTPS del tunnel in esecuzione. Il prebuild deve terminare senza errori prima di avviare Gradle. Se il prebuild non riesce, risolvi l'errore segnalato e ripetilo.

La variante `release` include il bundle JavaScript e può essere avviata senza Metro. La variante `debug` è destinata allo sviluppo: senza Metro raggiungibile dal telefono può restare sulla schermata iniziale.

Al termine, l'APK si trova in:

```text
/home/marcop/prj-mobile/mobile/android/app/build/outputs/apk/release/app-release.apk
```

## Trasferire e installare l'APK

Per aprire in Esplora file di Windows la cartella dell'APK:

```bash
explorer.exe "$(wslpath -w /home/marcop/prj-mobile/mobile/android/app/build/outputs/apk/release)"
```

Collega il telefono al PC, seleziona **Trasferimento file** nella notifica USB e copia `app-release.apk` sul dispositivo. Aprilo con l'app File e conferma l'installazione. Play Protect può chiedere di analizzare l'APK: esegui la scansione e non disattivare la protezione.

`adb devices` da WSL può non mostrare il telefono, perché il dispositivo USB collegato a Windows non è automaticamente esposto a WSL. In tal caso, usa il trasferimento file manuale descritto sopra.

## Verifica

Con Docker e il tunnel ancora attivi:

1. Avvia Agenda sul telefono.
2. Accedi con un account di test.
3. Verifica che l'Agenda carichi gli impegni dal server.
4. Prova un'operazione che richieda una chiamata API, ad esempio aprire un impegno.

Se l'app non raggiunge il server, verifica che il tunnel sia attivo, che inoltri alla porta API corretta e che `EXPO_PUBLIC_API_URL` corrisponda esattamente all'URL usato per la build.
