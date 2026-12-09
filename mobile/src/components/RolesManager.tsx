import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

interface Ruolo {
  id: number;
  nome: string;
  descrizione: string;
  utenti_assegnati: number;
}

export default function RolesManager() {
  const { token, utente, aggiornaUtenteCorrente } = useAuth();
  const [ruoli, setRuoli] = useState<Ruolo[]>([]);
  const [loading, setLoading] = useState(true);
  const [salvataggio, setSalvataggio] = useState(false);
  const [errore, setErrore] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const [formVisibile, setFormVisibile] = useState(false);
  const [modificaId, setModificaId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [descrizione, setDescrizione] = useState('');

  const recuperaRuoli = useCallback(async () => {
    const response = await fetch(`${API_BASE_URL}/api/ruoli.php`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Impossibile caricare i ruoli');
    return data as Ruolo[];
  }, [token]);

  const caricaRuoli = useCallback(async () => {
    try {
      setRuoli(await recuperaRuoli());
      setErrore('');
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Impossibile caricare i ruoli');
    } finally {
      setLoading(false);
    }
  }, [recuperaRuoli]);

  useEffect(() => {
    let mounted = true;

    recuperaRuoli()
      .then((data) => {
        if (mounted) {
          setRuoli(data);
          setErrore('');
        }
      })
      .catch((error: unknown) => {
        if (mounted) {
          setErrore(error instanceof Error ? error.message : 'Impossibile caricare i ruoli');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [recuperaRuoli]);

  const apriNuovo = () => {
    setModificaId(null);
    setNome('');
    setDescrizione('');
    setErrore('');
    setMessaggio('');
    setFormVisibile(true);
  };

  const apriModifica = (ruolo: Ruolo) => {
    setModificaId(ruolo.id);
    setNome(ruolo.nome);
    setDescrizione(ruolo.descrizione);
    setErrore('');
    setMessaggio('');
    setFormVisibile(true);
  };

  const salvaRuolo = async () => {
    setErrore('');
    setMessaggio('');
    setSalvataggio(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/ruoli.php`, {
        method: modificaId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: modificaId, nome, descrizione }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossibile salvare il ruolo');

      if (modificaId !== null && utente?.id_ruolo === modificaId) {
        aggiornaUtenteCorrente({ ruolo_nome: nome.trim(), ruolo_descrizione: descrizione.trim() });
      }
      setFormVisibile(false);
      setMessaggio(modificaId ? 'Ruolo aggiornato.' : 'Ruolo creato.');
      await caricaRuoli();
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Errore durante il salvataggio');
    } finally {
      setSalvataggio(false);
    }
  };

  const eliminaRuolo = async (ruolo: Ruolo) => {
    setErrore('');
    setMessaggio('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/ruoli.php?id=${ruolo.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossibile eliminare il ruolo');

      setMessaggio('Ruolo eliminato.');
      await caricaRuoli();
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Errore durante l’eliminazione');
    }
  };

  const confermaEliminazione = (ruolo: Ruolo) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Eliminare il ruolo "${ruolo.descrizione}"?`)) {
        void eliminaRuolo(ruolo);
      }
      return;
    }

    Alert.alert('Elimina ruolo', `Eliminare il ruolo "${ruolo.descrizione}"?`, [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Elimina', style: 'destructive', onPress: () => void eliminaRuolo(ruolo) },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Gestione ruoli</Text>
        <Text style={styles.description}>
          Le descrizioni sono mostrate nella gestione utenti e nella barra superiore.
        </Text>
        <Text style={styles.notice}>
          Il ruolo con ID 1 mantiene i privilegi amministrativi. Il ruolo Gestore gruppi consente di creare gruppi senza privilegi di amministrazione dell’APP e non può essere eliminato.
        </Text>

        {messaggio ? <Text style={styles.success}>{messaggio}</Text> : null}
        {errore ? <Text style={styles.error}>{errore}</Text> : null}

        <Pressable
          accessibilityRole="button"
          onPress={apriNuovo}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Nuovo ruolo</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Ruoli disponibili</Text>
        {loading ? (
          <ActivityIndicator size="large" color="#2563eb" style={styles.loader} />
        ) : ruoli.length ? (
          ruoli.map((ruolo) => (
            <View key={ruolo.id} style={styles.roleRow}>
              <View style={styles.roleInfo}>
                <Text style={styles.roleDescription}>{ruolo.descrizione}</Text>
                <Text style={styles.roleCode}>
                  {ruolo.nome} · {ruolo.utenti_assegnati} utenti
                </Text>
              </View>
              <View style={styles.roleActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => apriModifica(ruolo)}
                  style={styles.editButton}
                >
                  <Text style={styles.actionText}>Modifica</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={ruolo.id === 1 || ruolo.nome === 'gestore_gruppi' || ruolo.utenti_assegnati > 0}
                  onPress={() => confermaEliminazione(ruolo)}
                  style={[
                    styles.deleteButton,
                    (ruolo.id === 1 || ruolo.nome === 'gestore_gruppi' || ruolo.utenti_assegnati > 0) && styles.disabledButton,
                  ]}
                >
                  <Text style={styles.actionText}>Elimina</Text>
                </Pressable>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.helper}>Nessun ruolo disponibile.</Text>
        )}
      </View>

      <Modal
        visible={formVisibile}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!salvataggio) setFormVisibile(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.formTitle}>{modificaId ? 'Modifica ruolo' : 'Nuovo ruolo'}</Text>
            {errore ? <Text style={styles.error}>{errore}</Text> : null}

            <Text style={styles.label}>Codice ruolo</Text>
            <TextInput
              style={styles.input}
              value={nome}
              onChangeText={setNome}
              editable={!(modificaId !== null && ruoli.find((ruolo) => ruolo.id === modificaId)?.nome === 'gestore_gruppi')}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={50}
              placeholder="es. supervisore"
            />
            <Text style={styles.helper}>Solo lettere, numeri, trattino e underscore; senza spazi.</Text>
            <Text style={styles.label}>Descrizione</Text>
            <TextInput
              style={styles.input}
              value={descrizione}
              onChangeText={setDescrizione}
              maxLength={100}
              placeholder="es. Supervisore"
            />
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={salvataggio}
                onPress={() => setFormVisibile(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Annulla</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={salvataggio}
                onPress={salvaRuolo}
                style={[styles.primaryButton, salvataggio && styles.disabledButton]}
              >
                {salvataggio ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryButtonText}>Salva ruolo</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', maxWidth: 680, gap: 16 },
  card: { padding: 24, borderRadius: 12, backgroundColor: '#fff', elevation: 3 },
  title: { color: '#0f172a', fontSize: 22, fontWeight: '700' },
  description: { marginTop: 8, color: '#64748b', fontSize: 14, lineHeight: 20 },
  notice: {
    marginTop: 12,
    marginBottom: 8,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#eff6ff',
    color: '#1e40af',
    fontSize: 13,
    lineHeight: 18,
  },
  formTitle: { marginBottom: 14, color: '#0f172a', fontSize: 17, fontWeight: '700' },
  label: { marginBottom: 6, color: '#334155', fontSize: 14, fontWeight: '600' },
  input: {
    minHeight: 46,
    marginBottom: 4,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    color: '#0f172a',
    fontSize: 16,
  },
  helper: { marginBottom: 12, color: '#64748b', fontSize: 12, lineHeight: 17 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  primaryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#2563eb',
  },
  primaryButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  cancelButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
  },
  cancelButtonText: { color: '#334155', fontSize: 14, fontWeight: '600' },
  disabledButton: { opacity: 0.5 },
  success: {
    marginTop: 12,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#dcfce7',
    color: '#166534',
  },
  error: {
    marginTop: 12,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
  },
  loader: { marginVertical: 24 },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  roleInfo: { flex: 1, minWidth: 0 },
  roleDescription: { color: '#0f172a', fontSize: 16, fontWeight: '700' },
  roleCode: { marginTop: 3, color: '#64748b', fontSize: 13 },
  roleActions: { flexDirection: 'row', gap: 8 },
  editButton: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6, backgroundColor: '#0284c7' },
  deleteButton: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6, backgroundColor: '#dc2626' },
  actionText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalCard: { width: '100%', maxWidth: 420, padding: 20, borderRadius: 12, backgroundColor: '#fff' },
});
