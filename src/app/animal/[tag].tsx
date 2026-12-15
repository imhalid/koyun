import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge } from '../../components/ui';
import { BigButton } from '../../components/Wizard';
import {
  addDays,
  deleteAnimal,
  deleteBirth,
  deleteVaccine,
  GESTATION_DAYS,
  getAnimalByTag,
  listBirths,
  listVaccines,
  type Animal,
  type Birth,
  type Vaccine,
} from '../../lib/db';
import type { FieldKey } from '../../lib/fieldSteps';
import { DONE_TONE, dueTone, formatAge, formatDate, formatDue } from '../../lib/format';
import { C, R } from '../../lib/theme';

const STATUS = { active: 'Sürüde', sold: 'Satıldı', dead: 'Öldü' } as const;

export default function AnimalScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { tag, saved } = useLocalSearchParams<{ tag: string; saved?: string }>();

  const [a, setA] = useState<Animal | null | undefined>(undefined);
  const [vaccines, setVaccines] = useState<Vaccine[]>([]);
  const [births, setBirths] = useState<Birth[]>([]);
  const [banner, setBanner] = useState(saved === '1');

  const load = useCallback(async () => {
    const x = await getAnimalByTag(db, String(tag));
    setA(x);
    if (x) {
      setVaccines(await listVaccines(db, x.id));
      setBirths(await listBirths(db, x.id));
    }
  }, [db, tag]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(false), 2200);
    return () => clearTimeout(t);
  }, [banner]);

  if (a === undefined) {
    return (
      <View style={s.center}>
        <ActivityIndicator />
      </View>
    );
  }
  if (a === null) {
    return (
      <View style={s.center}>
        <Text style={s.empty}>Bu küpe numarasıyla kayıt yok.</Text>
      </View>
    );
  }

  const edit = (field: FieldKey) => router.push({ pathname: '/edit/[id]', params: { id: a.id, field } });
  const female = a.sex === 'F';
  const expected = female && a.mating_date ? addDays(a.mating_date, GESTATION_DAYS) : null;
  const age = formatAge(a.birth_date);
  const overdue = vaccines.filter((v) => v.next_due && !v.done_next && dueTone(v.next_due).color === C.red).length;

  const remove = () =>
    Alert.alert(`${a.tag} silinsin mi?`, 'Aşı ve doğum kayıtları da silinir. Geri alınamaz.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          await deleteAnimal(db, a.id);
          router.back();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 16, paddingBottom: insets.bottom + 32 }}>
        {banner && (
          <Animated.View entering={FadeInDown.duration(300)} exiting={FadeOut} style={s.banner}>
            <Ionicons name="checkmark-circle" size={22} color={C.green} />
            <Text style={s.bannerText}>Kaydedildi</Text>
          </Animated.View>
        )}

        <Animated.View entering={FadeIn.duration(250)} style={{ gap: 10 }}>
          <Pressable onPress={() => edit('tag')}>
            <Text style={s.tag}>{a.tag}</Text>
          </Pressable>
          <View style={s.badges}>
            <Badge
              text={female ? 'Dişi' : 'Erkek'}
              color={female ? C.pink : C.blue}
              soft={female ? C.pinkSoft : C.blueSoft}
            />
            {age && <Badge text={age} color={C.sub} soft={C.line} />}
            {a.status !== 'active' && <Badge text={STATUS[a.status]} color={C.red} soft={C.redSoft} />}
            {overdue > 0 && <Badge text={`${overdue} gecikmiş aşı`} color={C.red} soft={C.redSoft} />}
          </View>
        </Animated.View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <BigButton
            title="Aşı ekle"
            icon="medkit"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/vaccine/[id]', params: { id: a.id } })}
          />
          {female && (
            <BigButton
              title="Doğum ekle"
              icon="heart"
              kind="secondary"
              style={{ flex: 1 }}
              onPress={() => router.push({ pathname: '/birth/[id]', params: { id: a.id } })}
            />
          )}
        </View>

        {/* Info: each row opens that one question */}
        <View style={s.card}>
          <InfoRow label="Cinsiyet" value={female ? 'Dişi' : 'Erkek'} onPress={() => edit('sex')} />
          <InfoRow
            label="Doğum tarihi"
            value={a.birth_date ? formatDate(a.birth_date) : null}
            sub={age ?? undefined}
            onPress={() => edit('birth_date')}
          />
          {female && (
            <InfoRow
              label="Katım tarihi"
              value={a.mating_date ? formatDate(a.mating_date) : null}
              sub={expected ? `Tahmini doğum ${formatDate(expected)}` : undefined}
              onPress={() => edit('mating_date')}
            />
          )}
          <InfoRow label="Irk" value={a.breed} onPress={() => edit('breed')} />
          <InfoRow label="Anne küpe no" value={a.mother_tag} onPress={() => edit('mother_tag')} />
          <InfoRow label="Not" value={a.notes} onPress={() => edit('notes')} />
          <InfoRow label="Durum" value={STATUS[a.status]} onPress={() => edit('status')} last />
        </View>

        {/* Vaccines, coloured by how close the next dose is */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Aşılar</Text>
          {vaccines.length === 0 ? (
            <Text style={s.empty}>Henüz aşı kaydı yok</Text>
          ) : (
            vaccines.map((v, i) => {
              const pending = !!v.next_due && !v.done_next;
              const tone = pending ? dueTone(v.next_due!) : DONE_TONE;
              return (
                <Pressable
                  key={v.id}
                  onLongPress={() =>
                    confirmDelete(`${v.name} kaydı silinsin mi?`, async () => {
                      await deleteVaccine(db, v.id);
                      load();
                    })
                  }
                  style={({ pressed }) => [s.vRow, i > 0 && s.sep, pressed && { opacity: 0.6 }]}
                >
                  <View style={[s.stripe, { backgroundColor: tone.color }]} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.rowTitle}>{v.name}</Text>
                    <Text style={s.rowSub}>Yapıldı: {formatDate(v.date)}</Text>
                  </View>
                  {pending ? (
                    <View style={[s.due, { backgroundColor: tone.soft }]}>
                      <Text style={[s.dueTop, { color: tone.color }]}>{formatDue(v.next_due!)}</Text>
                      <Text style={[s.dueSub, { color: tone.color }]}>{formatDate(v.next_due)}</Text>
                    </View>
                  ) : (
                    <Text style={s.doneText}>{v.done_next ? 'Tekrarı yapıldı' : 'Tek doz'}</Text>
                  )}
                </Pressable>
              );
            })
          )}
        </View>

        {female && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Doğumlar</Text>
            {births.length === 0 ? (
              <Text style={s.empty}>Henüz doğum kaydı yok</Text>
            ) : (
              births.map((b, i) => (
                <Pressable
                  key={b.id}
                  onLongPress={() =>
                    confirmDelete('Doğum kaydı silinsin mi?', async () => {
                      await deleteBirth(db, b.id);
                      load();
                    })
                  }
                  style={({ pressed }) => [s.vRow, i > 0 && s.sep, pressed && { opacity: 0.6 }]}
                >
                  <View style={[s.stripe, { backgroundColor: C.pink }]} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.rowTitle}>{formatDate(b.date)}</Text>
                    {b.notes ? <Text style={s.rowSub}>{b.notes}</Text> : null}
                  </View>
                  <Badge text={`${b.count} kuzu`} color={C.pink} soft={C.pinkSoft} />
                </Pressable>
              ))
            )}
          </View>
        )}

        <Text style={s.tip}>Bir aşı ya da doğum kaydını silmek için üzerine basılı tutun.</Text>
        <BigButton title="Hayvanı sil" kind="danger" icon="trash-outline" onPress={remove} />
      </ScrollView>
    </>
  );
}

function InfoRow({
  label,
  value,
  sub,
  onPress,
  last,
}: {
  label: string;
  value: string | null;
  sub?: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.info, !last && s.infoSep, pressed && { backgroundColor: C.bg }]}>
      <Text style={s.infoLabel}>{label}</Text>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        <Text style={[s.infoValue, !value && { color: C.green, fontWeight: '700' }]} numberOfLines={2}>
          {value ?? 'Ekle'}
        </Text>
        {sub ? <Text style={s.infoSub}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={C.sub} />
    </Pressable>
  );
}

function confirmDelete(title: string, onYes: () => void) {
  Alert.alert(title, undefined, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Sil', style: 'destructive', onPress: onYes },
  ]);
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.greenSoft,
    borderRadius: R.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bannerText: { fontSize: 16, fontWeight: '700', color: C.green },
  tag: { fontSize: 52, fontWeight: '900', color: C.text, letterSpacing: 1, fontVariant: ['tabular-nums'] },
  badges: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  card: {
    backgroundColor: C.card,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 16,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  cardTitle: { fontSize: 19, fontWeight: '800', color: C.text, paddingTop: 10, paddingBottom: 6 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 10 },
  infoSep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  infoLabel: { fontSize: 16, color: C.sub, fontWeight: '600' },
  infoValue: { fontSize: 17, color: C.text, fontWeight: '600', textAlign: 'right' },
  infoSub: { fontSize: 13, color: C.green, fontWeight: '600', marginTop: 2 },
  vRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  stripe: { width: 5, alignSelf: 'stretch', borderRadius: 3 },
  rowTitle: { fontSize: 17, fontWeight: '700', color: C.text },
  rowSub: { fontSize: 14, color: C.sub },
  due: { borderRadius: R.sm, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'flex-end' },
  dueTop: { fontSize: 15, fontWeight: '800' },
  dueSub: { fontSize: 12, fontWeight: '600', opacity: 0.85 },
  doneText: { fontSize: 14, color: C.sub, fontWeight: '600' },
  empty: { color: C.sub, fontSize: 15, paddingVertical: 10 },
  tip: { fontSize: 13, color: C.sub, textAlign: 'center' },
});
