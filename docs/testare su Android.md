Sì. Senza Android Studio puoi provare l’app su un **telefono Android fisico** con Expo Go:

1. Installa **Expo Go** dal Play Store e collega il telefono alla stessa rete Wi-Fi del computer.
2. Avvia il backend Docker, se non è già attivo:
   ```bash
   cd /home/marcop/prj-mobile
   docker compose up -d db php webserver
   ```
3. Avvia Expo dalla cartella mobile:
   ```bash
   cd /home/marcop/prj-mobile/mobile
   npx expo start --lan
   ```
   Scansiona con Expo Go il QR mostrato nel terminale. Se la rete impedisce la connessione locale, prova `npx expo start --tunnel`.
4. Perché login e API funzionino, in `api.ts` sostituisci `10.0.2.2` con l’indirizzo IP del computer raggiungibile dal telefono, mantenendo la porta `8088`. `10.0.2.2` funziona solo con l’emulatore Android.

Se non si connette, controlla che il firewall consenta il traffico sulle porte Expo e `8088`. Expo Go permette di testare l’app senza installare Android Studio; per creare un APK autonomo serve invece un processo di build.