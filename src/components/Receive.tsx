import Ionicons from '@expo/vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { useI18n } from '../lib/i18n';
import type { TextKey } from '../lib/i18n/tr';
import { makeStyles, R, T, useTheme } from '../lib/theme';
import { Button } from './ui';

/** Shown over the camera while another phone's code is being read. */
export function ReceiveProgress({ progress }: { progress: number }) {
  useKeepAwake(); // a long herd can outlast the screen timeout
  const { t } = useI18n();
  const s = useStyles();
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withTiming(progress, { duration: 200 });
  }, [progress, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  const percent = Math.floor(progress * 100);

  return (
    <Animated.View
      entering={FadeInDown.duration(200)}
      style={s.card}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('receive.reading')}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View style={s.head}>
        <Text style={s.cardTitle}>{t('receive.reading')}</Text>
        <Text style={s.percent}>{t('receive.percent', { n: percent })}</Text>
      </View>
      <View style={s.track}>
        <Animated.View style={[s.fill, fill]} />
      </View>
      <Text style={s.hint}>{t('receive.hold')}</Text>
    </Animated.View>
  );
}

export type ReceiveResult = { added: number; updated: number } | { restored: number } | { error: TextKey };

/** Shown once records from another phone or a file are saved (or could not be). */
export function ReceiveDone({
  result,
  onHerd,
  onScan,
}: {
  result: ReceiveResult;
  onHerd: () => void;
  /** offers going back to the camera, first of all after an error */
  onScan?: () => void;
}) {
  const { t } = useI18n();
  const { colors: c } = useTheme();
  const s = useStyles();
  const failed = 'error' in result;

  const lines = failed
    ? [t(result.error)]
    : 'restored' in result
      ? [t('settings.restoreDone', { count: result.restored })]
      : result.added + result.updated === 0
        ? [t('receive.same')]
        : [
            result.added > 0 && t('receive.added', { count: result.added }),
            result.updated > 0 && t('receive.updated', { count: result.updated }),
          ].filter((x) => x !== false);

  return (
    <Animated.View entering={FadeIn.duration(200)} style={s.done} accessibilityLiveRegion="polite">
      <Animated.View
        entering={ZoomIn.duration(250)}
        style={[s.icon, { backgroundColor: failed ? c.errorContainer : c.primaryContainer }]}
      >
        <Ionicons name={failed ? 'alert' : 'checkmark'} size={56} color={failed ? c.onErrorContainer : c.onPrimaryContainer} />
      </Animated.View>
      <Text style={s.title}>{t(failed ? 'receive.failed' : 'receive.done')}</Text>
      <View style={s.lines}>
        {lines.map((l) => (
          <Text key={l} style={s.line}>
            {l}
          </Text>
        ))}
      </View>
      {!(failed && onScan) && <Button title={t('receive.openHerd')} onPress={onHerd} style={{ alignSelf: 'stretch' }} />}
      {onScan && (
        <Button
          title={t('receive.backToScan')}
          kind={failed ? 'primary' : 'ghost'}
          onPress={onScan}
          style={{ alignSelf: 'stretch' }}
        />
      )}
    </Animated.View>
  );
}

const useStyles = makeStyles((c) => ({
  card: { flex: 1, backgroundColor: c.card, borderRadius: R.xl, padding: 20, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  cardTitle: { ...T.titleLarge, fontWeight: '700', color: c.text, flexShrink: 1 },
  percent: { ...T.titleLarge, fontWeight: '800', color: c.primary, fontVariant: ['tabular-nums'] },
  track: { height: 12, borderRadius: 6, backgroundColor: c.secondaryContainer, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 6, backgroundColor: c.primary },
  hint: { ...T.bodyMedium, color: c.sub },
  done: { alignItems: 'center', alignSelf: 'stretch', gap: 14 },
  icon: { width: 112, height: 112, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  title: { ...T.headlineSmall, color: c.text, textAlign: 'center' },
  lines: { gap: 4, marginBottom: 8 },
  line: { ...T.bodyLarge, color: c.sub, textAlign: 'center' },
}));
