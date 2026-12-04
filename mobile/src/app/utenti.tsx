import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Modal, Switch, ActivityIndicator, Platform, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { API_BASE_URL } from '../config/api';
import { useAuth, Utente } from '../context/AuthContext';

interface Ruolo {
  id: number;
  nome: string;
  descrizione: string;
}

interface VerificaEmailUtente {
  trovato: boolean;
  nome?: string;
  cognome?: string;
}

export default function GestioneUtentiScreen() {
  const { token, utente: adminCorrente, aggiornaUtenteCorrente } = useAuth();
  const router = useRouter();
  const isAdminSistema = adminCorrente?.id_ruolo === 1;
  const [utenti, setUtenti] = useState<Utente[]>([]);
  const [ruoli, setRuoli] = useState<Ruolo[]>([]);
  const [erroreRuoli, setErroreRuoli] = useState('');
  const [loading, setLoading] = useState(true);
  const [caricamentoRuoli, setCaricamentoRuoli] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [erroreForm, setErroreForm] = useState('');
  const [feedback, setFeedback] = useState('');

  // Campi Form (Creazione / Modifica)
  const [editId, setEditId] = useState<number | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [cognome, setCognome] = useState('');
  const [idRuolo, setIdRuolo] = useState<number>(0);
  const [attivo, setAttivo] = useState<boolean>(true);
  const [statoUtente, setStatoUtente] = useState<Utente['stato']>('in_attesa');

  const recuperaUtenti = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/api/utenti.php`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Errore caricamento utenti');
    return data;
  }, [token]);

  const recuperaRuoli = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/api/ruoli.php`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Errore caricamento ruoli');
    return data as Ruolo[];
  }, [token]);

  const caricaUtenti = useCallback(async () => {
    try {
      setUtenti(await recuperaUtenti());
    } catch (error) {
      console.error(error);
    }
  }, [recuperaUtenti]);

  useEffect(() => {
    if (!token || !isAdminSistema) return;

    let mounted = true;

    recuperaUtenti()
      .then((data) => {
        if (mounted) setUtenti(data);
      })
      .catch((error) => console.error(error))
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isAdminSistema, recuperaUtenti, token]);

  useEffect(() => {
    if (!token || !isAdminSistema) return;

    let mounted = true;

    recuperaRuoli()
      .then((data) => {
        if (mounted) {
          setRuoli(data);
          setErroreRuoli('');
          setIdRuolo((corrente) => (
            corrente || data.find((ruolo) => ruolo.id !== 1)?.id || data[0]?.id || 0
          ));
        }
      })
      .catch((error: unknown) => {
        if (mounted) {
          setErroreRuoli(error instanceof Error ? error.message : 'Errore caricamento ruoli');
        }
      })
      .finally(() => {
        if (mounted) setCaricamentoRuoli(false);
      });

    return () => {
      mounted = false;
    };
  }, [isAdminSistema, recuperaRuoli, token]);

  const apriNuovo = () => {
    setEditId(null);
    setUsername('');
    setPassword('');
    setEmail('');
    setNome('');
    setCognome('');
    setIdRuolo(ruoli.find((ruolo) => ruolo.id !== 1)?.id ?? ruoli[0]?.id ?? 0);
    setAttivo(true);
    setStatoUtente('in_attesa');
    setErroreForm('');
    setModalVisible(true);
  };

  const apriModifica = (u: Utente) => {
    setEditId(u.id);
    setUsername(u.username);
    setPassword(''); // Vuota: compilare solo se si vuole cambiare
    setEmail(u.email);
    setNome(u.nome);
    setCognome(u.cognome);
    setIdRuolo(u.id_ruolo);
    setAttivo(u.attivo);
    setStatoUtente(u.stato);
    setErroreForm('');
    setModalVisible(true);
  };

  const salvaUtente = async () => {
    setErroreForm('');
    if (!ruoli.some((ruolo) => ruolo.id === idRuolo)) {
      setErroreForm(erroreRuoli || 'Seleziona un ruolo disponibile.');
      return;
    }
    if (!editId) {
      const utenteEsistente = utenti.find(
        (utente) => utente.email.trim().toLowerCase() === email.trim().toLowerCase(),
      );
      if (utenteEsistente) {
        setErroreForm(
          `Esiste già un account con questa e-mail (${utenteEsistente.nome} ${utenteEsistente.cognome}). Chiudi questa finestra e usa “Modifica” per aggiornare l’account esistente.`,
        );
        return;
      }
    }

    try {
      if (!editId) {
        const verificaResponse = await fetch(
          `${API_BASE_URL}/api/utenti.php?azione=verifica_email&email=${encodeURIComponent(email.trim())}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const verifica = await verificaResponse.json() as VerificaEmailUtente & { error?: string };
        if (!verificaResponse.ok) {
          throw new Error(verifica.error || 'Impossibile verificare l’indirizzo e-mail');
        }
        if (verifica.trovato) {
          setErroreForm(
            `Esiste già un account con questa e-mail (${verifica.nome ?? ''} ${verifica.cognome ?? ''}). Chiudi questa finestra e usa “Modifica” per aggiornare l’account esistente.`,
          );
          return;
        }
      }

      const metodo = editId ? 'PUT' : 'POST';
      const body = {
        id: editId,
        username,
        password,
        email,
        nome,
        cognome,
        id_ruolo: idRuolo,
        attivo,
        stato: editId ? statoUtente : undefined,
      };
      const res = await fetch(`${API_BASE_URL}/api/utenti.php`, {
        method: metodo,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok) {
        const utenteEsistente = data.utente_esistente as { nome: string; cognome: string } | undefined;
        setErroreForm(utenteEsistente
          ? `Esiste già un account con questa e-mail (${utenteEsistente.nome} ${utenteEsistente.cognome}). Chiudi questa finestra e usa “Modifica” per aggiornare l’account esistente.`
          : data.error || 'Errore salvataggio');
        return;
      }

      // Se l'admin ha modificato se stesso, aggiorniamo anche lo stato locale
      if (editId && adminCorrente && editId === adminCorrente.id) {
        aggiornaUtenteCorrente({
          username,
          email,
          nome,
          cognome,
          id_ruolo: idRuolo,
          ruolo_nome: data.ruolo_nome,
          ruolo_descrizione: data.ruolo_descrizione,
          attivo,
        });
      }

      setModalVisible(false);
      setFeedback(!editId
        ? data.message || 'Utente creato; invito di conferma accodato.'
        : 'Utente aggiornato.');
      caricaUtenti();
    } catch (error) {
      setErroreForm(error instanceof Error ? error.message : 'Impossibile verificare o salvare l’utente');
    }
  };

  const eliminaUtente = async (id: number, userLabel: string) => {
    const conferma = Platform.OS === 'web'
      ? window.confirm(`Vuoi davvero eliminare l'utente "${userLabel}"?`)
      : true;

    if (!conferma) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/utenti.php?id=${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) caricaUtenti();
    } catch (e) {
      console.error(e);
    }
  };

  const rinviaConferma = async (id: number) => {
    setFeedback('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/utenti.php?azione=rinvia_conferma`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossibile inviare nuovamente l’invito');
      setFeedback(data.message || 'Nuovo invito di conferma accodato.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Errore durante l’invio');
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => router.replace('/configurazione')}
        style={styles.backButton}
      >
        <Text style={styles.backButtonText}>‹ Configurazione</Text>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => router.replace('/configura')}
        style={styles.backButton}
      >
        <Text style={styles.backButtonText}>‹ Impostazioni globali</Text>
      </TouchableOpacity>

      <View style={styles.managementCard}>
        <Text style={styles.headerTitle}>Gestione utenti</Text>
        <Text style={styles.managementDescription}>
          Crea un nuovo account oppure modifica le informazioni e il ruolo di un utente.
        </Text>
        <TouchableOpacity style={styles.addButton} onPress={apriNuovo}>
          <Text style={styles.addButtonText}>Nuovo utente</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.listCard}>
        <Text style={styles.headerTitle}>Elenco utenti</Text>
        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
        {loading ? (
          <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            style={styles.userList}
            data={utenti}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={{ paddingBottom: 40 }}
            renderItem={({ item }) => (
              <View style={styles.userCard}>
                <View style={styles.userHeader}>
                  <View style={styles.userDetails}>
                    <Text style={styles.userName}>{item.nome} {item.cognome}</Text>
                    <Text style={styles.usernameTag}>Username: {item.username}</Text>
                  </View>
                  <View style={styles.actions}>
                    <TouchableOpacity style={styles.editBtn} onPress={() => apriModifica(item)}>
                      <Text style={styles.actionText}>Modifica</Text>
                    </TouchableOpacity>
                    {item.id !== adminCorrente?.id && (
                      <TouchableOpacity style={styles.delBtn} onPress={() => eliminaUtente(item.id, item.username)}>
                        <Text style={styles.actionText}>Elimina</Text>
                      </TouchableOpacity>
                    )}
                    {(item.stato === 'in_attesa' || item.stato === 'rifiutato') && (
                      <TouchableOpacity style={styles.resendBtn} onPress={() => void rinviaConferma(item.id)}>
                        <Text style={styles.actionText}>Reinvia invito</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <Text style={styles.userEmail}>{item.email}</Text>
                <View style={styles.badgesRow}>
                  <Text style={[styles.badge, item.id_ruolo === 1 ? styles.badgeAdmin : styles.badgeUser]}>
                    {item.ruolo_descrizione.toUpperCase()}
                  </Text>
                  <Text style={[styles.badge, item.stato === 'attivo' ? styles.badgeActive : styles.badgeInactive]}>
                    {item.stato.replace('_', ' ').toUpperCase()}
                  </Text>
                </View>
              </View>
            )}
          />
        )}
      </View>

      {/* Modal Creazione / Modifica */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editId ? 'Modifica Utente' : 'Nuovo Utente'}</Text>

            <ScrollView
              style={styles.modalContent}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              <TextInput style={styles.input} placeholder="Username *" value={username} onChangeText={setUsername} autoCapitalize="none" />
              <TextInput
                style={styles.input}
                placeholder={editId ? 'Nuova Password (lascia vuoto per non cambiare)' : 'Password *'}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
              <TextInput style={styles.input} placeholder="Email *" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
              <TextInput style={styles.input} placeholder="Nome *" value={nome} onChangeText={setNome} />
              <TextInput style={styles.input} placeholder="Cognome *" value={cognome} onChangeText={setCognome} />

              <Text style={styles.label}>Ruolo:</Text>
              {caricamentoRuoli ? (
                <ActivityIndicator size="small" color="#2563eb" style={styles.rolesLoader} />
              ) : (
                <ScrollView style={styles.roleOptions} nestedScrollEnabled>
                  {ruoli.map((ruolo) => (
                    <TouchableOpacity
                      key={ruolo.id}
                      style={[styles.roleOption, idRuolo === ruolo.id && styles.roleOptionSelected]}
                      onPress={() => setIdRuolo(ruolo.id)}
                    >
                      <Text style={idRuolo === ruolo.id ? styles.roleTextSelected : styles.roleText}>
                        {ruolo.descrizione}
                      </Text>
                      <Text style={idRuolo === ruolo.id ? styles.roleCodeSelected : styles.roleCode}>
                        {ruolo.nome}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {editId ? (
                <View style={styles.switchRow}>
                  <Text style={styles.label}>Utente Attivo:</Text>
                  <Switch
                    value={attivo}
                    onValueChange={(value) => {
                      setAttivo(value);
                      setStatoUtente(value ? 'attivo' : 'disattivo');
                    }}
                  />
                </View>
              ) : (
                <Text style={styles.pendingNote}>
                  Il nuovo account resterà in attesa finché l’utente non conferma l’invito ricevuto via e-mail.
                </Text>
              )}
            </ScrollView>

            {erroreForm ? <Text style={styles.errorText}>{erroreForm}</Text> : null}
            {erroreRuoli ? <Text style={styles.errorText}>{erroreRuoli}</Text> : null}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelText}>Annulla</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, (caricamentoRuoli || !ruoli.length) && styles.disabledBtn]}
                onPress={salvaUtente}
                disabled={caricamentoRuoli || !ruoli.length}
              >
                <Text style={styles.saveText}>Salva</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9', padding: 16, gap: 12 },
  backButton: { minHeight: 40, justifyContent: 'center', maxWidth: 700, width: '100%', alignSelf: 'center' },
  backButtonText: { color: '#2563eb', fontSize: 15, fontWeight: '600' },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
  managementCard: { padding: 16, borderRadius: 10, backgroundColor: '#fff', maxWidth: 700, width: '100%', alignSelf: 'center', elevation: 2 },
  managementDescription: { marginTop: 6, marginBottom: 12, color: '#64748b', fontSize: 14, lineHeight: 20 },
  listCard: { flex: 1, padding: 16, borderRadius: 10, backgroundColor: '#fff', maxWidth: 700, width: '100%', alignSelf: 'center', elevation: 2 },
  userList: { flex: 1 },
  addButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563eb', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 },
  addButtonText: { color: '#fff', fontWeight: 'bold' },
  userCard: { backgroundColor: '#fff', padding: 16, borderRadius: 10, marginBottom: 10, maxWidth: 700, width: '100%', alignSelf: 'center', elevation: 2 },
  userHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  userDetails: { flex: 1, minWidth: 0 },
  userName: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  usernameTag: { fontWeight: 'normal', color: '#64748b' },
  userEmail: { fontSize: 14, color: '#475569', marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  badge: { fontSize: 11, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  badgeAdmin: { backgroundColor: '#fef3c7', color: '#b45309' },
  badgeUser: { backgroundColor: '#e0e7ff', color: '#4338ca' },
  badgeActive: { backgroundColor: '#dcfce7', color: '#15803d' },
  badgeInactive: { backgroundColor: '#fee2e2', color: '#b91c1c' },
  feedback: { marginVertical: 8, padding: 10, borderRadius: 6, backgroundColor: '#eff6ff', color: '#1d4ed8' },
  pendingNote: { marginBottom: 14, color: '#64748b', fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', alignSelf: 'flex-start', flexShrink: 0, gap: 8, marginLeft: 8 },
  editBtn: { backgroundColor: '#0284c7', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  delBtn: { backgroundColor: '#dc2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  resendBtn: { backgroundColor: '#7c3aed', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  actionText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 420, maxHeight: '90%', backgroundColor: '#fff', borderRadius: 12, padding: 20 },
  modalContent: { flexShrink: 1 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 14, color: '#0f172a' },
  errorText: { backgroundColor: '#fee2e2', color: '#b91c1c', padding: 8, borderRadius: 6, marginBottom: 10, textAlign: 'center' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, marginBottom: 10, fontSize: 15 },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 6 },
  roleOptions: { maxHeight: 140, marginBottom: 14, borderRadius: 8 },
  roleOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, marginBottom: 6 },
  roleOptionSelected: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  roleText: { color: '#334155', fontWeight: '600' },
  roleTextSelected: { color: '#fff', fontWeight: 'bold' },
  roleCode: { color: '#64748b', fontSize: 12 },
  roleCodeSelected: { color: '#dbeafe', fontSize: 12 },
  rolesLoader: { marginVertical: 20 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#e2e8f0' },
  cancelText: { color: '#334155', fontWeight: '600' },
  saveBtn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8, backgroundColor: '#16a34a' },
  disabledBtn: { opacity: 0.5 },
  saveText: { color: '#fff', fontWeight: 'bold' }
});
