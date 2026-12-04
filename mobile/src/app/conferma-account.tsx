import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { API_BASE_URL } from '../config/api';

export default function ConfermaAccountScreen() {
  const { token } = useLocalSearchParams<{ token?: string | string[] }>();
  const router = useRouter();
  const valoreToken = Array.isArray(token) ? token[0] : token;
  const [stato, setStato] = useState<'loading' | 'success' | 'error'>(
    valoreToken ? 'loading' : 'error',
  );
  const [messaggio, setMessaggio] = useState(
    valoreToken ? 'Stiamo confermando il tuo account…' : 'Il link di conferma non contiene un token valido.',
  );

  useEffect(() => {
    if (!valoreToken) {
      return;
    }

    let attivo = true;
    fetch(`${API_BASE_URL}/auth/confirm-account.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: valoreToken }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile confermare l’account.');
        return data as { message?: string };
      })
      .then((data) => {
        if (attivo) {
          setStato('success');
          setMessaggio(data.message || 'Account confermato. Ora puoi accedere all’APP.');
        }
      })
      .catch((errore: unknown) => {
        if (attivo) {
          setStato('error');
          setMessaggio(errore instanceof Error ? errore.message : 'Errore durante la conferma.');
        }
      });

    return () => {
      attivo = false;
    };
  }, [valoreToken]);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Conferma account</Text>
        {stato === 'loading' ? <ActivityIndicator size="large" color="#2563eb" /> : null}
        <Text style={[styles.message, stato === 'error' && styles.error]}>{messaggio}</Text>
        {stato !== 'loading' && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/login')}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Vai al login</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: '#f1f5f9' },
  card: { width: '100%', maxWidth: 480, gap: 16, padding: 24, borderRadius: 12, backgroundColor: '#fff', elevation: 3 },
  title: { color: '#0f172a', fontSize: 22, fontWeight: '700', textAlign: 'center' },
  message: { color: '#334155', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  error: { color: '#b91c1c' },
  button: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#2563eb' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
