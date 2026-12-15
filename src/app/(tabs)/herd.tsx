import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Badge } from '../../components/ui';
import { listAnimals, todayISO, type AnimalRow } from '../../lib/db';
import { formatAge, formatDue } from '../../lib/format';
import { C, R } from '../../lib/theme';

type Filter = 'all' | 'F' | 'M' | 'gone';

export default function HerdScreen() {
  const db = useSQLiteContext();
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

  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <View style={s.search}>
          <Ionicons name="search" size={20} color={C.sub} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Küpe no ara"
            placeholderTextColor={C.sub}
            style={s.searchInput}
            keyboardType="default"
            clearButtonMode="while-editing"
          />
        </View>
        <View style={s.filters}>
          {(
            [
              ['all', 'Tümü'],
              ['F', 'Dişi'],
              ['M', 'Erkek'],
              ['gone', 'Çıkan'],
            ] as [Filter, string][]
          ).map(([k, label]) => (
            <Pressable key={k} onPress={() => setFilter(k)} style={[s.filter, filter === k && s.filterOn]}>
              <Text style={[s.filterText, filter === k && { color: '#fff' }]}>
                {label} <Text style={{ opacity: 0.7 }}>{counts[k]}</Text>
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={shown}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="scan-outline" size={44} color={C.sub} />
            <Text style={s.emptyText}>
              {rows.length === 0 ? 'Henüz hayvan yok.\nOkut sekmesinden küpe okutarak ekleyin.' : 'Sonuç yok'}
            </Text>
          </View>
        }
        renderItem={({ item: r }) => {
          const age = formatAge(r.birth_date);
          const overdue = r.next_due && r.next_due < today;
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/animal/[tag]', params: { tag: r.tag } })}
              style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
            >
              <View style={[s.sexDot, { backgroundColor: r.sex === 'F' ? C.pink : C.blue }]} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.tag}>{r.tag}</Text>
                <Text style={s.meta} numberOfLines={1}>
                  {[r.sex === 'F' ? 'Dişi' : 'Erkek', age, r.breed, r.births ? `${r.births} kuzu` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              {r.next_due && (
                <Badge
                  text={`${r.next_vaccine} · ${formatDue(r.next_due)}`}
                  color={overdue ? C.red : C.amber}
                  soft={overdue ? C.redSoft : C.amberSoft}
                />
              )}
              <Ionicons name="chevron-forward" size={20} color={C.line} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingBottom: 10, gap: 10 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.card,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  searchInput: { flex: 1, fontSize: 17, color: C.text },
  filters: { flexDirection: 'row', gap: 8 },
  filter: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  filterOn: { backgroundColor: C.text, borderColor: C.text },
  filterText: { fontSize: 15, fontWeight: '600', color: C.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.card,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.line,
    padding: 16,
  },
  sexDot: { width: 10, height: 10, borderRadius: 5 },
  tag: { fontSize: 22, fontWeight: '800', color: C.text, fontVariant: ['tabular-nums'] },
  meta: { fontSize: 14, color: C.sub },
  empty: { alignItems: 'center', gap: 12, paddingTop: 80 },
  emptyText: { fontSize: 16, color: C.sub, textAlign: 'center', lineHeight: 22 },
});
