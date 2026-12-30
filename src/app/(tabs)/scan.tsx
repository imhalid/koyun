import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, useCameraPermission, useFrameOutput } from 'react-native-vision-camera';
import { useBarcodeScanner, type TargetBarcodeFormat } from 'react-native-vision-camera-barcode-scanner';
import { useTextRecognition, type TextRecognitionOptions } from 'react-native-vision-camera-ocr-plus';
import { scheduleOnRN } from 'react-native-worklets';
import { ReceiveDone, ReceiveProgress, type ReceiveResult } from '../../components/Receive';
import { Button, Press, useTabBarSpace } from '../../components/ui';
import { BackupError, mergeBackup, parseBackup } from '../../lib/backup';
import { getAllTags } from '../../lib/db';
import { useI18n } from '../../lib/i18n';
import { pickTag, TagVoter } from '../../lib/tag';
import { makeStyles, PALETTES, R, T, useTheme } from '../../lib/theme';
import { TRANSFER_PREFIX, TransferReader } from '../../lib/transfer';

// OCR looks at a band a bit larger than the drawn box, so the tag does not have
// to sit perfectly inside it (the preview is cropped to fill the screen).
const OCR_OPTIONS: TextRecognitionOptions = {
  language: 'latin',
  frameSkipThreshold: 3,
  useLightweightMode: true,
  scanRegion: { left: '0%', top: '26%', width: '100%', height: '30%' },
};

const QR_ONLY: TargetBarcodeFormat[] = ['qr-code'];
/** While looking for tags, every n-th frame is also checked for another phone's code. */
const CODE_EVERY = 5;
/** Without a new code for this long the phone was turned away: back to looking for tags. */
const CODE_LOST_MS = 2500;

/** Lives in the camera's own JS runtime, between frames. */
type FrameMemory = { koyun?: { frames: number; codeAt: number; last: string } };

/** Finds ear tag numbers, and takes over the records of a phone showing its sending code. */
export default function ScanScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { colors: C, color } = useTheme();
  const s = useStyles();
  const tabSpace = useTabBarSpace();
  const focused = useIsFocused();
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();

  const [appActive, setAppActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const [live, setLive] = useState<{ tag: string; known: boolean } | null>(null);

  const known = useRef(new Set<string>());
  const voter = useRef(new TagVoter());
  const locked = useRef(false);

  // records coming in from another phone
  const reader = useRef(new TransferReader());
  const lostTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** the last set of records already dealt with, so its code is not read twice in a row */
  const finished = useRef(-1);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<ReceiveResult | null>(null);
  const receiving = progress !== null;

  /** Back to looking for tags. */
  const restart = useCallback(() => {
    clearTimeout(lostTimer.current);
    locked.current = false;
    voter.current.reset();
    reader.current.reset();
    setLive(null);
    setProgress(null);
    setResult(null);
    getAllTags(db).then((t) => (known.current = new Set(t)));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      finished.current = -1;
      restart();
      const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
      return () => sub.remove();
    }, [restart]),
  );
  useEffect(() => () => clearTimeout(lostTimer.current), []);

  const open = useCallback((tag: string) => {
    if (locked.current) return;
    locked.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTorch(false);
    router.push({ pathname: '/register/[tag]', params: { tag } });
  }, []);

  // typing starts the same flow at the number step
  const typeTag = () => router.push({ pathname: '/register/[tag]', params: { tag: 'yeni', edit: '1' } });

  const onText = useCallback(
    (text: string) => {
      if (locked.current) return;
      const pick = pickTag(text, known.current);
      if (!pick) return;
      setLive((prev) => (prev?.tag === pick.tag ? prev : pick));
      if (voter.current.push(pick.tag, pick.known)) open(pick.tag);
    },
    [open],
  );

  const save = useCallback(
    async (text: string) => {
      try {
        const r = await mergeBackup(db, parseBackup(text));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setResult(r);
      } catch (e) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setResult({ error: e instanceof BackupError && e.reason === 'newer' ? 'receive.newer' : 'receive.failedText' });
      }
    },
    [db],
  );

  const onCode = useCallback(
    (code: string) => {
      if (locked.current) return;
      const step = reader.current.push(code);
      if (!step) return;
      if (step.state === 'newer') {
        locked.current = true;
        setResult({ error: 'receive.newer' });
        return;
      }
      if (step.id === finished.current) return;
      setLive(null);
      setTorch(false); // it would glare on the other screen
      clearTimeout(lostTimer.current);
      if (step.state === 'reading') {
        setProgress(step.progress);
        // what was read so far is kept, so pointing back at the code goes on from there
        lostTimer.current = setTimeout(() => setProgress(null), CODE_LOST_MS);
        return;
      }
      locked.current = true;
      finished.current = step.id;
      setProgress(1);
      save(step.text);
    },
    [save],
  );

  const { scanText } = useTextRecognition(OCR_OPTIONS);
  const codeScanner = useBarcodeScanner({ barcodeFormats: QR_ONLY });
  const frameOutput = useFrameOutput({
    pixelFormat: Platform.OS === 'android' ? 'rgb' : 'yuv',
    onFrame: (frame) => {
      'worklet';
      try {
        const memory = globalThis as FrameMemory;
        const m = (memory.koyun ??= { frames: 0, codeAt: 0, last: '' });
        // once a code was seen, read codes on every frame and leave the tag numbers alone
        const reading = Date.now() - m.codeAt < CODE_LOST_MS;
        if (!reading) m.last = '';
        if (reading || m.frames++ % CODE_EVERY === 0) {
          for (const found of codeScanner.scanCodes(frame)) {
            const code = found.rawValue;
            if (!code?.startsWith(TRANSFER_PREFIX)) continue;
            m.codeAt = Date.now();
            if (code !== m.last) scheduleOnRN(onCode, code);
            m.last = code;
            return;
          }
        }
        if (reading) return;
        const result = scanText(frame);
        if (result.resultText) scheduleOnRN(onText, result.resultText);
      } finally {
        frame.dispose();
      }
    },
  });

  if (result) {
    return (
      <View style={[s.center, { paddingTop: insets.top, paddingBottom: tabSpace }]}>
        <ReceiveDone result={result} onHerd={() => router.navigate('/')} onScan={restart} />
      </View>
    );
  }

  if (!hasPermission) {
    return (
      <View style={[s.center, { paddingTop: insets.top, paddingBottom: tabSpace }]}>
        <View style={s.permIcon}>
          <Ionicons name="camera" size={48} color={C.onPrimaryContainer} />
        </View>
        <Text style={s.permTitle}>{t('scan.permTitle')}</Text>
        <Text style={s.permText}>{t('scan.permText')}</Text>
        <Button
          title={canRequestPermission ? t('common.continue') : t('scan.openSettings')}
          onPress={() => (canRequestPermission ? requestPermission() : Linking.openSettings())}
          style={{ alignSelf: 'stretch' }}
        />
        {/* Apple's rule for a screen shown before the system alert: a single button,
            not called "Allow". Typing the number comes back once the alert was answered. */}
        {(Platform.OS === 'android' || !canRequestPermission) && (
          <Button title={t('scan.typeNumber')} kind="ghost" onPress={typeTag} />
        )}
      </View>
    );
  }

  return (
    <View style={s.root}>
      {/* light icons over the camera image */}
      {focused && <StatusBar style="light" />}
      <Camera
        style={StyleSheet.absoluteFill}
        device="back"
        isActive={focused && appActive}
        outputs={[frameOutput]}
        torchMode={torch ? 'on' : 'off'}
        onError={(e) => {
          // torch changes while the camera is paused are harmless
          if (!String(e).includes('not active')) console.warn(e);
        }}
        enableNativeTapToFocusGesture
        enableNativeZoomGesture
        resizeMode="cover"
      />

      {/* dim everything but the scan window: one huge border around a rounded hole,
          so the hole's corners match the window's rounded border exactly */}
      <View style={s.shadeLayer}>
        <View style={[s.windowRect, receiving && s.codeRect]}>
          <View style={s.shade} />
        </View>
      </View>
      <View style={[s.window, receiving && s.codeRect, live && { borderColor: live.known ? PALETTES[color].dark.primary : '#fff' }]} />

      <View style={[s.top, { paddingTop: insets.top + 12 }]}>
        <Text style={s.title}>{receiving ? '' : t('scan.frame')}</Text>
        <Press
          onPress={() => setTorch((t) => !t)}
          haptic="select"
          radius={24}
          pressedRadius={14}
          scaleTo={0.9}
          style={[s.roundBtn, torch && { backgroundColor: C.primaryContainer }]}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityLabel={t('a11y.torch')}
          accessibilityState={{ checked: torch }}
        >
          <Ionicons
            name={torch ? 'flashlight' : 'flashlight-outline'}
            size={24}
            color={torch ? C.onPrimaryContainer : '#fff'}
          />
        </Press>
      </View>

      <View style={s.liveWrap} pointerEvents="box-none">
        {receiving ? null : live ? (
          <Press onPress={() => open(live.tag)} radius={R.xl} pressedRadius={R.md} style={s.livePill}>
            <Text style={s.liveTag}>{live.tag}</Text>
            <View style={[s.liveHintPill, { backgroundColor: (live.known ? C.green : C.amber).container }]}>
              <Text style={[s.liveHint, { color: (live.known ? C.green : C.amber).on }]}>
                {live.known ? t('scan.knownTap') : t('scan.newTap')}
              </Text>
            </View>
          </Press>
        ) : (
          <Text style={s.waiting}>{t('scan.searching')}</Text>
        )}
      </View>

      <View style={[s.bottom, { bottom: tabSpace - 8 }]}>
        {receiving ? (
          <ReceiveProgress progress={progress} />
        ) : (
          <Button title={t('scan.manual')} kind="secondary" onPress={typeTag} icon="keypad-outline" style={{ flex: 1 }} />
        )}
      </View>
    </View>
  );
}

// enough to cover the screen past the window on every side
const SHADE = 1000;

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, backgroundColor: c.bg },
  permIcon: {
    width: 112,
    height: 112,
    borderRadius: 40,
    backgroundColor: c.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    transform: [{ rotate: '-8deg' }],
  },
  permTitle: { ...T.headlineSmall, color: c.text, textAlign: 'center' },
  permText: { ...T.bodyLarge, color: c.sub, textAlign: 'center', marginBottom: 8 },
  shadeLayer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, overflow: 'hidden', pointerEvents: 'none' },
  windowRect: { position: 'absolute', top: '32%', height: '18%', left: '8%', right: '8%' },
  // a square for the other phone's code
  codeRect: { top: '16%', height: 'auto', aspectRatio: 1, borderColor: '#fff' },
  shade: {
    position: 'absolute',
    top: -SHADE,
    bottom: -SHADE,
    left: -SHADE,
    right: -SHADE,
    borderWidth: SHADE,
    borderRadius: R.xl + SHADE, // inner radius = outer radius - border width = R.xl
    borderColor: 'rgba(0,0,0,0.55)',
  },
  window: {
    position: 'absolute',
    top: '32%',
    height: '18%',
    left: '8%',
    right: '8%',
    borderRadius: R.xl,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: { ...T.titleLarge, color: '#fff', flexShrink: 1 },
  roundBtn: {
    width: 48,
    height: 48,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveWrap: { position: 'absolute', top: '53%', left: 0, right: 0, alignItems: 'center' },
  livePill: {
    backgroundColor: c.card,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 14,
    alignItems: 'center',
    minWidth: 200,
    gap: 6,
  },
  liveTag: { ...T.displaySmall, fontWeight: '900', color: c.text, letterSpacing: 1, fontVariant: ['tabular-nums'] },
  liveHintPill: { borderRadius: R.full, paddingHorizontal: 12, paddingVertical: 4 },
  liveHint: { ...T.labelLarge, fontWeight: '700' },
  waiting: { ...T.titleMedium, color: 'rgba(255,255,255,0.85)' },
  bottom: { position: 'absolute', left: 20, right: 20, flexDirection: 'row' },
}));
