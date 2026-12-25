import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOutDown, FadeOutLeft, LinearTransition } from 'react-native-reanimated';
import {
  addDays,
  completeVaccine,
  daysBetween,
  listUpcoming,
  todayISO,
  type DueItem,
} from '../../lib/db';
import { dueTone, formatDate, formatDue } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { Button, GroupItem, IconChip, LargeTitle, Press, SectionHeader, useTabBarSpace } from '../../components/ui';
import { CONTENT, makeStyles, R, T, useTheme } from '../../lib/theme';

/** Rows slide up after "Yapıldı"; wait for that, so a double tap can't hit the next animal. */
const SETTLE_MS = 350;

/** Only what needs attention soon; later dates sit behind a button. */
const WINDOW_DAYS = 21;

export default function UpcomingScreen() {
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const { colors: C } = useTheme();
  const s = useStyles();
  const bottom = useTabBarSpace();
  const [items, setItems] = useState<DueItem[]>([]);
  const [showLater, setShowLater] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const working = useRef(false);

  const load = useCallback(async () => {
    setItems(await listUpcoming(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
      setShowLater(false);
    }, [load]),
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const { groups, later } = useMemo(() => {
    const today = todayISO();
    const g = [
      { key: 'late', title: t('upcoming.late'), data: [] as DueItem[] },
      { key: 'today', title: t('common.today'), data: [] as DueItem[] },
      { key: 'week', title: t('upcoming.week'), data: [] as DueItem[] },
      { key: 'soon', title: t('upcoming.soon'), data: [] as DueItem[] },
      { key: 'later', title: t('upcoming.later'), data: [] as DueItem[] },
    ];
    for (const it of items) {
      const d = daysBetween(today, it.due);
      g[d < 0 ? 0 : d === 0 ? 1 : d <= 7 ? 2 : d <= WINDOW_DAYS ? 3 : 4].data.push(it);
    }
    return { groups: g.slice(0, 4).filter((x) => x.data.length), later: g[4] };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- titles follow the language
  }, [items, lang]);

  const done = async (it: DueItem) => {
    if (!it.vaccine || working.current) return;
    working.current = true;
    const today = todayISO();
    try {
      await completeVaccine(db, it.vaccine, today);
      await load();
    } finally {
      setTimeout(() => (working.current = false), SETTLE_MS);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const interval = it.vaccine.next_due ? daysBetween(it.vaccine.date, it.vaccine.next_due) : 0;
    setToast(
      interval > 0
        ? t('upcoming.toastNext', { tag: it.tag, title: it.title, date: formatDate(addDays(today, interval)) })
        : t('upcoming.toastDone', { tag: it.tag, title: it.title }),
    );
  };

  const shown = showLater && later.data.length ? [...groups, later] : groups;

  return (
    <View style={s.root}>
      <LargeTitle title={t('tabs.upcoming')} />
      <ScrollView contentContainerStyle={[s.list, { paddingBottom: bottom + 24 }]}>
        {shown.length === 0 && (
          <Animated.View entering={FadeIn} style={s.empty}>
            <View style={s.emptyIcon}>
              <Ionicons name="checkmark-done" size={52} color={C.onPrimaryContainer} />
            </View>
            <Text style={s.emptyTitle}>{t('upcoming.emptyTitle')}</Text>
            <Text style={s.emptyText}>{t('upcoming.emptyText')}</Text>
          </Animated.View>
        )}

        {shown.map((g) => (
          <Animated.View key={g.key} layout={LinearTransition} style={{ gap: R.gap }}>
            <SectionHeader
              title={`${g.title} · ${g.data.length}`}
              color={g.key === 'late' ? C.error : undefined}
            />
            {g.data.map((it, i) => (
              <Row key={`${it.kind}-${it.id}`} it={it} index={i} count={g.data.length} onDone={() => done(it)} />
            ))}
          </Animated.View>
        ))}

        {later.data.length > 0 && (
          <Button
            kind="secondary"
            icon={showLater ? 'chevron-up' : 'chevron-down'}
            title={showLater ? t('upcoming.hideLater') : t('upcoming.showLater', { count: later.data.length })}
            onPress={() => setShowLater((v) => !v)}
            style={{ alignSelf: 'center', marginTop: 16 }}
          />
        )}
      </ScrollView>

      {toast && (
        <Animated.View
          entering={FadeInDown.duration(250)}
          exiting={FadeOutDown.duration(200)}
          style={[s.toast, { bottom: bottom - 8 }]}
        >
          <Ionicons name="checkmark-circle" size={22} color={C.inversePrimary} />
          <Text style={s.toastText}>{toast}</Text>
        </Animated.View>
      )}
    </View>
  );
}

function Row({ it, index, count, onDone }: { it: DueItem; index: number; count: number; onDone: () => void }) {
  const { t } = useI18n();
  const { colors: C } = useTheme();
  const s = useStyles();
  const tone = dueTone(it.due);
  const lamb = it.kind === 'lambing';
  return (
    <Animated.View layout={LinearTransition} exiting={FadeOutLeft.duration(220)}>
      <GroupItem
        index={index}
        count={count}
        onPress={() => router.push({ pathname: '/animal/[tag]', params: { tag: it.tag } })}
        style={s.row}
      >
        <IconChip
          icon={lamb ? 'heart' : 'medkit'}
          accent={lamb ? C.pink : { solid: tone.color, container: tone.soft, on: tone.on }}
          size={44}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.title} numberOfLines={2}>
            <Text style={s.tag}>{it.tag}</Text> · {lamb ? t('upcoming.lambing') : it.title}
          </Text>
          <Text style={[s.when, { color: lamb ? C.pink.solid : tone.color }]}>
            {formatDue(it.due)}
            {formatDue(it.due) !== formatDate(it.due) ? ` · ${formatDate(it.due)}` : ''}
          </Text>
          {it.vaccine && <Text style={s.last}>{t('upcoming.lastDone', { date: formatDate(it.vaccine.date) })}</Text>}
        </View>
        {it.kind === 'vaccine' && (
          <Press
            onPress={onDone}
            radius={R.full}
            pressedRadius={R.sm}
            scaleTo={0.92}
            style={s.doneBtn}
            hitSlop={6}
          >
            <Ionicons name="checkmark" size={20} color={C.onPrimary} />
            <Text style={s.doneText}>{t('upcoming.done')}</Text>
          </Press>
        )}
      </GroupItem>
    </Animated.View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.bg, ...CONTENT },
  list: { paddingHorizontal: 16, paddingTop: 0, gap: 8, flexGrow: 1 },
  row: { paddingRight: 12, minHeight: 76 },
  title: { ...T.titleMedium, color: c.text },
  tag: { fontWeight: '900', fontVariant: ['tabular-nums'] },
  when: { ...T.labelLarge, fontWeight: '700' },
  last: { ...T.bodyMedium, color: c.sub },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.primary,
    paddingLeft: 12,
    paddingRight: 16,
    minHeight: 44,
    maxWidth: 140,
  },
  doneText: { ...T.labelLarge, color: c.onPrimary, fontWeight: '800', flexShrink: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
  emptyIcon: {
    width: 112,
    height: 112,
    borderRadius: 40,
    backgroundColor: c.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    transform: [{ rotate: '8deg' }],
  },
  emptyTitle: { ...T.headlineSmall, color: c.text, textAlign: 'center' },
  emptyText: { ...T.bodyLarge, color: c.sub, textAlign: 'center' },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.inverseSurface,
    borderRadius: R.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  toastText: { ...T.bodyMedium, color: c.inverseOnSurface, fontWeight: '600', flex: 1 },
}));
