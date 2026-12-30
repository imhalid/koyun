import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInLeft, SlideInRight } from 'react-native-reanimated';
import { fromISO, toISO, todayISO } from '../lib/db';
import { formatDate } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { T, makeStyles, R, useTheme } from '../lib/theme';

type Mode = 'days' | 'years' | 'months';

/**
 * Calendar drawn by the app itself, the same on Android and iOS.
 * Dates are ISO strings (yyyy-mm-dd). `min` / `max` grey out days outside.
 */
export function Calendar({
  value,
  onChange,
  min,
  max,
}: {
  value: string | null;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
}) {
  const { list, t } = useI18n();
  const { colors: C } = useTheme();
  const s = useStyles();
  const MONTHS = list('date.months');
  const DAYS = list('date.weekdaysShort');
  const start = fromISO(value ?? todayISO());
  const [year, setYear] = useState(start.getFullYear());
  const [month, setMonth] = useState(start.getMonth());
  const [mode, setMode] = useState<Mode>('days');
  const [dir, setDir] = useState(0);

  const today = todayISO();

  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const lead = (first.getDay() + 6) % 7; // Monday first
    const days = new Date(year, month + 1, 0).getDate();
    const out: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= days; d++) out.push(toISO(new Date(year, month, d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [year, month]);

  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setDir(delta);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    Haptics.selectionAsync();
  };

  const minY = min ? fromISO(min).getFullYear() : new Date().getFullYear() - 15;
  const maxY = max ? fromISO(max).getFullYear() : new Date().getFullYear() + 3;
  const years = useMemo(() => {
    const ys: number[] = [];
    for (let y = maxY; y >= minY; y--) ys.push(y);
    return ys;
  }, [minY, maxY]);

  return (
    <View style={s.wrap}>
      <View style={s.head}>
        <Pressable onPress={() => shift(-1)} style={[s.arrow, mode !== 'days' && { backgroundColor: 'transparent' }]} hitSlop={6} disabled={mode !== 'days'} accessibilityRole="button" accessibilityLabel={t('a11y.prevMonth')}>
          <Ionicons name="chevron-back" size={26} color={mode === 'days' ? C.text : 'transparent'} />
        </Pressable>
        <Pressable
          onPress={() => setMode(mode === 'days' ? 'years' : 'days')}
          style={s.title}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityHint={t('a11y.pickYear')}
        >
          <Text style={s.titleText}>
            {mode === 'months' ? year : `${MONTHS[month]} ${year}`}
          </Text>
          <Ionicons name={mode === 'days' ? 'chevron-down' : 'chevron-up'} size={18} color={C.onSecondaryContainer} />
        </Pressable>
        <Pressable onPress={() => shift(1)} style={[s.arrow, mode !== 'days' && { backgroundColor: 'transparent' }]} hitSlop={6} disabled={mode !== 'days'} accessibilityRole="button" accessibilityLabel={t('a11y.nextMonth')}>
          <Ionicons name="chevron-forward" size={26} color={mode === 'days' ? C.text : 'transparent'} />
        </Pressable>
      </View>

      {mode === 'days' && (
        <Animated.View
          key={`${year}-${month}`}
          entering={dir > 0 ? SlideInRight.duration(220) : dir < 0 ? SlideInLeft.duration(220) : FadeIn}
        >
          <View style={s.row}>
            {DAYS.map((d) => (
              <Text key={d} style={s.dow}>
                {d}
              </Text>
            ))}
          </View>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <View key={r} style={s.row}>
              {cells.slice(r * 7, r * 7 + 7).map((iso, i) => {
                if (!iso) return <View key={i} style={s.cell} />;
                const off = (min && iso < min) || (max && iso > max);
                const sel = iso === value;
                const isToday = iso === today;
                return (
                  <Pressable
                    key={iso}
                    disabled={!!off}
                    accessibilityRole="button"
                    accessibilityLabel={formatDate(iso)}
                    accessibilityState={{ selected: sel, disabled: !!off }}
                    onPress={() => {
                      Haptics.selectionAsync();
                      onChange(iso);
                    }}
                    style={({ pressed }) => [
                      s.cell,
                      s.day,
                      isToday && !sel && s.today,
                      sel && s.sel,
                      pressed && !sel && { backgroundColor: C.primaryContainer },
                    ]}
                  >
                    <Text style={[s.dayText, off && { color: C.disabled }, isToday && !sel && { color: C.primary }, sel && { color: C.onPrimary }]}>
                      {Number(iso.slice(8))}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Animated.View>
      )}

      {mode === 'years' && (
        <Animated.View entering={FadeIn.duration(150)} style={{ height: 300 }}>
          <ScrollView contentContainerStyle={s.grid}>
            {years.map((y) => (
              <Pressable
                key={y}
                onPress={() => {
                  setYear(y);
                  setMode('months');
                  Haptics.selectionAsync();
                }}
                style={[s.pick, y === year && s.sel]}
                accessibilityRole="button"
                accessibilityState={{ selected: y === year }}
              >
                <Text style={[s.pickText, y === year && { color: C.onPrimary }]}>{y}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>
      )}

      {mode === 'months' && (
        <Animated.View entering={FadeIn.duration(150)} style={s.grid}>
          {MONTHS.map((m, i) => (
            <Pressable
              key={m}
              onPress={() => {
                setMonth(i);
                setDir(0);
                setMode('days');
                Haptics.selectionAsync();
              }}
              style={[s.pick, i === month && s.sel]}
              accessibilityRole="button"
              accessibilityState={{ selected: i === month }}
            >
              <Text style={[s.pickText, i === month && { color: C.onPrimary }]}>{m}</Text>
            </Pressable>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: {
    backgroundColor: c.card,
    borderRadius: R.xl,
    borderWidth: 1,
    borderColor: c.cardBorder,
    padding: 12,
    overflow: 'hidden',
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  arrow: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: c.cardAlt,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    height: 40,
    borderRadius: R.full,
    backgroundColor: c.secondaryContainer,
  },
  titleText: { ...T.titleMedium, fontWeight: '700', color: c.onSecondaryContainer },
  row: { flexDirection: 'row' },
  dow: { flex: 1, textAlign: 'center', ...T.labelMedium, fontWeight: '700', color: c.sub, paddingVertical: 6 },
  // every cell has the border, so the one around today does not push its week aside
  cell: { flex: 1, aspectRatio: 1, margin: 2, borderWidth: 2, borderColor: 'transparent' },
  day: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  today: { borderColor: c.primary },
  sel: { backgroundColor: c.primary },
  dayText: { ...T.bodyLarge, fontWeight: '600', color: c.text, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 4 },
  pick: {
    width: '31%',
    height: 56,
    borderRadius: R.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.cardAlt,
  },
  pickText: { ...T.titleMedium, color: c.text },
}));
