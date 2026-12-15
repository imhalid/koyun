import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { C, R } from '../../lib/theme';

/** Only what needs attention soon; later dates sit behind a button. */
const WINDOW_DAYS = 21;

export default function UpcomingScreen() {
  const db = useSQLiteContext();
  const [items, setItems] = useState<DueItem[]>([]);
  const [showLater, setShowLater] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(() => {
    listUpcoming(db).then(setItems);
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
      { key: 'late', title: 'Gecikmiş', data: [] as DueItem[] },
      { key: 'today', title: 'Bugün', data: [] as DueItem[] },
      { key: 'week', title: 'Bu hafta', data: [] as DueItem[] },
      { key: 'soon', title: '3 hafta içinde', data: [] as DueItem[] },
      { key: 'later', title: 'Daha ileri', data: [] as DueItem[] },
    ];
    for (const it of items) {
      const d = daysBetween(today, it.due);
      g[d < 0 ? 0 : d === 0 ? 1 : d <= 7 ? 2 : d <= WINDOW_DAYS ? 3 : 4].data.push(it);
    }
    return { groups: g.slice(0, 4).filter((x) => x.data.length), later: g[4] };
  }, [items]);

  const done = async (it: DueItem) => {
    if (!it.vaccine) return;
    const today = todayISO();
    await completeVaccine(db, it.vaccine, today);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const interval = it.vaccine.next_due ? daysBetween(it.vaccine.date, it.vaccine.next_due) : 0;
    setToast(
      interval > 0
        ? `${it.tag} · ${it.title} yapıldı. Sonraki: ${formatDate(addDays(today, interval))}`
        : `${it.tag} · ${it.title} yapıldı`,
    );
    load();
  };

  const shown = showLater && later.data.length ? [...groups, later] : groups;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.list}>
        {shown.length === 0 && (
          <Animated.View entering={FadeIn} style={s.empty}>
            <Ionicons name="checkmark-circle-outline" size={52} color={C.green} />
            <Text style={s.emptyTitle}>Önümüzdeki 3 haftada iş yok</Text>
            <Text style={s.emptyText}>
              Aşı eklerken tekrar tarihi seçerseniz ya da dişiye katım tarihi girerseniz burada görünür.
            </Text>
          </Animated.View>
        )}

        {shown.map((g) => (
          <Animated.View key={g.key} layout={LinearTransition} style={{ gap: 10 }}>
            <Text style={[s.section, g.key === 'late' && { color: C.red }]}>
              {g.title} · {g.data.length}
            </Text>
            {g.data.map((it) => (
              <Row key={`${it.kind}-${it.id}`} it={it} onDone={() => done(it)} />
            ))}
          </Animated.View>
        ))}

        {later.data.length > 0 && (
          <Pressable onPress={() => setShowLater((v) => !v)} style={s.laterBtn}>
            <Text style={s.laterText}>
              {showLater ? 'İleri tarihlileri gizle' : `${later.data.length} kayıt daha ileri tarihte · Göster`}
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {toast && (
        <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOutDown.duration(200)} style={s.toast}>
          <Ionicons name="checkmark-circle" size={22} color="#fff" />
          <Text style={s.toastText}>{toast}</Text>
        </Animated.View>
      )}
    </View>
  );
}

function Row({ it, onDone }: { it: DueItem; onDone: () => void }) {
  const tone = dueTone(it.due);
  const lamb = it.kind === 'lambing';
  return (
    <Animated.View layout={LinearTransition} exiting={FadeOutLeft.duration(220)}>
      <Pressable
        onPress={() => router.push({ pathname: '/animal/[tag]', params: { tag: it.tag } })}
        style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
      >
        <View style={[s.stripe, { backgroundColor: lamb ? C.pink : tone.color }]} />
        <View style={[s.icon, { backgroundColor: lamb ? C.pinkSoft : tone.soft }]}>
          <Ionicons name={lamb ? 'heart' : 'medkit'} size={20} color={lamb ? C.pink : tone.color} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.title} numberOfLines={1}>
            <Text style={s.tag}>{it.tag}</Text> · {it.title}
          </Text>
          <Text style={[s.when, { color: tone.color }]}>
            {formatDue(it.due)}
            {formatDue(it.due) !== formatDate(it.due) ? ` · ${formatDate(it.due)}` : ''}
          </Text>
          {it.vaccine && <Text style={s.last}>Son yapılan: {formatDate(it.vaccine.date)}</Text>}
        </View>
        {it.kind === 'vaccine' && (
          <Pressable onPress={onDone} style={({ pressed }) => [s.doneBtn, pressed && { opacity: 0.8 }]} hitSlop={6}>
            <Ionicons name="checkmark" size={20} color="#fff" />
            <Text style={s.doneText}>Yapıldı</Text>
          </Pressable>
        )}
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  list: { padding: 16, paddingTop: 4, gap: 14, flexGrow: 1, paddingBottom: 100 },
  section: { fontSize: 14, fontWeight: '800', color: C.sub, marginTop: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.card,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.line,
    paddingVertical: 14,
    paddingRight: 12,
    overflow: 'hidden',
  },
  stripe: { width: 6, alignSelf: 'stretch', marginVertical: -14 },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '600', color: C.text },
  tag: { fontWeight: '900', fontVariant: ['tabular-nums'] },
  when: { fontSize: 15, fontWeight: '700' },
  last: { fontSize: 13, color: C.sub },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.green,
    borderRadius: R.md,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  doneText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  laterBtn: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 16 },
  laterText: { fontSize: 15, fontWeight: '700', color: C.green },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 30 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: C.text, textAlign: 'center' },
  emptyText: { fontSize: 15, color: C.sub, textAlign: 'center', lineHeight: 21 },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.text,
    borderRadius: R.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  toastText: { color: '#fff', fontSize: 15, fontWeight: '600', flex: 1 },
});
