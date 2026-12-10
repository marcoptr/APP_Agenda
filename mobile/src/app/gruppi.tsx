import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import {
  clamp,
  createSquareImageCrop,
  readImageDimensions,
  type CropOffset,
  type ImageDimensions,
} from '../utils/imageCrop';
import { getGroupIconUri } from '../utils/groupIcons';

interface Gruppo {
  id: number;
  titolo: string;
  descrizione: string | null;
  icona: string | null;
  link_esterno: string | null;
  id_ruolo: number | null;
  ruolo_nome: string | null;
  ruolo_descrizione: string | null;
}

interface Ruolo {
  id: number;
  nome: string;
  descrizione: string;
}

interface Membro {
  id: number;
  username: string;
  email: string;
  nome: string;
  cognome: string;
  id_ruolo: number;
  ruolo_descrizione: string;
  stato: 'attivo' | 'disattivo' | 'in_attesa' | 'rifiutato';
}

interface UtenteDisponibile {
  id: number;
  username: string;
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

interface DatiGruppo {
  titolo: string;
  descrizione: string;
  link_esterno: string;
}

interface NativeImageFile {
  uri: string;
  name: string;
  type: string;
}

interface PointerStart extends CropOffset {
  pointerId: number;
  pageX: number;
  pageY: number;
}

interface DatiNuovoUtente {
  username: string;
  email: string;
  password: string;
  nome: string;
  cognome: string;
}

const gruppoVuoto: DatiGruppo = {
  titolo: '',
  descrizione: '',
  link_esterno: '',
};

const CROP_SIZE = 260;
const MAX_ICON_SIZE = 2 * 1024 * 1024;
const ICON_OUTPUT_SIZE = 256;

const utenteVuoto: DatiNuovoUtente = {
  username: '',
  email: '',
  password: '',
  nome: '',
  cognome: '',
};

function descrizioneRuoloGruppo(ruolo: Pick<Ruolo, 'nome' | 'descrizione'> | null): string | null {
  if (!ruolo) return null;
  return ruolo.nome === 'admin' ? 'Gestore gruppi' : ruolo.descrizione;
}

function urlEsternoValido(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export default function GruppiScreen() {
  const { token, utente, gruppoAttivoId, impostaGruppoAttivo } = useAuth();
  const router = useRouter();
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const isAdminSistema = utente?.id_ruolo === 1;
  const isGestoreGruppi = utente?.ruolo_nome === 'gestore_gruppi';
  const puoCreareGruppi = isAdminSistema || isGestoreGruppi;
  const [gruppi, setGruppi] = useState<Gruppo[]>([]);
  const [ruoli, setRuoli] = useState<Ruolo[]>([]);
  const [membri, setMembri] = useState<Membro[]>([]);
  const [utentiDisponibili, setUtentiDisponibili] = useState<UtenteDisponibile[]>([]);
  const [gruppo, setGruppo] = useState<DatiGruppo>(gruppoVuoto);
  const [iconaAttuale, setIconaAttuale] = useState<string | null>(null);
  const [iconaSelezionata, setIconaSelezionata] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [dimensioniIconaWeb, setDimensioniIconaWeb] = useState<ImageDimensions | null>(null);
  const [offsetRitaglio, setOffsetRitaglio] = useState<CropOffset>({ x: 0, y: 0 });
  const [rimuoviIcona, setRimuoviIcona] = useState(false);
  const [nuovoUtente, setNuovoUtente] = useState<DatiNuovoUtente>(utenteVuoto);
  const [gruppoSelezionatoId, setGruppoSelezionatoId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [erroreGruppo, setErroreGruppo] = useState('');
  const [messaggioGruppo, setMessaggioGruppo] = useState('');
  const [erroreUtenti, setErroreUtenti] = useState('');
  const [messaggioUtenti, setMessaggioUtenti] = useState('');
  const [creazioneVisibile, setCreazioneVisibile] = useState(false);
  const [creazioneUtenteVisibile, setCreazioneUtenteVisibile] = useState(false);
  const offsetRitaglioRef = useRef<CropOffset>({ x: 0, y: 0 });
  const pointerStartRef = useRef<PointerStart | null>(null);

  const mostraErroreGruppo = (testo: string) => {
    setErroreGruppo(testo);
    setMessaggioGruppo('');
    requestAnimationFrame(() => scrollViewRef.current?.scrollTo({ y: 0, animated: true }));
  };
  const mostraErroreUtenti = (testo: string) => {
    setErroreUtenti(testo);
    setMessaggioUtenti('');
    requestAnimationFrame(() => scrollViewRef.current?.scrollToEnd({ animated: true }));
  };
  const mostraMessaggioGruppo = (testo: string) => {
    setErroreGruppo('');
    setMessaggioGruppo(testo);
    requestAnimationFrame(() => scrollViewRef.current?.scrollTo({ y: 0, animated: true }));
  };
  const mostraMessaggioUtenti = (testo: string) => {
    setErroreUtenti('');
    setMessaggioUtenti(testo);
    requestAnimationFrame(() => scrollViewRef.current?.scrollToEnd({ animated: true }));
  };

  const aggiornaRitaglio = (offset: CropOffset) => {
    offsetRitaglioRef.current = offset;
    setOffsetRitaglio(offset);
  };
  const cropScale = dimensioniIconaWeb
    ? Math.max(CROP_SIZE / dimensioniIconaWeb.width, CROP_SIZE / dimensioniIconaWeb.height)
    : 1;
  const cropImageWidth = (dimensioniIconaWeb?.width ?? CROP_SIZE) * cropScale;
  const cropImageHeight = (dimensioniIconaWeb?.height ?? CROP_SIZE) * cropScale;
  const maxDragX = Math.max(0, (cropImageWidth - CROP_SIZE) / 2);
  const maxDragY = Math.max(0, (cropImageHeight - CROP_SIZE) / 2);

  const gruppoSelezionato = useMemo(
    () => gruppi.find((item) => item.id === gruppoSelezionatoId) ?? null,
    [gruppi, gruppoSelezionatoId],
  );
  const puoGestireGruppo = isAdminSistema
    || gruppoSelezionato?.id_ruolo === 1
    || gruppoSelezionato?.ruolo_nome === 'gestore_gruppi';
  const puoGestireUtenti = isAdminSistema;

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

  const caricaGruppi = useCallback(async () => {
    const data = await richiesta(`${API_BASE_URL}/api/gruppi.php`) as Gruppo[];
    setGruppi(data.map((item) => ({
      ...item,
      id: Number(item.id),
      id_ruolo: item.id_ruolo === null ? null : Number(item.id_ruolo),
    })));
    setGruppoSelezionatoId((corrente) => {
      if (corrente && data.some((item) => Number(item.id) === corrente)) return corrente;
      const attivo = data.find((item) => Number(item.id) === gruppoAttivoId);
      const primoGestibile = data.find((item) =>
        isAdminSistema || Number(item.id_ruolo) === 1 || item.ruolo_nome === 'gestore_gruppi');
      const primoMembro = data.find((item) => item.id_ruolo !== null);
      return Number(attivo?.id ?? primoGestibile?.id ?? primoMembro?.id ?? data[0]?.id) || null;
    });
  }, [gruppoAttivoId, isAdminSistema, richiesta]);

  const caricaMembri = useCallback(async (idGruppo: number) => {
    const [elencoMembri, elencoUtenti] = await Promise.all([
      richiesta(`${API_BASE_URL}/api/gruppi.php?azione=membri&id_gruppo=${idGruppo}`),
      richiesta(`${API_BASE_URL}/api/gruppi.php?azione=utenti_disponibili&id_gruppo=${idGruppo}`),
    ]);
    setMembri(elencoMembri as Membro[]);
    setUtentiDisponibili(elencoUtenti as UtenteDisponibile[]);
  }, [richiesta]);

  useEffect(() => {
    let attivo = true;
    Promise.all([
      richiesta(`${API_BASE_URL}/api/gruppi.php`),
      isAdminSistema
        ? richiesta(`${API_BASE_URL}/api/gruppi.php?azione=ruoli`)
        : Promise.resolve([]),
    ])
      .then(([elencoGruppi, elencoRuoli]) => {
        if (!attivo) return;
        const gruppiCaricati = (elencoGruppi as Gruppo[]).map((item) => ({
          ...item,
          id: Number(item.id),
          id_ruolo: item.id_ruolo === null ? null : Number(item.id_ruolo),
        }));
        setGruppi(gruppiCaricati);
        setRuoli((elencoRuoli as Ruolo[]).map((item) => ({ ...item, id: Number(item.id) })));
        const selezionato = gruppiCaricati.find((item) => item.id === gruppoAttivoId)
          ?? gruppiCaricati.find((item) =>
            isAdminSistema || item.id_ruolo === 1 || item.ruolo_nome === 'gestore_gruppi')
          ?? gruppiCaricati.find((item) => item.id_ruolo !== null)
          ?? null;
        setGruppoSelezionatoId(selezionato?.id ?? null);
        if (selezionato) {
          setGruppo({
            titolo: selezionato.titolo,
            descrizione: selezionato.descrizione ?? '',
            link_esterno: selezionato.link_esterno ?? '',
          });
          setIconaAttuale(selezionato.icona);
          if (selezionato.id_ruolo !== null) impostaGruppoAttivo(selezionato.id);
          if (isAdminSistema) {
            caricaMembri(selezionato.id).catch((error: unknown) => {
              if (attivo) mostraErroreUtenti(error instanceof Error ? error.message : 'Impossibile caricare gli utenti del gruppo');
            });
          }
        }
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (attivo) {
          mostraErroreGruppo(error instanceof Error ? error.message : 'Impossibile caricare i gruppi');
          setLoading(false);
        }
      });
    return () => {
      attivo = false;
    };
  }, [caricaMembri, gruppoAttivoId, impostaGruppoAttivo, isAdminSistema, richiesta]);

  const aggiornaGruppo = (campo: keyof DatiGruppo, valore: string) => {
    setGruppo((corrente) => ({ ...corrente, [campo]: valore }));
  };

  const scegliIcona = async () => {
    setErroreGruppo('');
    setMessaggioGruppo('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: Platform.OS !== 'web',
        aspect: [1, 1],
        quality: 0.9,
      });
      if (result.canceled) return;

      const image = result.assets[0];
      if (image.mimeType && !['image/jpeg', 'image/png'].includes(image.mimeType)) {
        mostraErroreGruppo('Seleziona un’immagine PNG o JPG.');
        return;
      }
      if (image.fileSize && image.fileSize > MAX_ICON_SIZE) {
        mostraErroreGruppo('L’icona non deve superare 2 MB.');
        return;
      }

      if (Platform.OS === 'web') {
        const dimensions = await readImageDimensions(image.uri);
        if (dimensions.width < 1 || dimensions.height < 1) {
          mostraErroreGruppo('L’immagine selezionata non ha dimensioni valide.');
          return;
        }
        setDimensioniIconaWeb(dimensions);
      } else {
        setDimensioniIconaWeb(null);
      }

      setIconaSelezionata(image);
      aggiornaRitaglio({ x: 0, y: 0 });
      setRimuoviIcona(false);
    } catch (error) {
      mostraErroreGruppo(error instanceof Error ? error.message : 'Impossibile selezionare l’icona');
    }
  };

  const salvaDatiGruppo = async (idGruppo?: number) => {
    if (!token || (idGruppo && !gruppoSelezionato)) return;
    setSaving(true);
    setErroreGruppo('');
    setMessaggioGruppo('');
    try {
      const formData = new FormData();
      formData.append('azione', 'salva_gruppo');
      if (idGruppo) formData.append('id', String(idGruppo));
      formData.append('titolo', gruppo.titolo);
      formData.append('descrizione', gruppo.descrizione);
      formData.append('link_esterno', gruppo.link_esterno);
      formData.append('rimuovi_icona', rimuoviIcona ? '1' : '0');

      if (iconaSelezionata) {
        if (Platform.OS === 'web') {
          const { blob, extension } = await createSquareImageCrop(
            iconaSelezionata.uri,
            offsetRitaglio,
            iconaSelezionata.mimeType || 'image/jpeg',
            ICON_OUTPUT_SIZE,
          );
          formData.append('icona', blob, `icona-gruppo.${extension}`);
        } else {
          const mimeType = iconaSelezionata.mimeType || 'image/jpeg';
          const extension = mimeType === 'image/png' ? 'png' : 'jpg';
          const nativeFile: NativeImageFile = {
            uri: iconaSelezionata.uri,
            name: iconaSelezionata.fileName || `icona-gruppo.${extension}`,
            type: mimeType,
          };
          (formData as FormData & {
            append(name: string, value: NativeImageFile): void;
          }).append('icona', nativeFile);
        }
      }

      const response = await fetch(`${API_BASE_URL}/api/gruppi.php`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Impossibile salvare il gruppo');

      const idSalvato = Number(data.id);
      setIconaAttuale(data.icona ?? null);
      setIconaSelezionata(null);
      setDimensioniIconaWeb(null);
      aggiornaRitaglio({ x: 0, y: 0 });
      setRimuoviIcona(false);
      if (!idGruppo) {
        setCreazioneVisibile(false);
        setGruppoSelezionatoId(idSalvato);
        impostaGruppoAttivo(idSalvato);
        mostraMessaggioGruppo(isAdminSistema
          ? 'Gruppo creato.'
          : 'Gruppo creato. Sei stato aggiunto come amministratore.');
      } else {
        mostraMessaggioGruppo('Gruppo aggiornato.');
      }
      await caricaGruppi();
    } catch (error) {
      mostraErroreGruppo(error instanceof Error ? error.message : 'Impossibile salvare il gruppo');
    } finally {
      setSaving(false);
    }
  };

  const salvaGruppo = () => gruppoSelezionato && salvaDatiGruppo(gruppoSelezionato.id);
  const creaGruppo = () => salvaDatiGruppo();

  const aggiornaMembro = async (idUtente: number, idRuolo: number) => {
    if (!isAdminSistema || !gruppoSelezionato) return;
    setErroreUtenti('');
    setMessaggioUtenti('');
    try {
      await richiesta(`${API_BASE_URL}/api/gruppi.php`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          azione: 'membro',
          id_gruppo: gruppoSelezionato.id,
          id_utente: idUtente,
          id_ruolo: idRuolo,
        }),
      });
      await caricaMembri(gruppoSelezionato.id);
    } catch (error) {
      mostraErroreUtenti(error instanceof Error ? error.message : 'Impossibile aggiornare il ruolo');
    }
  };

  const aggiungiUtente = async (idUtente?: number) => {
    if (!isAdminSistema || !gruppoSelezionato) return;
    setSaving(true);
    setErroreUtenti('');
    setMessaggioUtenti('');
    try {
      let idUtenteEsistente = idUtente;
      if (idUtenteEsistente === undefined) {
        const email = nuovoUtente.email.trim();
        const verifica = await richiesta(
          `${API_BASE_URL}/api/gruppi.php?azione=verifica_email&id_gruppo=${gruppoSelezionato.id}&email=${encodeURIComponent(email)}`,
        ) as VerificaEmail;

        if (verifica.trovato) {
          const nominativo = `${verifica.nome ?? ''} ${verifica.cognome ?? ''}`.trim();
          if (verifica.amministratore_sistema) {
            mostraErroreUtenti('Gli amministratori di sistema non possono essere aggiunti ai gruppi.');
            return;
          }
          if (verifica.gia_membro) {
            mostraErroreUtenti(`${nominativo} fa già parte di questo gruppo.`);
            return;
          }
          if (!verifica.attivo) {
            mostraErroreUtenti(
              verifica.stato === 'rifiutato'
                ? `L’invito di ${nominativo} è scaduto. Chiedi all’amministratore di sistema di inviarlo nuovamente.`
                : verifica.stato === 'in_attesa'
                  ? `L’account di ${nominativo} è in attesa di conferma. Attendi la conferma prima di aggiungerlo.`
                  : `L’account di ${nominativo} è disattivato e non può essere aggiunto.`,
            );
            return;
          }
          if (!verifica.id || !await confermaAccountEsistente(verifica.nome ?? '', verifica.cognome ?? '')) {
            return;
          }
          idUtenteEsistente = verifica.id;
        }
      }

      await richiesta(`${API_BASE_URL}/api/gruppi.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(idUtenteEsistente
          ? { azione: 'membro', id_gruppo: gruppoSelezionato.id, id_utente: idUtenteEsistente, id_ruolo: 2 }
          : {
            azione: 'membro',
            id_gruppo: gruppoSelezionato.id,
            id_ruolo: 2,
            ...nuovoUtente,
            email: nuovoUtente.email.trim(),
          }),
      });
      setNuovoUtente(utenteVuoto);
      setCreazioneUtenteVisibile(false);
      mostraMessaggioUtenti(idUtenteEsistente
        ? 'Utente aggiunto al gruppo.'
        : 'Account creato e aggiunto al gruppo.');
      await Promise.all([caricaMembri(gruppoSelezionato.id), caricaGruppi()]);
    } catch (error) {
      mostraErroreUtenti(error instanceof Error ? error.message : 'Impossibile aggiungere l’utente');
    } finally {
      setSaving(false);
    }
  };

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

  const rimuoviUtente = async (idUtente: number, nominativo: string) => {
    if (!isAdminSistema || !gruppoSelezionato) return;
    const confermato = Platform.OS === 'web'
      ? window.confirm(`Rimuovere ${nominativo} dal gruppo?`)
      : true;
    if (!confermato) return;
    try {
      await richiesta(
        `${API_BASE_URL}/api/gruppi.php?id_gruppo=${gruppoSelezionato.id}&id_utente=${idUtente}`,
        { method: 'DELETE' },
      );
      await Promise.all([caricaMembri(gruppoSelezionato.id), caricaGruppi()]);
    } catch (error) {
      const messaggioErrore = error instanceof Error ? error.message : 'Impossibile rimuovere l’utente';
      if (Platform.OS === 'web') mostraErroreUtenti(messaggioErrore);
      else Alert.alert('Impossibile rimuovere l’utente', messaggioErrore);
    }
  };

  const selezionaGruppo = (item: Gruppo) => {
    setGruppoSelezionatoId(item.id);
    setMessaggioGruppo('');
    setErroreGruppo('');
    setMessaggioUtenti('');
    setErroreUtenti('');
    setMembri([]);
    setUtentiDisponibili([]);
    setGruppo({
      titolo: item.titolo,
      descrizione: item.descrizione ?? '',
      link_esterno: item.link_esterno ?? '',
    });
    setIconaAttuale(item.icona);
    setIconaSelezionata(null);
    setDimensioniIconaWeb(null);
    aggiornaRitaglio({ x: 0, y: 0 });
    setRimuoviIcona(false);
    if (item.id_ruolo !== null) impostaGruppoAttivo(item.id);
    if (isAdminSistema) {
      caricaMembri(item.id).catch((error: unknown) => {
        mostraErroreUtenti(error instanceof Error ? error.message : 'Impossibile caricare gli utenti del gruppo');
      });
    }
  };

  const campoGruppo = (
    label: string,
    campo: keyof DatiGruppo,
    placeholder: string,
    multiline = false,
    keyboardType?: 'default' | 'numeric' | 'url',
  ) => (
    <View>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.label}>{label}</Text>
        {campo === 'link_esterno' && urlEsternoValido(gruppo.link_esterno) && (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Apri risorsa esterna"
            onPress={() => void Linking.openURL(gruppo.link_esterno.trim())}
            style={styles.externalLinkButton}
          >
            <Text style={styles.externalLinkIcon}>↗</Text>
          </Pressable>
        )}
      </View>
      <TextInput
        style={[styles.input, multiline && styles.multiline]}
        value={gruppo[campo]}
        onChangeText={(value) => aggiornaGruppo(campo, value)}
        placeholder={placeholder}
        multiline={multiline}
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={campo === 'link_esterno' ? 'none' : 'sentences'}
      />
    </View>
  );

  const renderIconaGruppo = () => {
    const previewUri = iconaSelezionata?.uri
      ?? (rimuoviIcona ? null : getGroupIconUri(iconaAttuale));
    const legacyIcon = !iconaSelezionata && !rimuoviIcona && !getGroupIconUri(iconaAttuale)
      ? iconaAttuale
      : null;

    return (
      <View>
        <Text style={styles.label}>Icona quadrata (PNG o JPG, max 2 MB)</Text>
        {Platform.OS === 'web' && iconaSelezionata && dimensioniIconaWeb ? (
          <>
            <View
              onPointerDown={(event) => {
                pointerStartRef.current = {
                  pointerId: event.nativeEvent.pointerId,
                  pageX: event.nativeEvent.pageX,
                  pageY: event.nativeEvent.pageY,
                  ...offsetRitaglioRef.current,
                };
              }}
              onPointerMove={(event) => {
                const start = pointerStartRef.current;
                if (!start || event.nativeEvent.pointerId !== start.pointerId) return;
                aggiornaRitaglio({
                  x: clamp(start.x + event.nativeEvent.pageX - start.pageX, -maxDragX, maxDragX),
                  y: clamp(start.y + event.nativeEvent.pageY - start.pageY, -maxDragY, maxDragY),
                });
              }}
              onPointerUp={() => {
                pointerStartRef.current = null;
              }}
              onPointerCancel={() => {
                pointerStartRef.current = null;
              }}
              style={styles.cropViewport}
            >
              <Image
                source={{ uri: iconaSelezionata.uri }}
                style={[
                  styles.cropImage,
                  {
                    width: cropImageWidth,
                    height: cropImageHeight,
                    left: (CROP_SIZE - cropImageWidth) / 2,
                    top: (CROP_SIZE - cropImageHeight) / 2,
                    transform: [{ translateX: offsetRitaglio.x }, { translateY: offsetRitaglio.y }],
                  },
                ]}
                resizeMode="stretch"
                pointerEvents="none"
              />
              <View pointerEvents="none" style={styles.cropFrame} />
            </View>
            <Text style={styles.cropHint}>Trascina l’immagine per scegliere il ritaglio.</Text>
          </>
        ) : previewUri ? (
          <Image source={{ uri: previewUri }} style={styles.iconPreview} resizeMode="cover" />
        ) : (
          <View style={styles.iconPlaceholder}>
            <Text style={styles.iconPlaceholderText}>{legacyIcon || 'Nessuna icona selezionata'}</Text>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => void scegliIcona()}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Scegli immagine</Text>
        </Pressable>

        {(iconaSelezionata || iconaAttuale) && (
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => {
              setIconaSelezionata(null);
              setDimensioniIconaWeb(null);
              aggiornaRitaglio({ x: 0, y: 0 });
              setRimuoviIcona(true);
              setErroreGruppo('');
              setMessaggioGruppo('');
            }}
            style={styles.removeIconButton}
          >
            <Text style={styles.removeIconText}>Rimuovi icona</Text>
          </Pressable>
        )}
      </View>
    );
  };

  if (loading) {
    return <ActivityIndicator size="large" color="#2563eb" style={styles.loader} />;
  }

  return (
    <ScrollView
      ref={scrollViewRef}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable accessibilityRole="button" onPress={() => router.replace('/configurazione')} style={styles.backButton}>
        <Text style={styles.backText}>‹ Configurazione</Text>
      </Pressable>

      <View style={styles.card}>
        <View style={styles.headingRow}>
          <View style={styles.iconBox}>
            {getGroupIconUri(gruppoSelezionato?.icona ?? null) ? (
              <Image
                source={{ uri: getGroupIconUri(gruppoSelezionato?.icona ?? null)! }}
                style={styles.headingIconImage}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.iconText}>{gruppoSelezionato?.icona || '👥'}</Text>
            )}
          </View>
          <View style={styles.heading}>
            <Text style={styles.title}>Gruppi</Text>
            <Text style={styles.subtitle}>Ogni gruppo ha la propria Agenda e i propri utenti.</Text>
          </View>
        </View>
        {puoCreareGruppi && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setErroreGruppo('');
              setMessaggioGruppo('');
              setGruppo(gruppoVuoto);
              setIconaAttuale(null);
              setIconaSelezionata(null);
              setDimensioniIconaWeb(null);
              aggiornaRitaglio({ x: 0, y: 0 });
              setRimuoviIcona(false);
              setCreazioneVisibile(true);
            }}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>Nuovo gruppo</Text>
          </Pressable>
        )}
        {erroreGruppo ? <Text style={styles.error}>{erroreGruppo}</Text> : null}
        {messaggioGruppo ? <Text style={styles.success}>{messaggioGruppo}</Text> : null}

        {gruppi.length === 0 ? (
          <Text style={styles.empty}>
            {puoCreareGruppi
              ? 'Crea il primo gruppo per iniziare.'
              : 'Non sei ancora stato assegnato a un gruppo.'}
          </Text>
        ) : (
          <View style={styles.groupList}>
            {gruppi.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: item.id === gruppoSelezionatoId }}
                onPress={() => selezionaGruppo(item)}
                style={[styles.groupRow, item.id === gruppoSelezionatoId && styles.groupRowSelected]}
              >
                <View style={styles.smallIcon}>
                  {getGroupIconUri(item.icona) ? (
                    <Image
                      source={{ uri: getGroupIconUri(item.icona)! }}
                      style={styles.smallIconImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.smallIconText}>{item.icona || '👥'}</Text>
                  )}
                </View>
                <View style={styles.groupInfo}>
                  <Text style={styles.groupTitle}>{item.titolo}</Text>
                  <Text style={styles.groupMeta}>
                    ID {item.id} · {descrizioneRuoloGruppo(
                      item.ruolo_nome && item.ruolo_descrizione
                        ? { nome: item.ruolo_nome, descrizione: item.ruolo_descrizione }
                        : null,
                    ) ?? (isAdminSistema ? 'Amministratore di sistema' : 'Accesso non assegnato')}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <Modal
        visible={creazioneVisibile && puoCreareGruppi}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!saving) setCreazioneVisibile(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Nuovo gruppo</Text>
            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
              <View style={styles.form}>
                {campoGruppo('Titolo *', 'titolo', 'Nome del gruppo')}
                {campoGruppo('Descrizione', 'descrizione', 'Descrizione del gruppo', true)}
                {renderIconaGruppo()}
                {campoGruppo('Link esterno', 'link_esterno', 'https://...', false, 'url')}
                {erroreGruppo ? <Text style={styles.error}>{erroreGruppo}</Text> : null}
              </View>
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => setCreazioneVisibile(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Annulla</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={creaGruppo}
                style={[styles.primaryButton, styles.modalPrimaryButton, saving && styles.disabledButton]}
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Crea gruppo</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={creazioneUtenteVisibile && isAdminSistema && Boolean(gruppoSelezionato)}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!saving) setCreazioneUtenteVisibile(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Crea utente per il gruppo</Text>
            <Text style={styles.helper}>
              Se l’e-mail appartiene già a un account attivo, potrai confermare di aggiungerlo al gruppo.
            </Text>
            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
              <View style={styles.form}>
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
                      style={styles.input}
                      value={nuovoUtente[field]}
                      onChangeText={(value) => setNuovoUtente((corrente) => ({ ...corrente, [field]: value }))}
                      secureTextEntry={field === 'password'}
                      keyboardType={field === 'email' ? 'email-address' : 'default'}
                      autoCapitalize={field === 'email' || field === 'username' ? 'none' : 'words'}
                    />
                  </View>
                ))}
                {erroreUtenti ? <Text style={styles.error}>{erroreUtenti}</Text> : null}
              </View>
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => setCreazioneUtenteVisibile(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Annulla</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void aggiungiUtente()}
                style={[styles.primaryButton, styles.modalPrimaryButton, saving && styles.disabledButton]}
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Verifica e aggiungi</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {gruppoSelezionato && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{gruppoSelezionato.titolo}</Text>
          {puoGestireGruppo ? (
            <View style={styles.form}>
              {campoGruppo('Titolo *', 'titolo', 'Nome del gruppo')}
              {campoGruppo('Descrizione', 'descrizione', 'Descrizione del gruppo', true)}
              {renderIconaGruppo()}
              {campoGruppo('Link esterno', 'link_esterno', 'https://...', false, 'url')}
              <Pressable accessibilityRole="button" disabled={saving} onPress={salvaGruppo} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>{saving ? 'Salvataggio…' : 'Salva gruppo'}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {gruppoSelezionato.descrizione ? <Text style={styles.description}>{gruppoSelezionato.descrizione}</Text> : null}
              {gruppoSelezionato.link_esterno ? (
                <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(gruppoSelezionato.link_esterno!)}>
                  <Text style={styles.linkText}>Apri risorsa esterna ↗</Text>
                </Pressable>
              ) : null}
            </>
          )}

          {puoGestireUtenti ? (
            <>
              <View style={styles.sectionDivider} />
              <View style={styles.memberSection}>
                <Text style={styles.sectionTitle}>Utenti del gruppo</Text>
                {membri.map((membro) => (
                  <View key={membro.id} style={styles.memberCard}>
                    <View style={styles.memberHeader}>
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberName}>{membro.nome} {membro.cognome}</Text>
                        <Text style={styles.memberMeta}>{membro.username} · {membro.email}</Text>
                        <Text style={styles.memberStatus}>Stato: {membro.stato.replace('_', ' ')}</Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void rimuoviUtente(membro.id, `${membro.nome} ${membro.cognome}`)}
                        style={styles.removeButton}
                      >
                        <Text style={styles.removeText}>Rimuovi</Text>
                      </Pressable>
                    </View>
                    <View style={styles.roleRow}>
                      {ruoli.map((ruolo) => (
                        <Pressable
                          key={ruolo.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: membro.id_ruolo === ruolo.id }}
                          onPress={() => void aggiornaMembro(membro.id, ruolo.id)}
                          style={[styles.roleButton, membro.id_ruolo === ruolo.id && styles.roleButtonSelected]}
                        >
                          <Text style={[styles.roleText, membro.id_ruolo === ruolo.id && styles.roleTextSelected]}>
                            {descrizioneRuoloGruppo(ruolo)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))}

                {utentiDisponibili.length > 0 && (
                  <View style={styles.addUsers}>
                    <Text style={styles.label}>Aggiungi un account esistente</Text>
                    {utentiDisponibili.map((persona) => (
                      <Pressable
                        key={persona.id}
                        accessibilityRole="button"
                        disabled={saving}
                        onPress={() => void aggiungiUtente(persona.id)}
                        style={styles.availableUser}
                      >
                        <Text style={styles.availableUserText}>
                          {persona.nome} {persona.cognome} ({persona.username})
                        </Text>
                        <Text style={styles.addMark}>+</Text>
                      </Pressable>
                    ))}
                  </View>
                )}

                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => {
                    setNuovoUtente(utenteVuoto);
                    setErroreUtenti('');
                    setMessaggioUtenti('');
                    setCreazioneUtenteVisibile(true);
                  }}
                  style={styles.secondaryButton}
                >
                  <Text style={styles.secondaryButtonText}>Crea nuovo utente</Text>
                </Pressable>
              </View>
              {(erroreUtenti || messaggioUtenti) && (
                <View style={styles.userFeedback}>
                  {erroreUtenti ? <Text style={styles.error}>{erroreUtenti}</Text> : null}
                  {messaggioUtenti ? <Text style={styles.success}>{messaggioUtenti}</Text> : null}
                </View>
              )}
            </>
          ) : null}

          {gruppoSelezionato.id_ruolo !== null && (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/agenda')}
              style={[styles.primaryButton, styles.agendaButton]}
            >
              <Text style={styles.primaryButtonText}>Apri Agenda del gruppo</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', gap: 16, padding: 16, backgroundColor: '#f1f5f9' },
  loader: { flex: 1, marginVertical: 32 },
  backButton: { width: '100%', maxWidth: 760, paddingVertical: 8 },
  backText: { color: '#2563eb', fontSize: 15, fontWeight: '600' },
  card: { width: '100%', maxWidth: 760, padding: 20, borderRadius: 12, backgroundColor: '#fff', elevation: 3 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  iconBox: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#eff6ff' },
  iconText: { fontSize: 28 },
  headingIconImage: { width: 52, height: 52, borderRadius: 12 },
  heading: { flex: 1 },
  title: { color: '#0f172a', fontSize: 22, fontWeight: '700' },
  subtitle: { marginTop: 4, color: '#64748b', fontSize: 14 },
  primaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#2563eb' },
  primaryButtonText: { color: '#fff', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  secondaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#e2e8f0' },
  secondaryButtonText: { color: '#334155', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  error: { marginTop: 12, padding: 10, borderRadius: 6, backgroundColor: '#fee2e2', color: '#b91c1c' },
  success: { marginTop: 12, padding: 10, borderRadius: 6, backgroundColor: '#dcfce7', color: '#166534' },
  groupList: { gap: 8, marginTop: 16 },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8 },
  groupRowSelected: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  smallIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 8, backgroundColor: '#f1f5f9' },
  smallIconText: { fontSize: 22 },
  smallIconImage: { width: 40, height: 40 },
  groupInfo: { flex: 1 },
  groupTitle: { color: '#0f172a', fontSize: 15, fontWeight: '700' },
  groupMeta: { marginTop: 2, color: '#64748b', fontSize: 12 },
  empty: { marginTop: 16, color: '#64748b', fontSize: 14 },
  sectionTitle: { marginTop: 12, marginBottom: 8, color: '#0f172a', fontSize: 18, fontWeight: '700' },
  sectionDivider: { height: 1, marginTop: 18, backgroundColor: '#cbd5e1' },
  description: { marginTop: 8, color: '#475569', fontSize: 14, lineHeight: 20 },
  linkText: { marginTop: 12, color: '#2563eb', fontSize: 14, fontWeight: '700' },
  form: { gap: 4, marginTop: 12 },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: 'rgba(15, 23, 42, 0.5)' },
  modalCard: { width: '100%', maxWidth: 520, maxHeight: '90%', padding: 20, borderRadius: 12, backgroundColor: '#fff' },
  modalTitle: { marginBottom: 8, color: '#0f172a', fontSize: 20, fontWeight: '700' },
  modalScroll: { flexShrink: 1 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  modalPrimaryButton: { marginTop: 0 },
  cancelButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#e2e8f0' },
  cancelButtonText: { color: '#334155', fontSize: 14, fontWeight: '600' },
  disabledButton: { opacity: 0.55 },
  label: { marginTop: 8, marginBottom: 5, color: '#334155', fontSize: 14, fontWeight: '600' },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  externalLinkButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  externalLinkIcon: { color: '#2563eb', fontSize: 20, fontWeight: '700' },
  input: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, color: '#0f172a', fontSize: 15 },
  multiline: { minHeight: 80, paddingTop: 10, textAlignVertical: 'top' },
  iconPreview: { width: 120, height: 120, alignSelf: 'center', marginBottom: 8, borderRadius: 12, backgroundColor: '#e2e8f0' },
  iconPlaceholder: { width: 120, height: 120, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 8, padding: 8, borderRadius: 12, backgroundColor: '#e2e8f0' },
  iconPlaceholderText: { color: '#64748b', fontSize: 12, textAlign: 'center' },
  cropViewport: { width: CROP_SIZE, height: CROP_SIZE, alignSelf: 'center', marginBottom: 8, overflow: 'hidden', borderRadius: 10, backgroundColor: '#0f172a' },
  cropImage: { position: 'absolute' },
  cropFrame: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.9)', borderRadius: 10 },
  cropHint: { marginBottom: 8, color: '#64748b', fontSize: 13, textAlign: 'center' },
  removeIconButton: { minHeight: 42, justifyContent: 'center', alignItems: 'center' },
  removeIconText: { color: '#b91c1c', fontSize: 14, fontWeight: '600' },
  memberSection: { marginTop: 8 },
  userFeedback: { marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#e2e8f0' },
  memberCard: { marginTop: 8, padding: 12, borderRadius: 8, backgroundColor: '#f8fafc' },
  memberHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  memberInfo: { flex: 1, minWidth: 0 },
  memberName: { color: '#0f172a', fontSize: 14, fontWeight: '700' },
  memberMeta: { marginTop: 3, color: '#64748b', fontSize: 12 },
  memberStatus: { marginTop: 4, color: '#475569', fontSize: 12, textTransform: 'capitalize' },
  removeButton: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, backgroundColor: '#fee2e2' },
  removeText: { color: '#b91c1c', fontSize: 12, fontWeight: '700' },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  roleButton: { paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 16, backgroundColor: '#fff' },
  roleButtonSelected: { borderColor: '#2563eb', backgroundColor: '#dbeafe' },
  roleText: { color: '#475569', fontSize: 12 },
  roleTextSelected: { color: '#1d4ed8', fontWeight: '700' },
  addUsers: { marginTop: 14, padding: 12, borderRadius: 8, backgroundColor: '#f8fafc' },
  helper: { color: '#64748b', fontSize: 12, lineHeight: 17 },
  availableUser: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  availableUserText: { flex: 1, color: '#334155', fontSize: 13 },
  addMark: { color: '#2563eb', fontSize: 22, fontWeight: '700' },
  agendaButton: { marginTop: 20 },
});
