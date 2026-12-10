import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { getGroupIconUri } from '../utils/groupIcons';

interface AgendaEvent {
  id: number;
  creato_da: number;
  gruppo_titolo?: string;
  titolo: string;
  descrizione: string | null;
  tutto_il_giorno: boolean;
  data_inizio: string;
  data_fine: string;
  ora_inizio: string | null;
  ora_fine: string | null;
  visibile_a_tutti: boolean;
  utenti_autorizzati: number[];
  utenti_invitati?: { id: number; nome: string; cognome: string }[];
  creatore_nome: string;
  creatore_cognome: string;
}

interface AgendaUser {
  id: number;
  nome: string;
  cognome: string;
  username: string;
}

interface AgendaGroup {
  id: number;
  titolo: string;
  descrizione: string | null;
  icona: string | null;
  link_esterno: string | null;
  id_ruolo: number | null;
  ruolo_nome: string | null;
}

function IconaGruppoAgenda({ gruppo }: { gruppo: AgendaGroup }) {
  const iconUri = getGroupIconUri(gruppo.icona);
  return (
    <View style={styles.activeGroupIcon}>
      {iconUri ? (
        <Image source={{ uri: iconUri }} style={styles.groupIconImage} resizeMode="cover" />
      ) : (
        <Text style={styles.groupIconText}>?</Text>
      )}
    </View>
  );
}

interface EventForm {
  titolo: string;
  descrizione: string;
  tutto_il_giorno: boolean;
  data_inizio: string;
  data_fine: string;
  ora_inizio: string;
  ora_fine: string;
  visibile_a_tutti: boolean;
  utenti_autorizzati: number[];
}

const nomiMesi = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre',
];
const localeOrario = 'it-IT';
const giorniSettimana = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const giorniSettimanaPicker = ['Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa', 'Do'];

type DateTimeMode = 'date' | 'time';

interface DateTimeFieldProps {
  label: string;
  mode: DateTimeMode;
  value: Date;
  onChange: (value: Date) => void;
  onError: (message: string) => void;
  webPickerVisible: boolean;
  onWebPickerToggle: () => void;
  onWebPickerClose: () => void;
}

const webPickerStyle: CSSProperties = {
  boxSizing: 'border-box',
  width: '100%',
  minHeight: 44,
  padding: '0 12px',
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  backgroundColor: '#fff',
  color: '#0f172a',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  fontSize: 15,
};

function AgendaDateTimeField({
  label,
  mode,
  value,
  onChange,
  onError,
  webPickerVisible,
  onWebPickerToggle,
  onWebPickerClose,
}: DateTimeFieldProps) {
  const [nativePickerVisible, setNativePickerVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));

  if (Platform.OS === 'web') {
    const hourCycle = new Intl.DateTimeFormat(localeOrario, { hour: 'numeric' }).resolvedOptions().hourCycle;
    const usa24Ore = hourCycle === 'h23' || hourCycle === 'h24';
    const primoGiornoMese = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay();
    const offsetGiorni = (primoGiornoMese + 6) % 7;
    const giorniMese = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    const celleCalendario: (number | null)[] = [
      ...Array.from({ length: offsetGiorni }, () => null),
      ...Array.from({ length: giorniMese }, (_, index) => index + 1),
    ];
    const ore = usa24Ore
      ? Array.from({ length: 24 }, (_, index) => index)
      : Array.from({ length: 12 }, (_, index) => index + 1);
    const oraVisualizzata = usa24Ore ? value.getHours() : (value.getHours() % 12 || 12);

    const aggiornaOra = (ora: number, minuti: number) => {
      onChange(new Date(
        value.getFullYear(),
        value.getMonth(),
        value.getDate(),
        ora,
        minuti,
      ));
    };

    return (
      <View style={styles.pickerField}>
        <Text style={styles.label}>{label}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: webPickerVisible }}
          onPress={() => {
            if (!webPickerVisible && mode === 'date') {
              setCalendarMonth(new Date(value.getFullYear(), value.getMonth(), 1));
            }
            onWebPickerToggle();
          }}
          style={styles.pickerButton}
        >
          <Text style={styles.pickerButtonText}>
            {mode === 'date'
              ? value.toLocaleDateString('it-IT')
              : new Intl.DateTimeFormat(localeOrario, { hour: '2-digit', minute: '2-digit' }).format(value)}
          </Text>
        </Pressable>
        {webPickerVisible && mode === 'date' && (
          <View style={styles.webPickerPanel}>
            <View style={styles.webCalendarHeading}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mese precedente"
                onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                style={styles.webCalendarNav}
              >
                <Text style={styles.webCalendarNavText}>‹</Text>
              </Pressable>
              <Text numberOfLines={1} style={styles.webCalendarTitle}>
                {nomiMesi[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mese successivo"
                onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                style={styles.webCalendarNav}
              >
                <Text style={styles.webCalendarNavText}>›</Text>
              </Pressable>
            </View>
            <View style={styles.webCalendarGrid}>
              {giorniSettimanaPicker.map((giorno) => (
                <View key={giorno} style={styles.webCalendarCell}>
                  <Text style={styles.webCalendarWeekday}>{giorno}</Text>
                </View>
              ))}
              {celleCalendario.map((giorno, index) => (
                <View key={giorno === null ? `spazio-${index}` : giorno} style={styles.webCalendarCell}>
                  {giorno !== null && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${giorno} ${nomiMesi[calendarMonth.getMonth()]} ${calendarMonth.getFullYear()}`}
                      onPress={() => {
                        onChange(new Date(
                          calendarMonth.getFullYear(),
                          calendarMonth.getMonth(),
                          giorno,
                          value.getHours(),
                          value.getMinutes(),
                        ));
                        onWebPickerClose();
                      }}
                      style={[
                        styles.webCalendarDay,
                        giorno === value.getDate()
                          && calendarMonth.getMonth() === value.getMonth()
                          && calendarMonth.getFullYear() === value.getFullYear()
                          && styles.webCalendarSelectedDay,
                      ]}
                    >
                      <Text
                        style={[
                          styles.webCalendarDayText,
                          giorno === value.getDate()
                            && calendarMonth.getMonth() === value.getMonth()
                            && calendarMonth.getFullYear() === value.getFullYear()
                            && styles.webCalendarSelectedDayText,
                        ]}
                      >
                        {giorno}
                      </Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          </View>
        )}
        {webPickerVisible && mode === 'time' && (
          <View style={styles.webPickerPanel}>
            <View style={styles.webTimePicker}>
              <View style={styles.webTimePart}>
                <Text style={styles.webTimeLabel}>Ora</Text>
                {createElement(
                  'select',
                  {
                    'aria-label': 'Ora',
                    value: String(oraVisualizzata),
                    onChange: (event) => {
                      let ora = Number((event.currentTarget as HTMLSelectElement).value);
                      if (!usa24Ore) {
                        ora = (ora % 12) + (value.getHours() >= 12 ? 12 : 0);
                      }
                      aggiornaOra(ora, value.getMinutes());
                    },
                    style: webPickerStyle,
                  },
                  ore.map((ora) => createElement('option', { key: ora, value: ora }, String(ora).padStart(2, '0'))),
                )}
              </View>
              <View style={styles.webTimePart}>
                <Text style={styles.webTimeLabel}>Minuti</Text>
                {createElement(
                  'select',
                  {
                    'aria-label': 'Minuti',
                    value: String(value.getMinutes()),
                    onChange: (event) => aggiornaOra(
                      value.getHours(),
                      Number((event.currentTarget as HTMLSelectElement).value),
                    ),
                    style: webPickerStyle,
                  },
                  Array.from({ length: 60 }, (_, minuti) => createElement(
                    'option',
                    { key: minuti, value: minuti },
                    String(minuti).padStart(2, '0'),
                  )),
                )}
              </View>
              {!usa24Ore && (
                <View style={styles.webTimePart}>
                  <Text style={styles.webTimeLabel}>Periodo</Text>
                  {createElement(
                    'select',
                    {
                      'aria-label': 'Periodo',
                      value: value.getHours() >= 12 ? 'PM' : 'AM',
                      onChange: (event) => {
                        const oraDodiciOre = value.getHours() % 12;
                        aggiornaOra(
                          oraDodiciOre + ((event.currentTarget as HTMLSelectElement).value === 'PM' ? 12 : 0),
                          value.getMinutes(),
                        );
                      },
                      style: webPickerStyle,
                    },
                    ['AM', 'PM'].map((periodo) => createElement('option', { key: periodo, value: periodo }, periodo)),
                  )}
                </View>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={onWebPickerClose}
              style={styles.webPickerDoneButton}
            >
              <Text style={styles.pickerDoneText}>Fatto</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  const apriPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode,
        display: mode === 'date' ? 'calendar' : 'clock',
        onValueChange: (_event, selectedDate) => onChange(selectedDate),
        onError: (error) => onError(error.message),
      });
    } else {
      setNativePickerVisible(true);
    }
  };

  return (
    <View style={styles.pickerField}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" onPress={apriPicker} style={styles.pickerButton}>
        <Text style={styles.pickerButtonText}>
          {mode === 'date'
            ? value.toLocaleDateString()
            : value.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </Pressable>
      {Platform.OS === 'ios' && nativePickerVisible && (
        <View style={styles.iosPickerContainer}>
          <DateTimePicker
            value={value}
            mode={mode}
            display="spinner"
            onValueChange={(_event, selectedDate) => onChange(selectedDate)}
            onDismiss={() => setNativePickerVisible(false)}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setNativePickerVisible(false)}
            style={styles.pickerDoneButton}
          >
            <Text style={styles.pickerDoneText}>Fatto</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function dataLocale(date: Date): string {
  const anno = date.getFullYear();
  const mese = String(date.getMonth() + 1).padStart(2, '0');
  const giorno = String(date.getDate()).padStart(2, '0');
  return `${anno}-${mese}-${giorno}`;
}

function dataDaStringa(value: string): Date {
  const [anno, mese, giorno] = value.split('-').map(Number);
  return new Date(anno, mese - 1, giorno);
}

function dataFormattata(value: string): string {
  return dataDaStringa(value).toLocaleDateString(localeOrario);
}

function valoreDataOra(data: string, ora: string): Date {
  const [anno, mese, giorno] = data.split('-').map(Number);
  const [ore, minuti] = ora.split(':').map(Number);
  return new Date(anno, mese - 1, giorno, ore, minuti);
}

function oraLocale(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function nuovaForm(data: string): EventForm {
  return {
    titolo: '',
    descrizione: '',
    tutto_il_giorno: false,
    data_inizio: data,
    data_fine: data,
    ora_inizio: '09:00',
    ora_fine: '10:00',
    visibile_a_tutti: true,
    utenti_autorizzati: [],
  };
}

export default function AgendaScreen() {
  const { token, utente, gruppoAttivoId, impostaGruppoAttivo } = useAuth();
  const router = useRouter();
  const oggi = dataLocale(new Date());
  const [mese, setMese] = useState(() => {
    const now = new Date();
    return { anno: now.getFullYear(), indice: now.getMonth() };
  });
  const [giornoSelezionato, setGiornoSelezionato] = useState(oggi);
  const [impegni, setImpegni] = useState<AgendaEvent[]>([]);
  const [invitatiVisibili, setInvitatiVisibili] = useState<number[]>([]);
  const [utenti, setUtenti] = useState<AgendaUser[]>([]);
  const [gruppi, setGruppi] = useState<AgendaGroup[]>([]);
  const [gruppiLoading, setGruppiLoading] = useState(true);
  const [gruppiVisibili, setGruppiVisibili] = useState(false);
  const [filtroGruppi, setFiltroGruppi] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errore, setErrore] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const [formVisibile, setFormVisibile] = useState(false);
  const [webPickerAttivo, setWebPickerAttivo] = useState<string | null>(null);
  const [modificaId, setModificaId] = useState<number | null>(null);
  const [form, setForm] = useState<EventForm>(nuovaForm(oggi));

  const chiaveMese = `${mese.anno}-${String(mese.indice + 1).padStart(2, '0')}`;
  const gruppoAttivo = gruppi.find((gruppo) => gruppo.id === gruppoAttivoId) ?? null;
  const gruppiFiltrati = useMemo(() => {
    const filtro = filtroGruppi.trim().toLocaleLowerCase();
    return filtro
      ? gruppi.filter((gruppo) => gruppo.titolo.toLocaleLowerCase().includes(filtro))
      : gruppi;
  }, [filtroGruppi, gruppi]);
  const isAdminSistema = utente?.id_ruolo === 1;
  const puoGestireAgenda = gruppoAttivo?.id_ruolo === 1 || gruppoAttivo?.ruolo_nome === 'gestore_gruppi';
  const puoMostrareInvitati = isAdminSistema || puoGestireAgenda;
  const puoGestireGruppi = isAdminSistema || gruppi.some((gruppo) =>
    gruppo.id_ruolo === 1 || gruppo.ruolo_nome === 'gestore_gruppi');
  const proprietaPickerWeb = (label: string) => ({
    webPickerVisible: webPickerAttivo === label,
    onWebPickerToggle: () => setWebPickerAttivo((corrente) => (corrente === label ? null : label)),
    onWebPickerClose: () => setWebPickerAttivo(null),
  });

  const caricaImpegni = useCallback(async () => {
    if (!token || !gruppoAttivoId) return;
    setErrore('');
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/agenda.php?mese=${chiaveMese}&id_gruppo=${gruppoAttivoId}`,
        {
        headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossibile caricare l’agenda');
      setImpegni(data as AgendaEvent[]);
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Impossibile caricare l’agenda');
    }
  }, [chiaveMese, gruppoAttivoId, token]);

  useEffect(() => {
    if (!token) return;
    let mounted = true;
    fetch(`${API_BASE_URL}/api/gruppi.php`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile caricare i gruppi');
        return data as AgendaGroup[];
      })
      .then((data) => {
        if (mounted) {
          const gruppiDisponibili = data
            .filter((item) => isAdminSistema || item.id_ruolo !== null)
            .map((item) => ({
              ...item,
              id: Number(item.id),
              id_ruolo: item.id_ruolo === null ? null : Number(item.id_ruolo),
            }));
          setGruppi(gruppiDisponibili);
          const selected = gruppiDisponibili.some((item) => item.id === gruppoAttivoId)
            ? gruppoAttivoId
            : gruppiDisponibili[0]?.id ?? null;
          if (selected !== gruppoAttivoId) impostaGruppoAttivo(selected);
          setErrore('');
        }
      })
      .catch((error: unknown) => {
        if (mounted) {
          setErrore(error instanceof Error ? error.message : 'Impossibile caricare l’agenda');
        }
      })
      .finally(() => {
        if (mounted) setGruppiLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isAdminSistema, token, gruppoAttivoId, impostaGruppoAttivo]);

  useEffect(() => {
    if (!token || !gruppoAttivoId) return;
    let mounted = true;
    fetch(`${API_BASE_URL}/api/agenda.php?mese=${chiaveMese}&id_gruppo=${gruppoAttivoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile caricare l’agenda');
        return data as AgendaEvent[];
      })
      .then((data) => {
        if (mounted) setImpegni(data);
      })
      .catch((error: unknown) => {
        if (mounted) setErrore(error instanceof Error ? error.message : 'Impossibile caricare l’agenda');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [chiaveMese, gruppoAttivoId, token]);

  useEffect(() => {
    if (!token || !gruppoAttivoId) return;
    let mounted = true;
    fetch(`${API_BASE_URL}/api/agenda.php?azione=utenti&id_gruppo=${gruppoAttivoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile caricare gli utenti');
        return data as AgendaUser[];
      })
      .then((data) => {
        if (mounted) setUtenti(data.map((item) => ({ ...item, id: Number(item.id) })));
      })
      .catch((error: unknown) => {
        if (mounted) setErrore(error instanceof Error ? error.message : 'Impossibile caricare gli utenti');
      });
    return () => {
      mounted = false;
    };
  }, [gruppoAttivoId, token]);

  const giorniCalendario = useMemo(() => {
    const primoGiorno = new Date(mese.anno, mese.indice, 1);
    const lunediPrimaSettimana = (primoGiorno.getDay() + 6) % 7;
    const inizioGriglia = new Date(mese.anno, mese.indice, 1 - lunediPrimaSettimana);
    return Array.from({ length: 42 }, (_, indice) => {
      const date = new Date(inizioGriglia);
      date.setDate(inizioGriglia.getDate() + indice);
      return date;
    });
  }, [mese]);

  const impegniGiorno = impegni.filter(
    (impegno) => impegno.data_inizio <= giornoSelezionato && impegno.data_fine >= giornoSelezionato,
  );

  const cambiaMese = (delta: number) => {
    const nuovoMese = new Date(mese.anno, mese.indice + delta, 1);
    setLoading(true);
    setMese({ anno: nuovoMese.getFullYear(), indice: nuovoMese.getMonth() });
    setGiornoSelezionato(dataLocale(nuovoMese));
  };

  const apriNuovo = () => {
    if (!gruppoAttivoId || !puoGestireAgenda) return;
    setWebPickerAttivo(null);
    setModificaId(null);
    setForm(nuovaForm(giornoSelezionato));
    setErrore('');
    setMessaggio('');
    setFormVisibile(true);
  };

  const apriModifica = (impegno: AgendaEvent) => {
    if (!puoGestireAgenda) return;
    setWebPickerAttivo(null);
    setModificaId(impegno.id);
    setForm({
      titolo: impegno.titolo,
      descrizione: impegno.descrizione ?? '',
      tutto_il_giorno: impegno.tutto_il_giorno,
      data_inizio: impegno.data_inizio,
      data_fine: impegno.data_fine,
      ora_inizio: impegno.ora_inizio?.slice(0, 5) ?? '09:00',
      ora_fine: impegno.ora_fine?.slice(0, 5) ?? '10:00',
      visibile_a_tutti: impegno.visibile_a_tutti,
      utenti_autorizzati: impegno.utenti_autorizzati,
    });
    setErrore('');
    setMessaggio('');
    setFormVisibile(true);
  };

  const aggiornaForm = <K extends keyof EventForm>(campo: K, valore: EventForm[K]) => {
    setForm((corrente) => ({ ...corrente, [campo]: valore }));
  };

  const salvaImpegno = async () => {
    if (!gruppoAttivoId || !puoGestireAgenda) return;
    setSaving(true);
    setErrore('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/agenda.php`, {
        method: modificaId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...form, id: modificaId, id_gruppo: gruppoAttivoId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossibile salvare l’impegno');
      setWebPickerAttivo(null);
      setFormVisibile(false);
      setMessaggio(modificaId ? 'Impegno aggiornato.' : 'Impegno aggiunto all’agenda.');
      await caricaImpegni();
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Errore durante il salvataggio');
    } finally {
      setSaving(false);
    }
  };

  const eliminaImpegno = async (id: number) => {
    if (!gruppoAttivoId || !puoGestireAgenda) return;
    setErrore('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/agenda.php?id=${id}&id_gruppo=${gruppoAttivoId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossibile eliminare l’impegno');
      setMessaggio('Impegno eliminato.');
      await caricaImpegni();
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Errore durante l’eliminazione');
    }
  };

  const confermaEliminazione = (impegno: AgendaEvent) => {
    const messaggioConferma = `Eliminare "${impegno.titolo}"?`;
    if (Platform.OS === 'web') {
      if (window.confirm(messaggioConferma)) void eliminaImpegno(impegno.id);
      return;
    }
    Alert.alert('Elimina impegno', messaggioConferma, [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Elimina', style: 'destructive', onPress: () => void eliminaImpegno(impegno.id) },
    ]);
  };

  const selezionaUtente = (id: number) => {
    setForm((corrente) => {
      const selezionati = corrente.utenti_autorizzati.includes(id)
        ? corrente.utenti_autorizzati.filter((utenteId) => utenteId !== id)
        : [...corrente.utenti_autorizzati, id];
      return { ...corrente, utenti_autorizzati: selezionati };
    });
  };

  const selezionaGruppoAgenda = (gruppo: AgendaGroup) => {
    impostaGruppoAttivo(gruppo.id);
    setGruppiVisibili(false);
    setFiltroGruppi('');
    setFormVisibile(false);
    setWebPickerAttivo(null);
    setLoading(true);
    setGiornoSelezionato(oggi);
    setImpegni([]);
  };

  const apriLinkGruppo = async () => {
    if (!gruppoAttivo?.link_esterno) return;
    setErrore('');
    try {
      await Linking.openURL(gruppoAttivo.link_esterno);
    } catch {
      const messaggioErrore = 'Impossibile aprire il collegamento esterno del gruppo.';
      if (Platform.OS === 'web') setErrore(messaggioErrore);
      else Alert.alert('Collegamento non disponibile', messaggioErrore);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <View style={styles.titleContent}>
            <Text style={styles.title}>Agenda</Text>
            {gruppoAttivo && (
              <View style={styles.groupInfoRow}>
                <View style={styles.activeGroupSummary}>
                  {gruppoAttivo.link_esterno ? (
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`Apri il collegamento esterno del gruppo ${gruppoAttivo.titolo}`}
                      onPress={() => void apriLinkGruppo()}
                      style={styles.groupIconLink}
                    >
                      <IconaGruppoAgenda gruppo={gruppoAttivo} />
                    </Pressable>
                  ) : (
                    <IconaGruppoAgenda gruppo={gruppoAttivo} />
                  )}
                  <Text
                    accessibilityLabel={[
                      gruppoAttivo.titolo,
                      gruppoAttivo.descrizione,
                    ].filter(Boolean).join('. ')}
                    numberOfLines={1}
                    style={styles.activeGroupName}
                  >
                    {gruppoAttivo.titolo}
                  </Text>
                </View>
                {gruppi.length > 1 && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setFiltroGruppi('');
                      setGruppiVisibili(true);
                    }}
                    style={styles.changeGroupButton}
                  >
                    <Text style={styles.changeGroupText}>Cambia gruppo</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </View>

        {errore ? <Text style={styles.error}>{errore}</Text> : null}
        {messaggio ? <Text style={styles.success}>{messaggio}</Text> : null}

        <Modal
          visible={gruppiVisibili}
          animationType="fade"
          transparent
          onRequestClose={() => setGruppiVisibili(false)}
        >
          <View style={styles.groupPickerOverlay}>
            <View style={styles.groupPickerModal}>
              <View style={styles.groupPickerHeading}>
                <Text style={styles.groupPickerTitle}>Seleziona gruppo</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Chiudi selezione gruppi"
                  onPress={() => setGruppiVisibili(false)}
                  hitSlop={8}
                >
                  <Text style={styles.groupPickerClose}>×</Text>
                </Pressable>
              </View>
              {isAdminSistema ? (
                <Text style={styles.groupPickerHelper}>Puoi consultare l’agenda di ogni gruppo.</Text>
              ) : null}
              <TextInput
                style={styles.groupSearchInput}
                value={filtroGruppi}
                onChangeText={setFiltroGruppi}
                placeholder="Cerca un gruppo"
                placeholderTextColor="#64748b"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.groupPickerList}>
                {gruppiFiltrati.map((gruppo) => (
                  <Pressable
                    key={gruppo.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: gruppo.id === gruppoAttivoId }}
                    onPress={() => selezionaGruppoAgenda(gruppo)}
                    style={[styles.groupSelectorOption, gruppo.id === gruppoAttivoId && styles.groupSelectorOptionSelected]}
                  >
                    <View style={styles.groupSelectorIcon}>
                      {getGroupIconUri(gruppo.icona) ? (
                        <Image
                          source={{ uri: getGroupIconUri(gruppo.icona)! }}
                          style={styles.groupIconImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <Text style={styles.groupIconText}>?</Text>
                      )}
                    </View>
                    <Text style={styles.groupSelectorName}>{gruppo.titolo}</Text>
                    {gruppo.ruolo_nome === 'gestore_gruppi' ? (
                      <Text style={styles.groupSelectorRole}>Gestore gruppi</Text>
                    ) : gruppo.id_ruolo === 1 ? (
                      <Text style={styles.groupSelectorRole}>Gestore gruppi</Text>
                    ) : null}
                  </Pressable>
                ))}
                {!gruppiFiltrati.length ? <Text style={styles.groupPickerEmpty}>Nessun gruppo trovato.</Text> : null}
              </ScrollView>
              {puoGestireGruppi && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setGruppiVisibili(false);
                    router.push('/gruppi');
                  }}
                  style={styles.manageGroupsButton}
                >
                  <Text style={styles.manageGroupsText}>Gestisci gruppi</Text>
                </Pressable>
              )}
            </View>
          </View>
        </Modal>
        {puoGestireAgenda && (
          <View style={styles.headerActionRow}>
            <Pressable accessibilityRole="button" onPress={apriNuovo} style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>Nuovo impegno</Text>
            </Pressable>
          </View>
        )}
      </View>

        {gruppiLoading ? (
          <ActivityIndicator size="large" color="#2563eb" style={styles.loader} />
        ) : !gruppoAttivo ? (
          <View style={styles.noGroupNotice}>
            <Text style={styles.emptyText}>Per visualizzare un’Agenda devi appartenere a un gruppo.</Text>
            {utente?.id_ruolo === 1 && (
              <Pressable accessibilityRole="button" onPress={() => router.push('/gruppi')} style={styles.manageGroupsButton}>
                <Text style={styles.manageGroupsText}>Apri gestione gruppi</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.agendaContent}>
        <View style={styles.card}>
        <View style={styles.monthNavigation}>
          <Pressable accessibilityRole="button" onPress={() => cambiaMese(-1)} style={styles.monthButton}>
            <Text style={styles.monthButtonText}>‹</Text>
          </Pressable>
          <Text style={styles.monthTitle}>{nomiMesi[mese.indice]} {mese.anno}</Text>
          <Pressable accessibilityRole="button" onPress={() => cambiaMese(1)} style={styles.monthButton}>
            <Text style={styles.monthButtonText}>›</Text>
          </Pressable>
        </View>

        <View style={styles.calendar}>
          {giorniSettimana.map((giorno) => (
            <Text key={giorno} style={styles.weekday}>{giorno}</Text>
          ))}
          {giorniCalendario.map((date) => {
            const chiave = dataLocale(date);
            const nelMese = date.getMonth() === mese.indice;
            const selezionato = chiave === giornoSelezionato;
            const haImpegni = impegni.some(
              (impegno) => impegno.data_inizio <= chiave && impegno.data_fine >= chiave,
            );
            return (
              <Pressable
                key={chiave}
                accessibilityRole="button"
                accessibilityLabel={`${date.getDate()} ${nomiMesi[date.getMonth()]}`}
                onPress={() => {
                  setGiornoSelezionato(chiave);
                  if (!nelMese) setMese({ anno: date.getFullYear(), indice: date.getMonth() });
                }}
                style={[styles.dayCell, !nelMese && styles.outsideMonth, selezionato && styles.selectedDay]}
              >
                <Text style={[styles.dayNumber, !nelMese && styles.outsideMonthText, selezionato && styles.selectedDayText]}>
                  {date.getDate()}
                </Text>
                {haImpegni ? <View style={[styles.eventDot, selezionato && styles.selectedEventDot]} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.listTitle}>Impegni del {dataFormattata(giornoSelezionato)}</Text>
        {loading ? (
          <ActivityIndicator size="large" color="#2563eb" style={styles.loader} />
        ) : impegniGiorno.length ? (
          impegniGiorno.map((impegno) => {
            const dataInizio = dataFormattata(impegno.data_inizio);
            const dataFine = dataFormattata(impegno.data_fine);
            return (
              <View key={impegno.id} style={styles.eventCard}>
                <View style={styles.eventInfo}>
                  <Text style={styles.eventTitle}>{impegno.titolo}</Text>
                  {isAdminSistema && impegno.gruppo_titolo ? (
                    <Text style={styles.eventGroup}>Gruppo: {impegno.gruppo_titolo}</Text>
                  ) : null}
                  <Text style={styles.eventSchedule}>
                    {impegno.tutto_il_giorno
                      ? `Tutto il giorno · ${dataInizio}${impegno.data_fine !== impegno.data_inizio ? ` – ${dataFine}` : ''}`
                      : `${dataInizio} ${impegno.ora_inizio?.slice(0, 5)} – ${dataFine} ${impegno.ora_fine?.slice(0, 5)}`}
                  </Text>
                  {impegno.descrizione ? <Text style={styles.eventDescription}>{impegno.descrizione}</Text> : null}
                  {!impegno.visibile_a_tutti ? <Text style={styles.visibilityTag}>Visibile solo agli utenti selezionati</Text> : null}
                  {impegno.creato_da !== utente?.id ? (
                    <Text style={styles.creatorText}>
                      Creato da {impegno.creatore_nome} {impegno.creatore_cognome}
                    </Text>
                  ) : null}
                  {puoMostrareInvitati && (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: invitatiVisibili.includes(impegno.id) }}
                        onPress={() => setInvitatiVisibili((corrente) => (
                          corrente.includes(impegno.id)
                            ? corrente.filter((id) => id !== impegno.id)
                            : [...corrente, impegno.id]
                        ))}
                        style={styles.inviteeButton}
                      >
                        <Text style={styles.inviteeButtonText}>
                          {invitatiVisibili.includes(impegno.id)
                            ? 'Nascondi utenti'
                            : 'Mostra utenti del gruppo'}
                        </Text>
                      </Pressable>
                      {invitatiVisibili.includes(impegno.id) && (
                        <View style={styles.inviteeList}>
                          {impegno.utenti_invitati?.length ? (
                            impegno.utenti_invitati.map((invitato) => (
                              <Text key={invitato.id} style={styles.inviteeText}>
                                {invitato.nome} {invitato.cognome}
                              </Text>
                            ))
                          ) : (
                            <Text style={styles.inviteeText}>Nessun utente invitato.</Text>
                          )}
                        </View>
                      )}
                    </>
                  )}
                </View>
                {puoGestireAgenda && (
                  <View style={styles.eventActions}>
                    <Pressable accessibilityRole="button" onPress={() => apriModifica(impegno)} style={styles.editButton}>
                      <Text style={styles.actionText}>Modifica</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => confermaEliminazione(impegno)} style={styles.deleteButton}>
                      <Text style={styles.actionText}>Elimina</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })
        ) : (
          <Text style={styles.emptyText}>Nessun impegno visibile per questa giornata.</Text>
        )}
      </View>
          </View>
        )}
      <Modal
        visible={formVisibile}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!saving) {
            setWebPickerAttivo(null);
            setFormVisibile(false);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{modificaId ? 'Modifica impegno' : 'Nuovo impegno'}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
              <Text style={styles.label}>Titolo *</Text>
              <TextInput
                style={styles.input}
                value={form.titolo}
                onChangeText={(value) => aggiornaForm('titolo', value)}
                maxLength={150}
                placeholder="Titolo dell’impegno"
              />
              <Text style={styles.label}>Note</Text>
              <TextInput
                style={[styles.input, styles.descriptionInput]}
                value={form.descrizione}
                onChangeText={(value) => aggiornaForm('descrizione', value)}
                multiline
                textAlignVertical="top"
                placeholder="Dettagli aggiuntivi (facoltativi)"
              />

              <View style={styles.switchRow}>
                <View style={styles.switchText}>
                  <Text style={styles.label}>Impegno per l’intera giornata</Text>
                  <Text style={styles.helper}>Può durare uno o più giorni consecutivi.</Text>
                </View>
                <Switch
                  value={form.tutto_il_giorno}
                  onValueChange={(value) => {
                    setWebPickerAttivo(null);
                    aggiornaForm('tutto_il_giorno', value);
                  }}
                />
              </View>

              <AgendaDateTimeField
                {...proprietaPickerWeb('Data inizio')}
                label="Data inizio"
                mode="date"
                value={valoreDataOra(form.data_inizio, form.ora_inizio)}
                onChange={(value) => aggiornaForm('data_inizio', dataLocale(value))}
                onError={setErrore}
              />
              {!form.tutto_il_giorno && (
                <AgendaDateTimeField
                  {...proprietaPickerWeb('Ora inizio')}
                  label="Ora inizio"
                  mode="time"
                  value={valoreDataOra(form.data_inizio, form.ora_inizio)}
                  onChange={(value) => aggiornaForm('ora_inizio', oraLocale(value))}
                  onError={setErrore}
                />
              )}

              <AgendaDateTimeField
                {...proprietaPickerWeb('Data fine')}
                label="Data fine"
                mode="date"
                value={valoreDataOra(form.data_fine, form.ora_fine)}
                onChange={(value) => aggiornaForm('data_fine', dataLocale(value))}
                onError={setErrore}
              />
              {!form.tutto_il_giorno && (
                <AgendaDateTimeField
                  {...proprietaPickerWeb('Ora fine')}
                  label="Ora fine"
                  mode="time"
                  value={valoreDataOra(form.data_fine, form.ora_fine)}
                  onChange={(value) => aggiornaForm('ora_fine', oraLocale(value))}
                  onError={setErrore}
                />
              )}

              <View style={styles.switchRow}>
                <View style={styles.switchText}>
                  <Text style={styles.label}>Visibile a tutti</Text>
                  <Text style={styles.helper}>Se disattivato, scegli chi potrà vedere l’impegno.</Text>
                </View>
                <Switch value={form.visibile_a_tutti} onValueChange={(value) => aggiornaForm('visibile_a_tutti', value)} />
              </View>

              {!form.visibile_a_tutti && (
                <View style={styles.userPicker}>
                  <Text style={styles.label}>Utenti autorizzati</Text>
                  <Text style={styles.helper}>Tu, come creatore, potrai sempre vedere l’impegno.</Text>
                  {utenti.map((persona) => {
                    const selected = form.utenti_autorizzati.includes(persona.id);
                    return (
                      <Pressable
                        key={persona.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => selezionaUtente(persona.id)}
                        style={styles.userChoice}
                      >
                        <Text style={[styles.checkbox, selected && styles.checkboxSelected]}>
                          {selected ? '✓' : ''}
                        </Text>
                        <Text style={styles.userChoiceText}>
                          {persona.nome} {persona.cognome} ({persona.username})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {errore ? <Text style={styles.error}>{errore}</Text> : null}
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => {
                  setWebPickerAttivo(null);
                  setFormVisibile(false);
                }}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Annulla</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={salvaImpegno}
                style={[styles.primaryButton, saving && styles.disabledButton]}
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Salva</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', gap: 16, padding: 16, backgroundColor: '#f1f5f9' },
  card: { width: '100%', maxWidth: 760, padding: 20, borderRadius: 12, backgroundColor: '#fff', elevation: 3 },
  titleRow: { gap: 10 },
  titleContent: { minWidth: 0, gap: 6 },
  title: { color: '#0f172a', fontSize: 22, fontWeight: '700' },
  groupInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  activeGroupSummary: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  activeGroupIcon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 6 },
  groupIconLink: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#eff6ff' },
  groupIconImage: { width: '100%', height: '100%' },
  groupIconText: { fontSize: 18 },
  activeGroupName: { flexShrink: 1, color: '#475569', fontSize: 14, fontWeight: '600' },
  changeGroupButton: { paddingVertical: 6, paddingHorizontal: 8 },
  changeGroupText: { color: '#2563eb', fontSize: 13, fontWeight: '700' },
  headerActionRow: { alignItems: 'flex-end' },
  description: { marginTop: 6, color: '#64748b', fontSize: 14, lineHeight: 20 },
  primaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#2563eb' },
  primaryButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.55 },
  error: { marginTop: 12, padding: 10, borderRadius: 6, backgroundColor: '#fee2e2', color: '#b91c1c' },
  success: { marginTop: 12, padding: 10, borderRadius: 6, backgroundColor: '#dcfce7', color: '#166534' },
  groupPickerOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(15, 23, 42, 0.5)' },
  groupPickerModal: { width: '100%', maxWidth: 480, maxHeight: '85%', padding: 20, borderRadius: 12, backgroundColor: '#fff' },
  groupPickerHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  groupPickerTitle: { color: '#0f172a', fontSize: 20, fontWeight: '700' },
  groupPickerClose: { color: '#475569', fontSize: 28, lineHeight: 32 },
  groupPickerHelper: { marginBottom: 10, color: '#64748b', fontSize: 13 },
  groupSearchInput: { minHeight: 44, marginBottom: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, color: '#0f172a', fontSize: 15 },
  groupPickerList: { flexShrink: 1 },
  groupPickerEmpty: { paddingVertical: 16, color: '#64748b', textAlign: 'center' },
  groupSelectorOption: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, borderRadius: 6 },
  groupSelectorOptionSelected: { backgroundColor: '#dbeafe' },
  groupSelectorIcon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 6 },
  groupSelectorName: { flex: 1, color: '#334155', fontSize: 14, fontWeight: '600' },
  groupSelectorRole: { color: '#64748b', fontSize: 11 },
  manageGroupsButton: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 7 },
  manageGroupsText: { color: '#2563eb', fontSize: 13, fontWeight: '700' },
  noGroupNotice: { alignItems: 'flex-start', marginTop: 10, paddingVertical: 8 },
  agendaContent: { width: '100%', maxWidth: 760, alignItems: 'center', gap: 16 },
  monthNavigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 },
  monthButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#eff6ff' },
  monthButtonText: { color: '#1d4ed8', fontSize: 28, lineHeight: 32 },
  monthTitle: { color: '#0f172a', fontSize: 18, fontWeight: '700' },
  calendar: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.2857%', paddingVertical: 8, color: '#64748b', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  dayCell: { width: '14.2857%', height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  outsideMonth: { opacity: 0.4 },
  selectedDay: { backgroundColor: '#2563eb', opacity: 1 },
  dayNumber: { color: '#0f172a', fontSize: 14 },
  outsideMonthText: { color: '#64748b' },
  selectedDayText: { color: '#fff', fontWeight: '700' },
  eventDot: { position: 'absolute', bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: '#2563eb' },
  selectedEventDot: { backgroundColor: '#fff' },
  listTitle: { color: '#0f172a', fontSize: 18, fontWeight: '700' },
  loader: { marginVertical: 24 },
  eventCard: { flexDirection: 'column', alignItems: 'stretch', gap: 10, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  eventInfo: { minWidth: 0 },
  eventTitle: { color: '#0f172a', fontSize: 16, fontWeight: '700' },
  eventGroup: { marginTop: 4, color: '#475569', fontSize: 13, fontWeight: '600' },
  eventSchedule: { marginTop: 4, color: '#334155', fontSize: 13 },
  eventDescription: { marginTop: 6, color: '#475569', fontSize: 14, lineHeight: 19 },
  visibilityTag: { marginTop: 6, color: '#7c3aed', fontSize: 12, fontWeight: '600' },
  creatorText: { marginTop: 6, color: '#64748b', fontSize: 12 },
  inviteeButton: { alignSelf: 'flex-start', marginTop: 8, paddingVertical: 4 },
  inviteeButtonText: { color: '#2563eb', fontSize: 13, fontWeight: '600' },
  inviteeList: { gap: 3, marginTop: 4, padding: 8, borderRadius: 6, backgroundColor: '#f8fafc' },
  inviteeText: { color: '#475569', fontSize: 13 },
  eventActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  editButton: { alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 6, backgroundColor: '#0284c7' },
  deleteButton: { alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 6, backgroundColor: '#dc2626' },
  actionText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  emptyText: { marginTop: 14, color: '#64748b', fontSize: 14 },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: 'rgba(15, 23, 42, 0.5)' },
  modalCard: { width: '100%', maxWidth: 520, maxHeight: '92%', padding: 20, borderRadius: 12, backgroundColor: '#fff' },
  modalTitle: { marginBottom: 16, color: '#0f172a', fontSize: 20, fontWeight: '700' },
  label: { marginTop: 8, marginBottom: 6, color: '#334155', fontSize: 14, fontWeight: '600' },
  input: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, color: '#0f172a', fontSize: 15 },
  pickerField: { marginTop: 2 },
  pickerButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, backgroundColor: '#fff' },
  pickerButtonText: { color: '#0f172a', fontSize: 15 },
  webPickerPanel: { marginTop: 8, padding: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, backgroundColor: '#fff' },
  webCalendarHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  webCalendarNav: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 6, backgroundColor: '#eff6ff' },
  webCalendarNavText: { color: '#1d4ed8', fontSize: 24, lineHeight: 28 },
  webCalendarTitle: { flexShrink: 1, color: '#0f172a', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  webCalendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  webCalendarCell: { width: '14.2857%', height: 36, alignItems: 'center', justifyContent: 'center' },
  webCalendarWeekday: { color: '#64748b', fontSize: 12, fontWeight: '700' },
  webCalendarDay: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  webCalendarSelectedDay: { backgroundColor: '#2563eb' },
  webCalendarDayText: { color: '#0f172a', fontSize: 14 },
  webCalendarSelectedDayText: { color: '#fff', fontWeight: '700' },
  webTimePicker: { flexDirection: 'row', gap: 8 },
  webTimePart: { flex: 1, minWidth: 0 },
  webTimeLabel: { marginBottom: 4, color: '#64748b', fontSize: 12, fontWeight: '600' },
  webPickerDoneButton: { minHeight: 40, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 8 },
  iosPickerContainer: { marginTop: 8, padding: 8, borderRadius: 8, backgroundColor: '#f8fafc' },
  pickerDoneButton: { minHeight: 40, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 8 },
  pickerDoneText: { color: '#2563eb', fontSize: 15, fontWeight: '700' },
  descriptionInput: { minHeight: 84, paddingTop: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12, paddingVertical: 6 },
  switchText: { flex: 1 },
  helper: { color: '#64748b', fontSize: 12, lineHeight: 17 },
  userPicker: { marginTop: 8, padding: 12, borderRadius: 8, backgroundColor: '#f8fafc' },
  userChoice: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 42 },
  checkbox: { width: 20, height: 20, borderWidth: 1, borderColor: '#94a3b8', borderRadius: 4, color: '#fff', textAlign: 'center', overflow: 'hidden' },
  checkboxSelected: { borderColor: '#2563eb', backgroundColor: '#2563eb' },
  userChoiceText: { flex: 1, color: '#334155', fontSize: 14 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
  cancelButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#e2e8f0' },
  cancelButtonText: { color: '#334155', fontSize: 14, fontWeight: '600' },
});
