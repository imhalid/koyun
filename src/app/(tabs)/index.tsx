import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, useCameraPermission, useFrameOutput } from 'react-native-vision-camera';
import { useTextRecognition, type TextRecognitionOptions } from 'react-native-vision-camera-ocr-plus';
import { scheduleOnRN } from 'react-native-worklets';
import { Button } from '../../components/ui';
import { getAllTags } from '../../lib/db';
import { pickTag, TagVoter } from '../../lib/tag';
import { C, R } from '../../lib/theme';

// OCR looks at a band a bit larger than the drawn box, so the tag does not have
// to sit perfectly inside it (the preview is cropped to fill the screen).
const OCR_OPTIONS: TextRecognitionOptions = {
  language: 'latin',
  frameSkipThreshold: 3,
  useLightweightMode: true,
  scanRegion: { left: '0%', top: '26%', width: '100%', height: '30%' },
};

export default function ScanScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();

  const [appActive, setAppActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const [live, setLive] = useState<{ tag: string; known: boolean } | null>(null);

  const known = useRef(new Set<string>());
  const voter = useRef(new TagVoter());
  const locked = useRef(false);

  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      voter.current.reset();
      setLive(null);
      getAllTags(db).then((t) => (known.current = new Set(t)));
      const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
      return () => sub.remove();
    }, [db]),
  );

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

  const { scanText } = useTextRecognition(OCR_OPTIONS);
  const frameOutput = useFrameOutput({
    pixelFormat: Platform.OS === 'android' ? 'rgb' : 'yuv',
    onFrame: (frame) => {
      'worklet';
      try {
        const result = scanText(frame);
        if (result.resultText) scheduleOnRN(onText, result.resultText);
      } finally {
        frame.dispose();
      }
    },
  });

  if (!hasPermission) {
    return (
      <View style={[s.center, { paddingTop: insets.top }]}>
        <Ionicons name="camera-outline" size={56} color={C.green} />
        <Text style={s.permTitle}>Kamera izni gerekli</Text>
        <Text style={s.permText}>Küpe numarasını okutmak için kameraya izin verin.</Text>
        <Button
          title={canRequestPermission ? 'İzin ver' : 'Ayarları aç'}
          onPress={() => (canRequestPermission ? requestPermission() : Linking.openSettings())}
          style={{ alignSelf: 'stretch' }}
        />
        <Button title="Numarayı elle gir" kind="ghost" onPress={typeTag} />
      </View>
    );
  }

  return (
    <View style={s.root}>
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

      {/* dim everything but the scan window */}
      <View style={[s.shade, { top: 0, height: '32%', left: 0, right: 0 }]} />
      <View style={[s.shade, { top: '50%', bottom: 0, left: 0, right: 0 }]} />
      <View style={[s.shade, { top: '32%', height: '18%', left: 0, width: '8%' }]} />
      <View style={[s.shade, { top: '32%', height: '18%', right: 0, width: '8%' }]} />
      <View style={[s.window, live && { borderColor: live.known ? C.green : '#fff' }]} />

      <View style={[s.top, { paddingTop: insets.top + 12 }]}>
        <Text style={s.title}>Küpeyi çerçeveye getirin</Text>
        <Pressable
          onPress={() => setTorch((t) => !t)}
          style={[s.roundBtn, torch && { backgroundColor: '#fff' }]}
          hitSlop={8}
        >
          <Ionicons name={torch ? 'flashlight' : 'flashlight-outline'} size={24} color={torch ? C.text : '#fff'} />
        </Pressable>
      </View>

      <View style={s.liveWrap} pointerEvents="box-none">
        {live ? (
          <Pressable onPress={() => open(live.tag)} style={s.livePill}>
            <Text style={s.liveTag}>{live.tag}</Text>
            <Text style={s.liveHint}>{live.known ? 'Kayıtlı · dokun' : 'Yeni · dokun'}</Text>
          </Pressable>
        ) : (
          <Text style={s.waiting}>Numara aranıyor…</Text>
        )}
      </View>

      <View style={[s.bottom, { paddingBottom: 20 }]}>
        <Button
          title="Elle gir"
          kind="secondary"
          onPress={typeTag}
          icon={<Ionicons name="keypad-outline" size={20} color={C.text} />}
          style={{ flex: 1 }}
        />
      </View>

    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, backgroundColor: C.bg },
  permTitle: { fontSize: 22, fontWeight: '700', color: C.text },
  permText: { fontSize: 16, color: C.sub, textAlign: 'center', marginBottom: 8 },
  shade: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.55)' },
  window: {
    position: 'absolute',
    top: '32%',
    height: '18%',
    left: '8%',
    right: '8%',
    borderRadius: R.lg,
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
  },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  roundBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveWrap: { position: 'absolute', top: '53%', left: 0, right: 0, alignItems: 'center' },
  livePill: {
    backgroundColor: '#fff',
    borderRadius: R.lg,
    paddingHorizontal: 24,
    paddingVertical: 12,
    alignItems: 'center',
    minWidth: 180,
  },
  liveTag: { fontSize: 34, fontWeight: '800', color: C.text, letterSpacing: 1, fontVariant: ['tabular-nums'] },
  liveHint: { fontSize: 14, fontWeight: '600', color: C.green, marginTop: 2 },
  waiting: { color: 'rgba(255,255,255,0.8)', fontSize: 16, fontWeight: '500' },
  bottom: { position: 'absolute', left: 20, right: 20, bottom: 0, flexDirection: 'row' },
});
