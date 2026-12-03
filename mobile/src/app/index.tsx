import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

interface AppSettingsResponse {
  testo_dashboard: string;
  immagine: string | null;
}

export default function DashboardScreen() {
  const { token } = useAuth();
  const [testo, setTesto] = useState('');
  const [immagine, setImmagine] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errore, setErrore] = useState('');

  useEffect(() => {
    if (!token) return;

    let mounted = true;

    fetch(`${API_BASE_URL}/api/app.php`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile caricare i contenuti');
        return data as AppSettingsResponse;
      })
      .then((data) => {
        if (!mounted) return;
        setTesto(data.testo_dashboard);
        setImmagine(data.immagine);
      })
      .catch((error: unknown) => {
        if (mounted) {
          setErrore(error instanceof Error ? error.message : 'Impossibile caricare i contenuti');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token]);

  const imageUri = immagine
    ? `${API_BASE_URL}/uploads/${encodeURIComponent(immagine)}`
    : null;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        {loading ? (
          <ActivityIndicator size="large" color="#2563eb" style={styles.loader} />
        ) : errore ? (
          <Text style={styles.error}>{errore}</Text>
        ) : (
          <>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Text style={styles.placeholderText}>Immagine non configurata</Text>
              </View>
            )}
            <Text style={styles.description}>
              {testo || 'I contenuti della schermata iniziale non sono ancora stati configurati.'}
            </Text>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f1f5f9',
  },
  card: {
    width: '100%',
    maxWidth: 680,
    minHeight: 280,
    alignItems: 'center',
    padding: 24,
    borderRadius: 12,
    backgroundColor: '#fff',
    elevation: 3,
  },
  loader: { marginVertical: 80 },
  image: {
    width: 220,
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
  },
  imagePlaceholder: {
    width: 220,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
  },
  placeholderText: { color: '#64748b', fontSize: 14 },
  description: {
    alignSelf: 'stretch',
    marginTop: 24,
    color: '#334155',
    fontSize: 16,
    lineHeight: 24,
  },
  error: { color: '#b91c1c', fontSize: 15 },
});
