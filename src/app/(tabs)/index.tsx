import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, Text, TextInput, View } from 'react-native';
import { AccentBadge, GroupItem, IconChip, LargeTitle, Press, useTabBarSpace } from '../../components/ui';
import { listAnimals, todayISO, type AnimalRow } from '../../lib/db';
import { formatAge, formatDue } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { CONTENT, makeStyles, R, T, useTheme } from '../../lib/theme';

type Filter = 'all' | 'F' | 'M' | 'gone';

export default function HerdScreen() {
  const db = useSQLiteContext();
  const { t } = useI18n();
  const { colors: C, scheme } = useTheme();
  const s = useStyles();
  const bottom = useTabBarSpace();
  const [rows, setRows] = useState<AnimalRow[]>([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useFocusEffect(
    useCallback(() => {
      listAnimals(db).then(setRows);
    }, [db]),
  );

  const counts = useMemo(() => {
    const active = rows.filter((r) => r.status === 'active');
    return {
      all: active.length,
      F: active.filter((r) => r.sex === 'F').length,
      M: active.filter((r) => r.sex === 'M').length,
      gone: rows.length - active.length,
    };
  }, [rows]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === 'gone' ? r.status === 'active' : r.status !== 'active') return false;
      if ((filter === 'F' || filter === 'M') && r.sex !== filter) return false;
      if (!needle) return true;
      return r.tag.toLowerCase().includes(needle) || (r.breed ?? '').toLowerCase().includes(needle);
    });
  }, [rows, q, filter]);

  const today = todayISO();
  const filters: [Filter, string][] = [
    ['all', t('herd.all')],
    ['F', t('common.female')],
    ['M', t('common.male')],
    ['gone', t('herd.gone')],
  ];

  return (
    <View style={s.root}>
      <LargeTitle
        title={t('tabs.herd')}
        right={
          rows.length > 0 && (
            <Press
              onPress={() => router.push('/send')}
              haptic="light"
              radius={24}
              pressedRadius={14}
              scaleTo={0.9}
              style={s.send}
              accessibilityLabel={t('send.title')}
            >
              <Ionicons name="qr-code-outline" size={22} color={C.onSecondaryContainer} />
            </Press>
          )
        }
      />
      <View style={s.top}>
        <View style={s.search}>
          <Ionicons name="search" size={22} color={C.sub} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('herd.search')}
            placeholderTextColor={C.sub}
            selectionColor={C.primary}
            cursorColor={C.primary}
            keyboardAppearance={scheme}
            style={s.searchInput}
            keyboardType="default"
            clearButtonMode="while-editing"
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.filters}
          keyboardShouldPersistTaps="handled"
        >
          {filters.map(([k, label]) => {
            const on = filter === k;
            return (
              <Press
                key={k}
                haptic="select"
                radius={R.full}
                pressedRadius={R.sm}
                scaleTo={0.94}
                onPress={() => setFilter(k)}
                style={[s.filter, on && s.filterOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                {on && <Ionicons name="checkmark" size={18} color={C.onSecondaryContainer} />}
                <Text style={[s.filterText, on && s.filterTextOn]}>{label}</Text>
                <View style={[s.count, on && s.countOn]}>
                  <Text style={[s.countText, on && s.countTextOn]}>{counts[k]}</Text>
                </View>
              </Press>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={shown}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, gap: R.gap, paddingBottom: bottom }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={s.empty}>
            <IconChip icon="scan-outline" accent={C.neutral} size={72} />
            <Text style={s.emptyText}>
              {rows.length === 0 ? t('herd.emptyNone') : t('herd.noResults')}
            </Text>
          </View>
        }
        renderItem={({ item: r, index }) => {
          const age = formatAge(r.birth_date);
          const overdue = !!r.next_due && r.next_due < today;
          const female = r.sex === 'F';
          return (
            <GroupItem
              index={index}
              count={shown.length}
              onPress={() => router.push({ pathname: '/animal/[tag]', params: { tag: r.tag } })}
              style={s.row}
            >
              <IconChip icon={female ? 'female' : 'male'} accent={female ? C.pink : C.blue} size={44} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.tag}>{r.tag}</Text>
                <Text style={s.meta} numberOfLines={1}>
                  {[female ? t('common.female') : t('common.male'), age, r.breed, r.births ? t('herd.lambs', { count: r.births }) : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {r.next_due && (
                  <View style={{ marginTop: 4 }}>
                    <AccentBadge text={`${r.next_vaccine} · ${formatDue(r.next_due)}`} accent={overdue ? C.red : C.amber} />
                  </View>
                )}
              </View>
              <Ionicons name="chevron-forward" size={20} color={C.outline} />
            </GroupItem>
          );
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.bg, ...CONTENT },
  send: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: c.secondaryContainer },
  top: { paddingBottom: 12, gap: 12 },
  search: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.card,
    borderRadius: R.full,
    borderWidth: 1,
    borderColor: c.cardBorder,
    paddingHorizontal: 18,
    minHeight: 56,
  },
  searchInput: { flex: 1, ...T.bodyLarge, color: c.text, paddingVertical: 8 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 40,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.cardBorder === 'transparent' ? c.line : c.cardBorder,
  },
  filterOn: { backgroundColor: c.secondaryContainer, borderColor: c.secondaryContainer },
  filterText: { ...T.labelLarge, fontWeight: '700', color: c.text },
  filterTextOn: { color: c.onSecondaryContainer },
  count: {
    minWidth: 24,
    paddingHorizontal: 7,
    height: 24,
    borderRadius: R.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.cardAlt,
  },
  countOn: { backgroundColor: c.primary },
  countText: { ...T.labelMedium, fontWeight: '800', color: c.sub, fontVariant: ['tabular-nums'] },
  countTextOn: { color: c.onPrimary },
  row: { minHeight: 76 },
  tag: { ...T.titleLarge, fontWeight: '800', color: c.text, fontVariant: ['tabular-nums'] },
  meta: { ...T.bodyMedium, color: c.sub },
  empty: { alignItems: 'center', gap: 16, paddingTop: 72, paddingHorizontal: 24 },
  emptyText: { ...T.bodyLarge, color: c.sub, textAlign: 'center' },
}));
