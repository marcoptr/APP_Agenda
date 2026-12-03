import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { API_BASE_URL } from '../config/api';
import RolesManager from '../components/RolesManager';
import { useAuth } from '../context/AuthContext';
import {
  clamp,
  createSquareImageCrop,
  readImageDimensions,
  type CropOffset,
  type ImageDimensions,
} from '../utils/imageCrop';

interface DatabaseSettings {
  host: string;
  port: string;
  username: string;
  schema: string;
  tls: boolean;
}

interface DatabaseSettingsResponse extends Omit<DatabaseSettings, 'port'> {
  port: number;
  password_configured: boolean;
}

interface AppSettingsResponse {
  testo_dashboard: string;
  immagine: string | null;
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

type Operation = 'test' | 'save';

const CROP_SIZE = 260;

const initialSettings: DatabaseSettings = {
  host: '',
  port: '3306',
  username: '',
  schema: '',
  tls: false,
};

export default function ConfiguraScreen() {
  const { token, logout, utente } = useAuth();
  const router = useRouter();
  const [sottoSezione, setSottoSezione] = useState<'home' | 'database' | 'app' | 'ruoli'>('home');
  const [settings, setSettings] = useState(initialSettings);
  const [password, setPassword] = useState('');
  const [passwordConfigured, setPasswordConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [salvato, setSalvato] = useState(false);
  const [errore, setErrore] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const [appLoading, setAppLoading] = useState(true);
  const [appText, setAppText] = useState('');
  const [appImage, setAppImage] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [webImageDimensions, setWebImageDimensions] = useState<ImageDimensions | null>(null);
  const [cropOffset, setCropOffset] = useState<CropOffset>({ x: 0, y: 0 });
  const [removeImage, setRemoveImage] = useState(false);
  const [savingApp, setSavingApp] = useState(false);
  const [appError, setAppError] = useState('');
  const [appMessage, setAppMessage] = useState('');
  const cropOffsetRef = useRef<CropOffset>({ x: 0, y: 0 });
  const pointerStartRef = useRef<PointerStart | null>(null);

  const aggiornaRitaglio = useCallback((offset: CropOffset) => {
    cropOffsetRef.current = offset;
    setCropOffset(offset);
  }, []);

  const cropScale = webImageDimensions
    ? Math.max(CROP_SIZE / webImageDimensions.width, CROP_SIZE / webImageDimensions.height)
    : 1;
  const cropImageWidth = (webImageDimensions?.width ?? CROP_SIZE) * cropScale;
  const cropImageHeight = (webImageDimensions?.height ?? CROP_SIZE) * cropScale;
  const maxDragX = Math.max(0, (cropImageWidth - CROP_SIZE) / 2);
  const maxDragY = Math.max(0, (cropImageHeight - CROP_SIZE) / 2);

  useEffect(() => {
    if (!token || utente?.id_ruolo !== 1) return;

    let mounted = true;

    fetch(`${API_BASE_URL}/api/configurazione.php`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile caricare la configurazione');
        return data as DatabaseSettingsResponse;
      })
      .then((data) => {
        if (!mounted) return;
        setSettings({
          host: data.host,
          port: String(data.port),
          username: data.username,
          schema: data.schema,
          tls: data.tls,
        });
        setPasswordConfigured(data.password_configured);
      })
      .catch((error: unknown) => {
        if (mounted) {
          setErrore(error instanceof Error ? error.message : 'Impossibile caricare la configurazione');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, utente?.id_ruolo]);

  useEffect(() => {
    if (!token || utente?.id_ruolo !== 1) return;

    let mounted = true;

    fetch(`${API_BASE_URL}/api/app.php`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossibile caricare le impostazioni APP');
        return data as AppSettingsResponse;
      })
      .then((data) => {
        if (!mounted) return;
        setAppText(data.testo_dashboard);
        setAppImage(data.immagine);
      })
      .catch((error: unknown) => {
        if (mounted) {
          setAppError(
            error instanceof Error ? error.message : 'Impossibile caricare le impostazioni APP',
          );
        }
      })
      .finally(() => {
        if (mounted) setAppLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token, utente?.id_ruolo]);

  const aggiornaCampo = <K extends keyof DatabaseSettings>(
    campo: K,
    valore: DatabaseSettings[K],
  ) => {
    setSettings((corrente) => ({ ...corrente, [campo]: valore }));
    setSalvato(false);
    setErrore('');
    setMessaggio('');
  };

  const inviaConfigurazione = async (azione: Operation) => {
    setOperation(azione);
    setErrore('');
    setMessaggio('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/configurazione.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: azione,
          ...settings,
          port: Number(settings.port),
          password,
        }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Operazione non riuscita');

      if (azione === 'test') {
        setMessaggio('Connessione e schema verificati correttamente.');
      } else {
        setPassword('');
        setPasswordConfigured(true);
        setSalvato(true);
        setMessaggio('Configurazione salvata. Accesso nuovamente richiesto…');
        setTimeout(() => {
          logout();
          router.replace('/login');
        }, 1200);
      }
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Errore durante la configurazione');
    } finally {
      setOperation(null);
    }
  };

  const scegliImmagine = async () => {
    setAppError('');
    setAppMessage('');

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
        setAppError('Seleziona un’immagine PNG o JPG.');
        return;
      }
      if (image.fileSize && image.fileSize > 5 * 1024 * 1024) {
        setAppError('L’immagine non deve superare 5 MB.');
        return;
      }

      if (Platform.OS === 'web') {
        const dimensions = await readImageDimensions(image.uri);
        if (dimensions.width < 1 || dimensions.height < 1) {
          setAppError('L’immagine selezionata non ha dimensioni valide.');
          return;
        }
        setWebImageDimensions(dimensions);
      } else {
        setWebImageDimensions(null);
      }

      setSelectedImage(image);
      aggiornaRitaglio({ x: 0, y: 0 });
      setRemoveImage(false);
    } catch (error) {
      setAppError(error instanceof Error ? error.message : 'Impossibile selezionare l’immagine');
    }
  };

  const salvaConfigurazioneApp = async () => {
    setSavingApp(true);
    setAppError('');
    setAppMessage('');

    try {
      const formData = new FormData();
      formData.append('testo_dashboard', appText);
      formData.append('rimuovi_immagine', removeImage ? '1' : '0');

      if (selectedImage) {
        if (Platform.OS === 'web') {
          const { blob, extension } = await createSquareImageCrop(
            selectedImage.uri,
            cropOffset,
            selectedImage.mimeType || 'image/jpeg',
          );
          formData.append('immagine', blob, `dashboard.${extension}`);
        } else {
          const mimeType = selectedImage.mimeType || 'image/jpeg';
          const extension = mimeType === 'image/png' ? 'png' : 'jpg';
          const fileName = selectedImage.fileName || `dashboard.${extension}`;
          const nativeFile: NativeImageFile = {
            uri: selectedImage.uri,
            name: fileName,
            type: mimeType,
          };
          (formData as FormData & {
            append(name: string, value: NativeImageFile): void;
          }).append('immagine', nativeFile);
        }
      }

      const response = await fetch(`${API_BASE_URL}/api/app.php`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Impossibile salvare le impostazioni APP');

      setAppText(appText.trim());
      setAppImage(data.immagine);
      setSelectedImage(null);
      setWebImageDimensions(null);
      aggiornaRitaglio({ x: 0, y: 0 });
      setRemoveImage(false);
      setAppMessage('Impostazioni APP salvate.');
    } catch (error) {
      setAppError(error instanceof Error ? error.message : 'Errore durante il salvataggio APP');
    } finally {
      setSavingApp(false);
    }
  };

  const previewImage = selectedImage?.uri
    ?? (removeImage || !appImage ? null : `${API_BASE_URL}/uploads/${encodeURIComponent(appImage)}`);

  const hostLocale = ['db', 'localhost', '127.0.0.1', '::1'].includes(
    settings.host.trim().toLowerCase(),
  );

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/configurazione')}
        style={styles.backButton}
      >
        <Text style={styles.backButtonText}>‹ Configurazione</Text>
      </Pressable>

      {sottoSezione === 'home' && (
        <View style={[styles.card, styles.menuCard]}>
          <Text style={styles.title}>Impostazioni globali</Text>
          <Text style={styles.description}>Scegli la sezione da configurare.</Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => setSottoSezione('database')}
            style={styles.configMenuItem}
          >
            <View style={styles.configMenuText}>
              <Text style={styles.configMenuTitle}>Database</Text>
              <Text style={styles.configMenuDescription}>Connessione e schema utilizzato dall’app</Text>
            </View>
            <Text style={styles.configMenuChevron}>›</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setSottoSezione('app')}
            style={styles.configMenuItem}
          >
            <View style={styles.configMenuText}>
              <Text style={styles.configMenuTitle}>APP</Text>
              <Text style={styles.configMenuDescription}>Testo e immagine della Dashboard</Text>
            </View>
            <Text style={styles.configMenuChevron}>›</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setSottoSezione('ruoli')}
            style={styles.configMenuItem}
          >
            <View style={styles.configMenuText}>
              <Text style={styles.configMenuTitle}>Ruoli</Text>
              <Text style={styles.configMenuDescription}>Codici e descrizioni assegnabili agli utenti</Text>
            </View>
            <Text style={styles.configMenuChevron}>›</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/utenti')}
            style={styles.configMenuItem}
          >
            <View style={styles.configMenuText}>
              <Text style={styles.configMenuTitle}>Utenti</Text>
              <Text style={styles.configMenuDescription}>Gestione degli account e assegnazione dei ruoli</Text>
            </View>
            <Text style={styles.configMenuChevron}>›</Text>
          </Pressable>
        </View>
      )}

      {sottoSezione !== 'home' && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setSottoSezione('home')}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>‹ Impostazioni globali</Text>
          </Pressable>
      )}

      <View style={[styles.card, sottoSezione !== 'database' && styles.hidden]}>
        <Text style={styles.title}>Database</Text>
        <Text style={styles.description}>
          Configura il database condiviso dall’app. Le credenziali vengono inviate e conservate
          solo sul backend.
        </Text>

        {loading ? (
          <ActivityIndicator size="large" color="#2563eb" style={styles.loader} />
        ) : (
          <>
            <Text style={styles.label}>Host o indirizzo IP del database</Text>
            <TextInput
              style={styles.input}
              value={settings.host}
              onChangeText={(value) => aggiornaCampo('host', value)}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="es. db.example.com"
            />

            <Text style={styles.label}>Porta</Text>
            <TextInput
              style={styles.input}
              value={settings.port}
              onChangeText={(value) => aggiornaCampo('port', value)}
              keyboardType="number-pad"
              placeholder="3306"
            />

            <Text style={styles.label}>Username</Text>
            <TextInput
              style={styles.input}
              value={settings.username}
              onChangeText={(value) => aggiornaCampo('username', value)}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Utente MySQL"
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setSalvato(false);
              }}
              secureTextEntry
              autoCapitalize="none"
              placeholder={passwordConfigured ? 'Lascia vuoto per non modificarla' : 'Password MySQL'}
            />

            <Text style={styles.label}>Schema (database)</Text>
            <TextInput
              style={styles.input}
              value={settings.schema}
              onChangeText={(value) => aggiornaCampo('schema', value)}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Nome dello schema"
            />

            <View style={styles.tlsRow}>
              <View style={styles.tlsDescription}>
                <Text style={styles.label}>Connessione TLS</Text>
                <Text style={styles.helper}>
                  Protegge credenziali e dati durante il transito.
                </Text>
              </View>
              <Switch
                value={settings.tls}
                onValueChange={(value) => aggiornaCampo('tls', value)}
                accessibilityLabel="Usa TLS per la connessione al database"
              />
            </View>
            {!settings.tls && !hostLocale && (
              <Text style={styles.warning}>
                TLS è disattivato: per un database remoto è consigliato abilitarlo.
              </Text>
            )}

            {errore ? <Text style={styles.error}>{errore}</Text> : null}
            {messaggio ? <Text style={styles.success}>{messaggio}</Text> : null}

            <Pressable
              accessibilityRole="button"
              disabled={operation !== null || salvato}
              onPress={() => inviaConfigurazione('test')}
              style={[
                styles.secondaryButton,
                (operation !== null || salvato) && styles.disabledButton,
              ]}
            >
              {operation === 'test' ? (
                <ActivityIndicator color="#1d4ed8" />
              ) : (
                <Text style={styles.secondaryButtonText}>Prova connessione</Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={operation !== null || salvato}
              onPress={() => inviaConfigurazione('save')}
              style={[
                styles.primaryButton,
                (operation !== null || salvato) && styles.disabledButton,
              ]}
            >
              {operation === 'save' ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Salva configurazione</Text>
              )}
            </Pressable>
          </>
        )}
      </View>

      <View style={[styles.card, sottoSezione !== 'app' && styles.hidden]}>
        <Text style={styles.title}>APP</Text>
        <Text style={styles.description}>
          Imposta il testo informativo e l’immagine mostrati nella Dashboard.
        </Text>

        {appLoading ? (
          <ActivityIndicator size="large" color="#2563eb" style={styles.loader} />
        ) : (
          <>
            <Text style={styles.label}>Testo della Dashboard</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={appText}
              onChangeText={(value) => {
                setAppText(value);
                setAppMessage('');
                setAppError('');
              }}
              multiline
              textAlignVertical="top"
              placeholder="Descrivi lo scopo dell’app"
              maxLength={20000}
            />

            <Text style={styles.label}>Immagine quadrata (PNG o JPG, max 5 MB)</Text>
            {Platform.OS === 'web' && selectedImage && webImageDimensions ? (
              <>
                <View
                  onPointerDown={(event) => {
                    pointerStartRef.current = {
                      pointerId: event.nativeEvent.pointerId,
                      pageX: event.nativeEvent.pageX,
                      pageY: event.nativeEvent.pageY,
                      ...cropOffsetRef.current,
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
                    source={{ uri: selectedImage.uri }}
                    style={[
                      styles.cropImage,
                      {
                        width: cropImageWidth,
                        height: cropImageHeight,
                        left: (CROP_SIZE - cropImageWidth) / 2,
                        top: (CROP_SIZE - cropImageHeight) / 2,
                        transform: [{ translateX: cropOffset.x }, { translateY: cropOffset.y }],
                      },
                    ]}
                    resizeMode="stretch"
                    pointerEvents="none"
                  />
                  <View pointerEvents="none" style={styles.cropFrame} />
                </View>
                <Text style={styles.cropHint}>Trascina l’immagine per scegliere il ritaglio.</Text>
              </>
            ) : previewImage ? (
              <Image source={{ uri: previewImage }} style={styles.imagePreview} resizeMode="cover" />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Text style={styles.helper}>Nessuna immagine selezionata</Text>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={savingApp}
              onPress={scegliImmagine}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Scegli immagine</Text>
            </Pressable>

            {(selectedImage || appImage) && (
              <Pressable
                accessibilityRole="button"
                disabled={savingApp}
                onPress={() => {
                  setSelectedImage(null);
                  setWebImageDimensions(null);
                  aggiornaRitaglio({ x: 0, y: 0 });
                  setRemoveImage(true);
                  setAppError('');
                  setAppMessage('');
                }}
                style={styles.removeImageButton}
              >
                <Text style={styles.removeImageText}>Rimuovi immagine</Text>
              </Pressable>
            )}

            {appError ? <Text style={styles.error}>{appError}</Text> : null}
            {appMessage ? <Text style={styles.success}>{appMessage}</Text> : null}

            <Pressable
              accessibilityRole="button"
              disabled={savingApp}
              onPress={salvaConfigurazioneApp}
              style={[styles.primaryButton, savingApp && styles.disabledButton]}
            >
              {savingApp ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Salva impostazioni APP</Text>
              )}
            </Pressable>
          </>
        )}
      </View>

      {sottoSezione === 'ruoli' && <RolesManager />}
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
  card: {
    width: '100%',
    maxWidth: 680,
    padding: 24,
    borderRadius: 12,
    backgroundColor: '#fff',
    elevation: 3,
  },
  menuCard: { paddingBottom: 8 },
  hidden: { display: 'none' },
  title: { color: '#0f172a', fontSize: 22, fontWeight: '700' },
  description: { marginTop: 8, marginBottom: 20, color: '#64748b', fontSize: 14, lineHeight: 20 },
  configMenuItem: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#cbd5e1',
  },
  configMenuText: { flex: 1, paddingRight: 12 },
  configMenuTitle: { color: '#0f172a', fontSize: 16, fontWeight: '700' },
  configMenuDescription: { marginTop: 4, color: '#64748b', fontSize: 13, lineHeight: 18 },
  configMenuChevron: { color: '#64748b', fontSize: 28 },
  backButton: {
    width: '100%',
    maxWidth: 680,
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'center',
  },
  backButtonText: { color: '#2563eb', fontSize: 15, fontWeight: '600' },
  loader: { marginVertical: 40 },
  label: { marginBottom: 6, color: '#334155', fontSize: 14, fontWeight: '600' },
  input: {
    minHeight: 46,
    marginBottom: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    color: '#0f172a',
    fontSize: 16,
  },
  multilineInput: { minHeight: 140, paddingVertical: 12 },
  imagePreview: {
    width: 220,
    aspectRatio: 1,
    alignSelf: 'center',
    marginBottom: 8,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  imagePlaceholder: {
    width: 220,
    aspectRatio: 1,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  cropViewport: {
    width: CROP_SIZE,
    height: CROP_SIZE,
    alignSelf: 'center',
    marginBottom: 8,
    overflow: 'hidden',
    borderRadius: 10,
    backgroundColor: '#0f172a',
  },
  cropImage: { position: 'absolute' },
  cropFrame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 10,
  },
  cropHint: {
    marginBottom: 8,
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center',
  },
  removeImageButton: { minHeight: 42, justifyContent: 'center', alignItems: 'center' },
  removeImageText: { color: '#b91c1c', fontSize: 14, fontWeight: '600' },
  tlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 8,
  },
  tlsDescription: { flex: 1, paddingRight: 12 },
  helper: { color: '#64748b', fontSize: 12, lineHeight: 17 },
  warning: { marginBottom: 12, color: '#92400e', fontSize: 13 },
  error: {
    marginBottom: 12,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
  },
  success: {
    marginBottom: 12,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#dcfce7',
    color: '#166534',
  },
  secondaryButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#2563eb',
    borderRadius: 8,
  },
  secondaryButtonText: { color: '#1d4ed8', fontSize: 15, fontWeight: '700' },
  primaryButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    borderRadius: 8,
    backgroundColor: '#2563eb',
  },
  primaryButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  disabledButton: { opacity: 0.6 },
});
