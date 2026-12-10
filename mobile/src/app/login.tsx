import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

const LOGIN_STORAGE_KEY = 'login.rememberedUsername';

export default function LoginScreen() {
  const [username, setUsername] = useState('');
  const [ricordaUsername, setRicordaUsername] = useState(false);
  const [preferenzeCaricate, setPreferenzeCaricate] = useState(false);
  const [errorePreferenzeLettura, setErrorePreferenzeLettura] = useState(false);
  const [errorePreferenze, setErrorePreferenze] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisibile, setPasswordVisibile] = useState(false);
  const [errore, setErrore] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(LOGIN_STORAGE_KEY)
      .then((savedUsername) => {
        if (mounted && savedUsername) {
          setUsername(savedUsername);
          setRicordaUsername(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setErrorePreferenzeLettura(true);
          setErrorePreferenze('Impossibile leggere le preferenze di accesso.');
        }
      })
      .finally(() => {
        if (mounted) setPreferenzeCaricate(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!preferenzeCaricate || errorePreferenzeLettura || !ricordaUsername) return;
    let mounted = true;
    const operation = username
      ? AsyncStorage.setItem(LOGIN_STORAGE_KEY, username)
      : AsyncStorage.removeItem(LOGIN_STORAGE_KEY);
    operation.catch(() => {
      if (mounted) setErrorePreferenze('Impossibile salvare lo username su questo dispositivo.');
    });

    return () => {
      mounted = false;
    };
  }, [errorePreferenzeLettura, preferenzeCaricate, ricordaUsername, username]);

  const handleLogin = async () => {
    setErrore('');
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrore(data.error || 'Errore durante il login');
      } else {
        setPassword('');
        setPasswordVisibile(false);
        login(data.utente, data.token);
      }
    } catch {
      setErrore('Impossibile contattare il server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoiding}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.card}>
          <Text style={styles.title}>{Constants.expoConfig?.name ?? 'Agenda'}</Text>

          {errore ? <Text style={styles.error}>{errore}</Text> : null}

          <Text style={styles.label}>Username o Email</Text>
          <TextInput
            style={[styles.input, styles.usernameInput]}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoComplete="username"
            editable={preferenzeCaricate}
            placeholder="Inserisci username o email"
            placeholderTextColor="#64748b"
            returnKeyType="next"
          />

          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordInputRow}>
            <TextInput
              style={styles.passwordInput}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!passwordVisibile}
              autoComplete="current-password"
              placeholder="Inserisci la password"
              placeholderTextColor="#64748b"
              returnKeyType="done"
              onSubmitEditing={() => void handleLogin()}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={passwordVisibile ? 'Nascondi password' : 'Mostra password'}
              onPress={() => setPasswordVisibile((visibile) => !visibile)}
              style={styles.passwordVisibilityButton}
            >
              <View style={styles.eyeIcon}>
                <View style={styles.eyePupil} />
                {!passwordVisibile && <View style={styles.eyeSlash} />}
              </View>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{
              checked: ricordaUsername,
              disabled: !preferenzeCaricate || errorePreferenzeLettura,
            }}
            disabled={!preferenzeCaricate || errorePreferenzeLettura}
            onPress={() => {
              const nuovoValore = !ricordaUsername;
              setRicordaUsername(nuovoValore);
              if (!nuovoValore && preferenzeCaricate && !errorePreferenzeLettura) {
                AsyncStorage.removeItem(LOGIN_STORAGE_KEY).catch(() => {
                  setErrorePreferenze('Impossibile cancellare lo username salvato.');
                });
              }
            }}
            style={styles.rememberRow}
          >
            <View style={[styles.checkbox, ricordaUsername && styles.checkboxChecked]}>
              {ricordaUsername ? <Text style={styles.checkboxMark}>✓</Text> : null}
            </View>
            <Text style={styles.rememberText}>Ricorda username o email su questo dispositivo</Text>
          </Pressable>

          <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Accedi</Text>
            )}
          </TouchableOpacity>
          {errorePreferenze ? <Text style={styles.preferenceError}>{errorePreferenze}</Text> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoiding: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f1f5f9', padding: 20 },
  card: { width: '100%', maxWidth: 400, backgroundColor: '#fff', padding: 24, borderRadius: 12, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 4 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#0f172a', marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, marginBottom: 16, backgroundColor: '#fff', color: '#0f172a', fontSize: 16 },
  usernameInput: { marginBottom: 10 },
  passwordInputRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', marginBottom: 8, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, backgroundColor: '#fff' },
  passwordInput: { flex: 1, minWidth: 0, minHeight: 46, paddingHorizontal: 12, color: '#0f172a', fontSize: 16 },
  passwordVisibilityButton: { width: 48, height: 46, alignItems: 'center', justifyContent: 'center' },
  eyeIcon: { width: 20, height: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#475569', borderRadius: 10 },
  eyePupil: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#475569' },
  eyeSlash: { position: 'absolute', width: 24, height: 2, backgroundColor: '#475569', transform: [{ rotate: '-35deg' }] },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  checkbox: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#94a3b8', borderRadius: 4, backgroundColor: '#fff' },
  checkboxChecked: { borderColor: '#2563eb', backgroundColor: '#2563eb' },
  checkboxMark: { color: '#fff', fontSize: 14, fontWeight: '700', lineHeight: 18 },
  rememberText: { flex: 1, color: '#334155', fontSize: 14 },
  button: { backgroundColor: '#2563eb', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  error: { backgroundColor: '#fee2e2', color: '#b91c1c', padding: 10, borderRadius: 6, marginBottom: 16, textAlign: 'center' },
  preferenceError: { marginTop: 12, color: '#b91c1c', fontSize: 13, textAlign: 'center' },
});
