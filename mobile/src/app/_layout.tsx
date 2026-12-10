import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { API_BASE_URL } from '../config/api';
import { AuthProvider, useAuth } from '../context/AuthContext';

function RootNavigator() {
  const { utente, token, logout } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [menuVisibile, setMenuVisibile] = useState(false);
  const [verificaGruppi, setVerificaGruppi] = useState<{
    token: string;
    isAdmin: boolean;
    errore?: string;
  } | null>(null);
  const inLogin = segments[0] === 'login';
  const inConfermaAccount = segments[0] === 'conferma-account';
  const mostraShell = Boolean(utente) && !inLogin && !inConfermaAccount;
  const isAdmin = utente?.id_ruolo === 1;
  const isGestoreGruppi = utente?.ruolo_nome === 'gestore_gruppi';
  const isAdminGruppo = verificaGruppi?.token === token && verificaGruppi.isAdmin;
  const erroreVerificaGruppi = verificaGruppi?.token === token ? verificaGruppi.errore : null;
  const mostraConfigurazione = isAdmin || isGestoreGruppi || isAdminGruppo;
  const sezioneProtetta = segments[0] === 'utenti' || segments[0] === 'configura';

  useEffect(() => {
    if (!token || isAdmin) return;
    let mounted = true;
    fetch(`${API_BASE_URL}/api/gruppi.php`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile verificare i permessi');
        if (!Array.isArray(data)) throw new Error('Risposta non valida durante la verifica dei permessi');
        return data as { id_ruolo: number | null; ruolo_nome: string | null }[];
      })
      .then((gruppi) => {
        if (mounted) {
          setVerificaGruppi({
            token,
            isAdmin: gruppi.some((gruppo) =>
              Number(gruppo.id_ruolo) === 1 || gruppo.ruolo_nome === 'gestore_gruppi'),
          });
        }
      })
      .catch((error: unknown) => {
        if (mounted) {
          setVerificaGruppi({
            token,
            isAdmin: false,
            errore: error instanceof Error ? error.message : 'Impossibile verificare i permessi',
          });
        }
      });

    return () => {
      mounted = false;
    };
  }, [isAdmin, token]);

  useEffect(() => {
    if (!utente && !inLogin && !inConfermaAccount) {
      router.replace('/login');
    } else if (utente && inLogin) {
      router.replace(isAdmin ? '/' : '/agenda');
    } else if (
      utente
      && segments[0] === 'utenti-gruppo'
      && verificaGruppi?.token === token
      && !isAdmin
      && !isAdminGruppo
    ) {
      router.replace('/');
    } else if (utente && sezioneProtetta && !isAdmin) {
      router.replace('/');
    }
  }, [utente, inLogin, inConfermaAccount, isAdmin, isAdminGruppo, sezioneProtetta, segments, token, verificaGruppi?.token, router]);

  const apriDashboard = () => {
    setMenuVisibile(false);
    router.push('/');
  };

  const apriAgenda = () => {
    setMenuVisibile(false);
    router.push('/agenda');
  };

  const apriConfigurazione = () => {
    setMenuVisibile(false);
    router.push('/configurazione');
  };

  const apriCambioPassword = () => {
    setMenuVisibile(false);
    router.push('/cambia-password');
  };

  const esci = () => {
    setMenuVisibile(false);
    logout();
  };

  const nomeSezione =
    segments[0] === 'agenda'
      ? 'Agenda'
      : segments[0] === 'gruppi'
        ? 'Gruppi'
      : segments[0] === 'utenti'
      ? 'Utenti'
      : segments[0] === 'utenti-gruppo'
        ? 'Utenti del gruppo'
      : segments[0] === 'cambia-password'
        ? 'Cambia password'
      : segments[0] === 'configura' || segments[0] === 'configurazione'
        ? 'Configurazione'
        : 'Dashboard';

  return (
    <SafeAreaView style={styles.app}>
      {mostraShell && utente && (
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Apri menu"
            onPress={() => setMenuVisibile(true)}
            style={styles.menuButton}
          >
            <View style={styles.menuIcon}>
              <View style={styles.menuLine} />
              <View style={styles.menuLine} />
              <View style={styles.menuLine} />
            </View>
          </Pressable>

          <View style={styles.welcome}>
            <Text numberOfLines={1} style={styles.welcomeText}>
              Ciao, {utente.nome} {utente.cognome}
            </Text>
            <Text style={styles.roleText}>{utente.ruolo_descrizione}</Text>
          </View>
        </View>
      )}

      <View style={styles.routes}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="login" />
          <Stack.Screen name="conferma-account" />
          <Stack.Screen name="index" />
          <Stack.Screen name="agenda" />
          <Stack.Screen name="configurazione" />
          <Stack.Screen name="gruppi" />
          <Stack.Screen name="utenti" />
          <Stack.Screen name="utenti-gruppo" />
          <Stack.Screen name="configura" />
          <Stack.Screen name="cambia-password" />
        </Stack>
      </View>

      {mostraShell && (
        <View style={styles.bottomBar}>
          <Text style={styles.bottomBarText}>{nomeSezione}</Text>
        </View>
      )}

      <Modal
        visible={menuVisibile && mostraShell}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisibile(false)}
      >
        <SafeAreaView style={styles.menuOverlay} edges={['top', 'bottom']}>
          <View style={styles.menuPanel}>
            <View style={styles.menuHeading}>
              <Text style={styles.menuTitle}>Menu</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chiudi menu"
                onPress={() => setMenuVisibile(false)}
                hitSlop={8}
              >
                <Text style={styles.closeButton}>×</Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={apriDashboard}
              style={styles.menuItem}
            >
              <Text style={styles.menuItemText}>Dashboard</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={apriAgenda}
              style={styles.menuItem}
            >
              <Text style={styles.menuItemText}>Agenda</Text>
            </Pressable>

            {mostraConfigurazione && (
              <Pressable
                accessibilityRole="button"
                onPress={apriConfigurazione}
                style={styles.menuItem}
              >
                <Text style={styles.menuItemText}>Configurazione</Text>
              </Pressable>
            )}

            {erroreVerificaGruppi ? (
              <Text style={styles.menuError}>Impossibile verificare i permessi di Configurazione.</Text>
            ) : null}

            <View style={styles.menuFooter}>
              <Pressable
                accessibilityRole="button"
                onPress={apriCambioPassword}
                style={styles.menuItem}
              >
                <Text style={styles.menuItemText}>Cambia password</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={esci}
                style={styles.menuItem}
              >
                <Text style={[styles.menuItemText, styles.logoutText]}>Esci</Text>
              </Pressable>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Chiudi menu"
            onPress={() => setMenuVisibile(false)}
            style={styles.menuBackdrop}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#f1f5f9' },
  routes: { flex: 1 },
  topBar: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: '#1e293b',
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  menuIcon: { width: 22, gap: 4 },
  menuLine: { height: 2, borderRadius: 1, backgroundColor: '#fff' },
  welcome: { flex: 1, minWidth: 0 },
  welcomeText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  roleText: { color: '#cbd5e1', fontSize: 13, marginTop: 2 },
  bottomBar: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#cbd5e1',
    backgroundColor: '#fff',
  },
  bottomBarText: { color: '#475569', fontSize: 13, fontWeight: '600' },
  menuOverlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  menuPanel: {
    width: 320,
    maxWidth: '85%',
    padding: 20,
    backgroundColor: '#fff',
    elevation: 12,
  },
  menuHeading: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  menuTitle: { color: '#0f172a', fontSize: 20, fontWeight: '700' },
  closeButton: { color: '#475569', fontSize: 28, lineHeight: 32 },
  menuItem: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  menuItemText: { color: '#0f172a', fontSize: 16, fontWeight: '600' },
  menuError: { marginTop: 8, paddingHorizontal: 12, color: '#b91c1c', fontSize: 13 },
  menuFooter: { marginTop: 'auto' },
  logoutText: { color: '#dc2626' },
  menuBackdrop: { flex: 1 },
});
