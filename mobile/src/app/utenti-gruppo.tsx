import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useRouter } from 'expo-router';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

interface Gruppo {
  id: number;
  titolo: string;
  id_ruolo: number | null;
  ruolo_nome: string | null;
}

interface Membro {
  id: number;
  email: string;
  nome: string;
  cognome: string;
  stato: 'attivo' | 'disattivo' | 'in_attesa' | 'rifiutato';
  ruolo_nome: string;
  ruolo_descrizione: string;
}

interface UtenteDisponibile {
  id: number;
  username: string;
  email: string;
  nome: string;
  cognome: string;
}

interface VerificaEmail {
  trovato: boolean;
  attivo?: boolean;
  stato?: string;
  gia_membro?: boolean;
  amministratore_sistema?: boolean;
  id?: number;
  nome?: string;
  cognome?: string;
}

interface DatiNuovoUtente {
  nome: string;
  cognome: string;
  username: string;
  email: string;
  password: string;
}

const utenteVuoto: DatiNuovoUtente = {
  nome: '',
  cognome: '',
  username: '',
  email: '',
  password: '',
};

export default function UtentiGruppoScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const [gruppi, setGruppi] = useState<Gruppo[]>([]);
  const [gruppoId, setGruppoId] = useState<number | null>(null);
  const [membri, setMembri] = useState<Membro[]>([]);
  const [utentiDisponibili, setUtentiDisponibili] = useState<UtenteDisponibile[]>([]);
  const [filtroUtenti, setFiltroUtenti] = useState('');
  const [nuovoUtente, setNuovoUtente] = useState(utenteVuoto);
  const [formVisibile, setFormVisibile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMembri, setLoadingMembri] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errore, setErrore] = useState('');
  const [messaggio, setMessaggio] = useState('');

  const mostraErrore = useCallback((testo: string) => {
    setErrore(testo);
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    });
  }, []);

  const richiesta = useCallback(async (url: string, init?: RequestInit) => {
    const response = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.headers ?? {}),
      },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Operazione non riuscita');
    return data;
  }, [token]);

  const caricaMembri = useCallback(async (idGruppo: number) => {
    setLoadingMembri(true);
    setMembri([]);
    setUtentiDisponibili([]);
    try {
      const [elencoMembri, elencoDisponibili] = await Promise.all([
        richiesta(`${API_BASE_URL}/api/gruppi.php?azione=membri&id_gruppo=${idGruppo}`),
        richiesta(`${API_BASE_URL}/api/gruppi.php?azione=utenti_disponibili&id_gruppo=${idGruppo}`),
      ]);
      setMembri(elencoMembri as Membro[]);
      setUtentiDisponibili((elencoDisponibili as UtenteDisponibile[]).map((utente) => ({
        ...utente,
        id: Number(utente.id),
      })));
    } catch (error) {
      mostraErrore(error instanceof Error ? error.message : 'Impossibile caricare gli utenti del gruppo');
    } finally {
      setLoadingMembri(false);
    }
  }, [mostraErrore, richiesta]);

  const utentiDisponibiliFiltrati = useMemo(() => {
    const filtro = filtroUtenti.trim().toLocaleLowerCase();
    if (!filtro) return utentiDisponibili;
    return utentiDisponibili.filter((utente) =>
      `${utente.nome} ${utente.cognome} ${utente.username} ${utente.email}`
        .toLocaleLowerCase()
        .includes(filtro));
  }, [filtroUtenti, utentiDisponibili]);

  useEffect(() => {
    let mounted = true;
    richiesta(`${API_BASE_URL}/api/gruppi.php`)
      .then((elenco: Gruppo[]) => {
        if (!mounted) return;
        const gruppiAmministrati = elenco
          .filter((gruppo) => Number(gruppo.id_ruolo) === 1 || gruppo.ruolo_nome === 'gestore_gruppi')
          .map((gruppo) => ({ ...gruppo, id: Number(gruppo.id) }));
        const primoGruppo = gruppiAmministrati[0];
        setGruppi(gruppiAmministrati);
        setGruppoId(primoGruppo?.id ?? null);
        if (primoGruppo) void caricaMembri(primoGruppo.id);
      })
      .catch((error: unknown) => {
        if (mounted) {
          mostraErrore(error instanceof Error ? error.message : 'Impossibile caricare i gruppi');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [caricaMembri, mostraErrore, richiesta]);

  const confermaAccountEsistente = (nome: string, cognome: string) => {
    const nominativo = `${nome} ${cognome}`.trim();
    const messaggioConferma = `Nel sistema è già presente l’utente ${nominativo}. Vuoi aggiungere questo account al gruppo?`;
    if (Platform.OS === 'web') return Promise.resolve(window.confirm(messaggioConferma));
    return new Promise<boolean>((resolve) => {
      Alert.alert('Utente già presente', messaggioConferma, [
        { text: 'Annulla', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Aggiungi', onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) });
    });
  };

  const aggiungiUtente = async () => {
    if (gruppoId === null) return;
    setErrore('');
    setMessaggio('');
    setSaving(true);
    try {
      const email = nuovoUtente.email.trim();
      const verifica = await richiesta(
        `${API_BASE_URL}/api/gruppi.php?azione=verifica_email&id_gruppo=${gruppoId}&email=${encodeURIComponent(email)}`,
      ) as VerificaEmail;

      if (verifica.trovato) {
        const nominativo = `${verifica.nome ?? ''} ${verifica.cognome ?? ''}`.trim();
        if (verifica.amministratore_sistema) {
          mostraErrore('Gli amministratori di sistema non possono essere aggiunti ai gruppi.');
          return;
        }
        if (verifica.gia_membro) {
          mostraErrore(`${nominativo} fa già parte di questo gruppo.`);
          return;
        }
        if (!verifica.attivo) {
          mostraErrore(
            verifica.stato === 'rifiutato'
              ? `L’invito di ${nominativo} è scaduto. Non è stato aggiunto al gruppo; chiedi all’amministratore di sistema di inviare nuovamente l’invito.`
              : verifica.stato === 'in_attesa'
                ? `L’account di ${nominativo} è in attesa di conferma. Non è stato aggiunto al gruppo; attendi la conferma o chiedi all’amministratore di sistema.`
                : `L’account di ${nominativo} è disattivato. Non è stato aggiunto al gruppo; chiedi all’amministratore di sistema di valutarne la riattivazione.`,
          );
          return;
        }
        if (!verifica.id || !await confermaAccountEsistente(verifica.nome ?? '', verifica.cognome ?? '')) {
          return;
        }
        await richiesta(`${API_BASE_URL}/api/gruppi.php`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            azione: 'membro',
            id_gruppo: gruppoId,
            id_utente: verifica.id,
          }),
        });
        setMessaggio(`${nominativo} è stato aggiunto al gruppo.`);
      } else {
        const risultato = await richiesta(`${API_BASE_URL}/api/gruppi.php`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            azione: 'membro',
            id_gruppo: gruppoId,
            ...nuovoUtente,
            email,
          }),
        }) as { message?: string };
        setMessaggio(risultato.message || 'Account creato e aggiunto al gruppo; invito di conferma accodato.');
      }

      setNuovoUtente(utenteVuoto);
      setFormVisibile(false);
      await caricaMembri(gruppoId);
    } catch (error) {
      mostraErrore(error instanceof Error ? error.message : 'Impossibile aggiungere l’utente');
    } finally {
      setSaving(false);
    }
  };

  const aggiungiUtenteEsistente = async (utente: UtenteDisponibile) => {
    if (gruppoId === null) return;
    setErrore('');
    setMessaggio('');
    setSaving(true);
    try {
      await richiesta(`${API_BASE_URL}/api/gruppi.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          azione: 'membro',
          id_gruppo: gruppoId,
          id_utente: utente.id,
        }),
      });
      setMessaggio(`${utente.nome} ${utente.cognome} è stato aggiunto al gruppo.`);
      await caricaMembri(gruppoId);
    } catch (error) {
      mostraErrore(error instanceof Error ? error.message : 'Impossibile aggiungere l’utente');
    } finally {
      setSaving(false);
    }
  };

  const rimuoviUtente = async (membro: Membro) => {
    if (gruppoId === null) return;
    const nominativo = `${membro.nome} ${membro.cognome}`;
    const messaggioConferma = `Rimuovere ${nominativo} da questo gruppo?`;
    const confermato = Platform.OS === 'web'
      ? window.confirm(messaggioConferma)
      : await new Promise<boolean>((resolve) => {
        Alert.alert('Rimuovi utente', messaggioConferma, [
          { text: 'Annulla', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Rimuovi', style: 'destructive', onPress: () => resolve(true) },
        ], { cancelable: true, onDismiss: () => resolve(false) });
      });
    if (!confermato) return;

    setErrore('');
    setMessaggio('');
    setSaving(true);
    try {
      await richiesta(
        `${API_BASE_URL}/api/gruppi.php?id_gruppo=${gruppoId}&id_utente=${membro.id}`,
        { method: 'DELETE' },
      );
      setMessaggio(`${nominativo} è stato rimosso dal gruppo.`);
      await caricaMembri(gruppoId);
    } catch (error) {
      mostraErrore(error instanceof Error ? error.message : 'Impossibile rimuovere l’utente');
    } finally {
      setSaving(false);
    }
  };

  const rinviaConferma = async (membro: Membro) => {
    if (gruppoId === null) return;
    setErrore('');
    setMessaggio('');
    try {
      const risultato = await richiesta(`${API_BASE_URL}/api/gruppi.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          azione: 'rinvia_conferma',
          id_gruppo: gruppoId,
          id_utente: membro.id,
        }),
      }) as { message?: string };
      setMessaggio(risultato.message || `Invito reinviato a ${membro.nome} ${membro.cognome}.`);
    } catch (error) {
      mostraErrore(error instanceof Error ? error.message : 'Impossibile inviare nuovamente l’invito');
    }
  };

  return (
    <ScrollView
      ref={scrollViewRef}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/configurazione')}
        style={styles.backButton}
      >
        <Text style={styles.backText}>‹ Configurazione</Text>
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.title}>Utenti dei gruppi</Text>
        <Text style={styles.description}>
          Puoi visualizzare, aggiungere e rimuovere utenti nei gruppi di cui sei gestore.
        </Text>

        {loading ? <ActivityIndicator size="large" color="#2563eb" /> : null}
        {!loading && gruppi.length === 0 ? (
          <Text style={styles.empty}>
            Non risulti gestore di alcun gruppo.
          </Text>
        ) : null}

        {gruppi.length > 1 && (
          <View style={styles.groupSelector}>
            <Text style={styles.label}>Gruppo</Text>
            <View style={styles.groupOptions}>
              {gruppi.map((gruppo) => (
                <Pressable
                  key={gruppo.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: gruppo.id === gruppoId }}
                  onPress={() => {
                    setErrore('');
                    setMessaggio('');
                    setFiltroUtenti('');
                    setGruppoId(gruppo.id);
                    void caricaMembri(gruppo.id);
                  }}
                  style={[styles.groupOption, gruppo.id === gruppoId && styles.groupOptionSelected]}
                >
                  <Text style={[styles.groupOptionText, gruppo.id === gruppoId && styles.groupOptionTextSelected]}>
                    {gruppo.titolo}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {errore ? <Text style={styles.error}>{errore}</Text> : null}
        {messaggio ? <Text style={styles.success}>{messaggio}</Text> : null}

        {gruppoId !== null && (
          <>
            <Text style={styles.sectionTitle}>Aggiungi un account esistente</Text>
            <TextInput
              accessibilityLabel="Cerca account da aggiungere"
              style={styles.input}
              value={filtroUtenti}
              onChangeText={setFiltroUtenti}
              placeholder="Cerca per nome, username o e-mail"
              placeholderTextColor="#64748b"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <ScrollView style={styles.availableUserList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {loadingMembri ? (
                <ActivityIndicator size="small" color="#2563eb" style={styles.loader} />
              ) : utentiDisponibiliFiltrati.length > 0 ? (
                utentiDisponibiliFiltrati.map((utente) => (
                  <Pressable
                    key={utente.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Aggiungi ${utente.nome} ${utente.cognome} al gruppo`}
                    disabled={saving || loadingMembri}
                    onPress={() => void aggiungiUtenteEsistente(utente)}
                    style={styles.availableUser}
                  >
                    <View style={styles.availableUserInfo}>
                      <Text style={styles.memberName}>{utente.nome} {utente.cognome}</Text>
                      <Text style={styles.memberEmail} numberOfLines={1}>
                        {utente.username} · {utente.email}
                      </Text>
                    </View>
                    <View style={styles.addButton}>
                      <Text style={styles.addButtonText}>{saving ? '…' : '+'}</Text>
                    </View>
                  </Pressable>
                ))
              ) : (
                <Text style={styles.empty}>Nessun account disponibile da aggiungere.</Text>
              )}
            </ScrollView>

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => {
                setErrore('');
                setMessaggio('');
                setFormVisibile(!formVisibile);
              }}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>
                {formVisibile ? 'Annulla' : 'Nuovo utente'}
              </Text>
            </Pressable>

            {formVisibile && (
              <View style={styles.form}>
                <Text style={styles.helper}>
                  Se l’e-mail appartiene già a un account attivo, potrai chiedere conferma per aggiungerlo.
                  Gli account disattivati non possono essere aggiunti.
                </Text>
                {([
                  ['nome', 'Nome'],
                  ['cognome', 'Cognome'],
                  ['username', 'Username'],
                  ['email', 'E-mail'],
                  ['password', 'Password (minimo 8 caratteri)'],
                ] as const).map(([field, label]) => (
                  <View key={field}>
                    <Text style={styles.label}>{label}</Text>
                    <TextInput
                      accessibilityLabel={label}
                      style={styles.input}
                      value={nuovoUtente[field]}
                      onChangeText={(value) => setNuovoUtente((corrente) => ({
                        ...corrente,
                        [field]: value,
                      }))}
                      secureTextEntry={field === 'password'}
                      keyboardType={field === 'email' ? 'email-address' : 'default'}
                      autoCapitalize={field === 'email' || field === 'username' ? 'none' : 'words'}
                    />
                  </View>
                ))}
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => void aggiungiUtente()}
                  style={[styles.primaryButton, saving && styles.disabledButton]}
                >
                  <Text style={styles.primaryButtonText}>
                    {saving ? 'Verifica…' : 'Verifica e aggiungi'}
                  </Text>
                </Pressable>
              </View>
            )}

            <Text style={styles.sectionTitle}>Elenco utenti</Text>
            {loadingMembri ? (
              <ActivityIndicator size="large" color="#2563eb" style={styles.loader} />
            ) : membri.length > 0 ? (
              membri.map((membro) => (
                <View key={membro.id} style={styles.member}>
                  <View style={styles.memberHeader}>
                    <View style={styles.memberInfo}>
                      <View style={styles.memberTitleRow}>
                        <Text style={styles.memberName}>{membro.nome} {membro.cognome}</Text>
                        {membro.ruolo_nome === 'gestore_gruppi' && (
                          <Text style={styles.roleBadge}>{membro.ruolo_descrizione}</Text>
                        )}
                      </View>
                      <Text style={styles.memberEmail} numberOfLines={1}>{membro.email}</Text>
                      <Text style={styles.memberStatus}>Stato: {membro.stato.replace('_', ' ')}</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Rimuovi ${membro.nome} ${membro.cognome} dal gruppo`}
                      disabled={saving}
                      onPress={() => void rimuoviUtente(membro)}
                      style={[styles.removeButton, saving && styles.disabledButton]}
                    >
                      <Text style={styles.removeButtonText}>−</Text>
                    </Pressable>
                  </View>
                  {(membro.stato === 'in_attesa' || membro.stato === 'rifiutato') && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void rinviaConferma(membro)}
                      style={styles.resendButton}
                    >
                      <Text style={styles.resendButtonText}>Reinvia invito di conferma</Text>
                    </Pressable>
                  )}
                </View>
              ))
            ) : (
              <Text style={styles.empty}>Nessun utente presente in questo gruppo.</Text>
            )}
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
    gap: 16,
    padding: 16,
    backgroundColor: '#f1f5f9',
  },
  backButton: { width: '100%', maxWidth: 760, minHeight: 40, justifyContent: 'center' },
  backText: { color: '#2563eb', fontSize: 15, fontWeight: '600' },
  card: { width: '100%', maxWidth: 760, padding: 20, borderRadius: 12, backgroundColor: '#fff', elevation: 3 },
  title: { color: '#0f172a', fontSize: 22, fontWeight: '700' },
  description: { marginTop: 8, marginBottom: 16, color: '#64748b', fontSize: 14, lineHeight: 20 },
  groupSelector: { marginBottom: 12 },
  groupOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  groupOption: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f1f5f9' },
  groupOptionSelected: { backgroundColor: '#dbeafe' },
  groupOptionText: { color: '#334155', fontSize: 14 },
  groupOptionTextSelected: { color: '#1d4ed8', fontWeight: '700' },
  label: { marginBottom: 6, color: '#334155', fontSize: 14, fontWeight: '600' },
  primaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 14, paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#2563eb' },
  primaryButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.55 },
  form: { gap: 8, marginBottom: 20, padding: 14, borderRadius: 8, backgroundColor: '#f8fafc' },
  helper: { marginBottom: 6, color: '#64748b', fontSize: 13, lineHeight: 19 },
  input: { minHeight: 44, marginBottom: 4, paddingHorizontal: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, backgroundColor: '#fff', color: '#0f172a', fontSize: 15 },
  sectionTitle: { marginTop: 6, marginBottom: 10, color: '#0f172a', fontSize: 18, fontWeight: '700' },
  availableUserList: { maxHeight: 280, marginBottom: 14, borderRadius: 8, backgroundColor: '#f8fafc' },
  availableUser: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  availableUserInfo: { flex: 1 },
  addButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: '#dbeafe' },
  addButtonText: { color: '#2563eb', fontSize: 24, lineHeight: 28, fontWeight: '700' },
  member: { marginBottom: 8, padding: 14, borderRadius: 8, backgroundColor: '#f8fafc' },
  memberHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  memberInfo: { flex: 1 },
  memberTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  memberName: { color: '#0f172a', fontSize: 15, fontWeight: '700' },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, backgroundColor: '#dbeafe', color: '#1d4ed8', fontSize: 11, fontWeight: '700' },
  memberEmail: { marginTop: 4, color: '#64748b', fontSize: 14 },
  memberStatus: { marginTop: 6, color: '#475569', fontSize: 13, textTransform: 'capitalize' },
  removeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: '#fee2e2' },
  removeButtonText: { color: '#b91c1c', fontSize: 22, lineHeight: 26, fontWeight: '700' },
  resendButton: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, backgroundColor: '#7c3aed' },
  resendButtonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  empty: { marginTop: 8, color: '#64748b', fontSize: 14 },
  error: { marginBottom: 12, padding: 10, borderRadius: 6, backgroundColor: '#fee2e2', color: '#b91c1c' },
  success: { marginBottom: 12, padding: 10, borderRadius: 6, backgroundColor: '#dcfce7', color: '#166534' },
  loader: { marginVertical: 16 },
});
