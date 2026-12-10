import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

interface GruppoConfigurazione {
  id_ruolo: number | null;
  ruolo_nome: string | null;
}

export default function ConfigurazioneScreen() {
  const { token, utente } = useAuth();
  const router = useRouter();
  const isAdminSistema = utente?.id_ruolo === 1;
  const isGestoreGruppi = utente?.ruolo_nome === 'gestore_gruppi';
  const [verificaGruppi, setVerificaGruppi] = useState<{
    token: string;
    isAdmin: boolean;
    errore?: string;
  } | null>(null);
  const isAdminGruppo = verificaGruppi?.token === token && verificaGruppi.isAdmin;
  const erroreVerifica = verificaGruppi?.token === token ? verificaGruppi.errore : null;

  useEffect(() => {
    if (!token || isAdminSistema) return;
    let mounted = true;
    fetch(`${API_BASE_URL}/api/gruppi.php`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile verificare i permessi dei gruppi');
        if (!Array.isArray(data)) throw new Error('Risposta non valida durante la verifica dei permessi dei gruppi');
        return data as GruppoConfigurazione[];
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
            errore: error instanceof Error ? error.message : 'Impossibile verificare i permessi dei gruppi',
          });
        }
      });

    return () => {
      mounted = false;
    };
  }, [isAdminSistema, token]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/')}
        style={styles.backButton}
      >
        <Text style={styles.backText}>‹ Dashboard</Text>
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.title}>Configurazione</Text>
        <Text style={styles.description}>
          {isAdminSistema
            ? 'Gestisci i gruppi e le impostazioni globali.'
            : isGestoreGruppi
              ? 'Crea gruppi e gestisci quelli di cui sei gestore.'
            : isAdminGruppo
              ? 'Gestisci i gruppi di cui sei gestore.'
              : 'Opzioni di configurazione disponibili.'}
        </Text>

        {erroreVerifica ? <Text style={styles.error}>{erroreVerifica}</Text> : null}

        {(isAdminSistema || isGestoreGruppi || isAdminGruppo) && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/gruppi')}
            style={styles.option}
          >
            <View style={styles.optionText}>
              <Text style={styles.optionTitle}>Gruppi</Text>
              <Text style={styles.optionDescription}>
                Agenda, membri e ruoli dei gruppi che amministri.
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}

        {isAdminGruppo && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/utenti-gruppo')}
            style={styles.option}
          >
            <View style={styles.optionText}>
              <Text style={styles.optionTitle}>Utenti</Text>
              <Text style={styles.optionDescription}>
                Visualizza e aggiungi utenti nei gruppi che amministri.
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}

        {isAdminSistema && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/configura')}
            style={styles.option}
          >
            <View style={styles.optionText}>
              <Text style={styles.optionTitle}>Impostazioni globali</Text>
              <Text style={styles.optionDescription}>
                Database, contenuti della Dashboard, ruoli e utenti.
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}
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
  backButton: { width: '100%', maxWidth: 760, minHeight: 40, justifyContent: 'center' },
  backText: { color: '#2563eb', fontSize: 15, fontWeight: '600' },
  card: { width: '100%', maxWidth: 760, padding: 24, borderRadius: 12, backgroundColor: '#fff', elevation: 3 },
  title: { color: '#0f172a', fontSize: 22, fontWeight: '700' },
  description: { marginTop: 8, marginBottom: 16, color: '#64748b', fontSize: 14, lineHeight: 20 },
  error: { marginBottom: 12, color: '#b91c1c', fontSize: 14 },
  option: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#cbd5e1',
  },
  optionText: { flex: 1, paddingRight: 12 },
  optionTitle: { color: '#0f172a', fontSize: 16, fontWeight: '700' },
  optionDescription: { marginTop: 4, color: '#64748b', fontSize: 13, lineHeight: 18 },
  chevron: { color: '#64748b', fontSize: 28 },
});
