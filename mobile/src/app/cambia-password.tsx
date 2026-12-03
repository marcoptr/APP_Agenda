import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

export default function CambiaPasswordScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [passwordAttuale, setPasswordAttuale] = useState('');
  const [nuovaPassword, setNuovaPassword] = useState('');
  const [confermaPassword, setConfermaPassword] = useState('');
  const [errore, setErrore] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const [loading, setLoading] = useState(false);

  const cambiaPassword = async () => {
    setErrore('');
    setMessaggio('');
    if (nuovaPassword.length < 8) {
      setErrore('La nuova password deve contenere almeno 8 caratteri.');
      return;
    }
    if (nuovaPassword !== confermaPassword) {
      setErrore('La conferma della nuova password non corrisponde.');
      return;
    }
    if (!token) {
      setErrore('Sessione non valida. Accedi nuovamente.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/change-password.php`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          password_attuale: passwordAttuale,
          nuova_password: nuovaPassword,
          conferma_password: confermaPassword,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossibile aggiornare la password');

      setPasswordAttuale('');
      setNuovaPassword('');
      setConfermaPassword('');
      setMessaggio(data.message || 'Password aggiornata correttamente');
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Impossibile aggiornare la password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/')}
        style={styles.backButton}
      >
        <Text style={styles.backText}>‹ Dashboard</Text>
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.title}>Cambia password</Text>
        <Text style={styles.subtitle}>Per sicurezza, inserisci la password attuale.</Text>

        {errore ? <Text style={styles.error}>{errore}</Text> : null}
        {messaggio ? <Text style={styles.success}>{messaggio}</Text> : null}

        <Text style={styles.label}>Password attuale</Text>
        <TextInput
          style={styles.input}
          value={passwordAttuale}
          onChangeText={setPasswordAttuale}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          placeholder="Inserisci la password attuale"
        />

        <Text style={styles.label}>Nuova password</Text>
        <TextInput
          style={styles.input}
          value={nuovaPassword}
          onChangeText={setNuovaPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          placeholder="Almeno 8 caratteri"
        />

        <Text style={styles.label}>Conferma nuova password</Text>
        <TextInput
          style={styles.input}
          value={confermaPassword}
          onChangeText={setConfermaPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          placeholder="Ripeti la nuova password"
        />

        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={() => void cambiaPassword()}
          style={[styles.button, loading && styles.disabledButton]}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>Aggiorna password</Text>}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: 'center',
    gap: 16,
    padding: 16,
    backgroundColor: '#f1f5f9',
  },
  backButton: { width: '100%', maxWidth: 480, minHeight: 40, justifyContent: 'center' },
  backText: { color: '#2563eb', fontSize: 15, fontWeight: '600' },
  card: { width: '100%', maxWidth: 480, padding: 24, borderRadius: 12, backgroundColor: '#fff', elevation: 3 },
  title: { color: '#0f172a', fontSize: 22, fontWeight: '700' },
  subtitle: { marginTop: 8, marginBottom: 20, color: '#64748b', fontSize: 14, lineHeight: 20 },
  label: { marginBottom: 6, color: '#334155', fontSize: 14, fontWeight: '600' },
  input: { marginBottom: 16, padding: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, fontSize: 16 },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8, padding: 14, borderRadius: 8, backgroundColor: '#2563eb' },
  disabledButton: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  error: { marginBottom: 16, padding: 10, borderRadius: 6, backgroundColor: '#fee2e2', color: '#b91c1c', textAlign: 'center' },
  success: { marginBottom: 16, padding: 10, borderRadius: 6, backgroundColor: '#dcfce7', color: '#166534', textAlign: 'center' },
});
