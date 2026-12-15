import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccentBadge, Group, GroupItem, IconChip, SectionHeader } from '../../components/ui';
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
import { t as tNow, useI18n } from '../../lib/i18n';
import { makeStyles, R, T, useTheme } from '../../lib/theme';

const STATUS = { active: 'status.active', sold: 'status.sold', dead: 'status.dead' } as const;

export default function AnimalScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { colors: C } = useTheme();
  const s = useStyles();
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
        <ActivityIndicator color={C.primary} size="large" />
      </View>
    );
  }
  if (a === null) {
    return (
      <View style={s.center}>
        <Text style={s.empty}>{t('animal.notFound')}</Text>
      </View>
    );
  }

  const edit = (field: FieldKey) => router.push({ pathname: '/edit/[id]', params: { id: a.id, field } });
  const female = a.sex === 'F';
  const expected = female && a.mating_date ? addDays(a.mating_date, GESTATION_DAYS) : null;
  const age = formatAge(a.birth_date);
  const overdue = vaccines.filter((v) => v.next_due && !v.done_next && dueTone(v.next_due).color === C.red.solid).length;

  const remove = () =>
    Alert.alert(t('animal.deleteTitle', { tag: a.tag }), t('animal.deleteText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteAnimal(db, a.id);
          router.back();
        },
      },
    ]);

  const sexAccent = female ? C.pink : C.blue;
  const info: { key: string; label: string; value: string | null; sub?: string; field: FieldKey }[] = [
    { key: 'sex', label: t('animal.sex'), value: female ? t('common.female') : t('common.male'), field: 'sex' },
    {
      key: 'birth',
      label: t('animal.birthDate'),
      value: a.birth_date ? formatDate(a.birth_date) : null,
      sub: age ?? undefined,
      field: 'birth_date',
    },
    ...(female
      ? [
          {
            key: 'mating',
            label: t('animal.matingDate'),
            value: a.mating_date ? formatDate(a.mating_date) : null,
            sub: expected ? t('animal.expected', { date: formatDate(expected) }) : undefined,
            field: 'mating_date' as const,
          },
        ]
      : []),
    { key: 'breed', label: t('animal.breed'), value: a.breed, field: 'breed' },
    { key: 'mother', label: t('animal.motherTag'), value: a.mother_tag, field: 'mother_tag' },
    { key: 'notes', label: t('common.note'), value: a.notes, field: 'notes' },
    { key: 'status', label: t('animal.status'), value: t(STATUS[a.status]), field: 'status' },
  ];

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ScrollView
        style={{ backgroundColor: C.bg }}
        contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12, paddingBottom: insets.bottom + 32 }}
      >
        {banner && (
          <Animated.View entering={FadeInDown.duration(300)} exiting={FadeOut} style={s.banner}>
            <Ionicons name="checkmark-circle" size={22} color={C.onPrimaryContainer} />
            <Text style={s.bannerText}>{t('animal.saved')}</Text>
          </Animated.View>
        )}

        {/* Hero: tag number on a big rounded card; tap it to change the number */}
        <Animated.View entering={FadeIn.duration(250)}>
          <GroupItem index={0} count={1} onPress={() => edit('tag')} style={s.hero}>
            <View style={[s.heroBadge, { backgroundColor: sexAccent.container }]}>
              <Ionicons name={female ? 'female' : 'male'} size={34} color={sexAccent.on} />
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={s.tag} numberOfLines={1} adjustsFontSizeToFit>
                {a.tag}
              </Text>
              <View style={s.badges}>
                <AccentBadge text={female ? t('common.female') : t('common.male')} accent={sexAccent} />
                {age && <AccentBadge text={age} accent={C.neutral} />}
                {a.status !== 'active' && <AccentBadge text={t(STATUS[a.status])} accent={C.red} />}
                {overdue > 0 && <AccentBadge text={t('animal.overdueVaccines', { count: overdue })} accent={C.red} />}
              </View>
            </View>
          </GroupItem>
        </Animated.View>

        {/* Connected pair: outer corners round, inner ones tight */}
        <View style={{ flexDirection: 'row', gap: R.gap }}>
          <BigButton
            title={t('animal.addVaccine')}
            icon="medkit"
            shape={female ? 'start' : 'pill'}
            style={{ flex: 1, paddingHorizontal: 12 }}
            onPress={() => router.push({ pathname: '/vaccine/[id]', params: { id: a.id } })}
          />
          {female && (
            <BigButton
              title={t('animal.addBirth')}
              icon="heart"
              kind="secondary"
              shape="end"
              style={{ flex: 1, paddingHorizontal: 12 }}
              onPress={() => router.push({ pathname: '/birth/[id]', params: { id: a.id } })}
            />
          )}
        </View>

        {/* Info: each row opens that one question */}
        <Group style={{ marginTop: 8 }}>
          {info.map((row, i) => (
            <InfoRow
              key={row.key}
              index={i}
              count={info.length}
              label={row.label}
              value={row.value}
              sub={row.sub}
              onPress={() => edit(row.field)}
            />
          ))}
        </Group>

        {/* Vaccines, coloured by how close the next dose is */}
        <View>
          <SectionHeader title={t('animal.vaccines')} />
          <Group>
            {vaccines.length === 0 ? (
              <GroupItem index={0} count={1}>
                <Text style={s.empty}>{t('animal.noVaccines')}</Text>
              </GroupItem>
            ) : (
              vaccines.map((v, i) => {
                const pending = !!v.next_due && !v.done_next;
                const tone = pending ? dueTone(v.next_due!) : DONE_TONE;
                return (
                  <GroupItem
                    key={v.id}
                    index={i}
                    count={vaccines.length}
                    onLongPress={() =>
                      confirmDelete(t('animal.deleteVaccine', { name: v.name }), async () => {
                        await deleteVaccine(db, v.id);
                        load();
                      })
                    }
                  >
                    <IconChip icon="medkit" accent={{ solid: tone.color, container: tone.soft, on: tone.on }} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={s.rowTitle}>{v.name}</Text>
                      <Text style={s.rowSub}>{t('animal.doneOn', { date: formatDate(v.date) })}</Text>
                    </View>
                    {pending ? (
                      <View style={[s.due, { backgroundColor: tone.soft }]}>
                        <Text style={[s.dueTop, { color: tone.on }]}>{formatDue(v.next_due!)}</Text>
                        <Text style={[s.dueSub, { color: tone.on }]}>{formatDate(v.next_due)}</Text>
                      </View>
                    ) : (
                      <Text style={s.doneText}>{v.done_next ? t('animal.repeatDone') : t('animal.singleDose')}</Text>
                    )}
                  </GroupItem>
                );
              })
            )}
          </Group>
        </View>

        {female && (
          <View>
            <SectionHeader title={t('animal.births')} />
            <Group>
              {births.length === 0 ? (
                <GroupItem index={0} count={1}>
                  <Text style={s.empty}>{t('animal.noBirths')}</Text>
                </GroupItem>
              ) : (
                births.map((b, i) => (
                  <GroupItem
                    key={b.id}
                    index={i}
                    count={births.length}
                    onLongPress={() =>
                      confirmDelete(t('animal.deleteBirth'), async () => {
                        await deleteBirth(db, b.id);
                        load();
                      })
                    }
                  >
                    <IconChip icon="heart" accent={C.pink} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={s.rowTitle}>{formatDate(b.date)}</Text>
                      {b.notes ? <Text style={s.rowSub}>{b.notes}</Text> : null}
                    </View>
                    <AccentBadge text={t('herd.lambs', { count: b.count })} accent={C.pink} />
                  </GroupItem>
                ))
              )}
            </Group>
          </View>
        )}

        <Text style={s.tip}>{t('animal.tip')}</Text>
        <BigButton title={t('animal.delete')} kind="danger" icon="trash-outline" onPress={remove} />
      </ScrollView>
    </>
  );
}

function InfoRow({
  label,
  value,
  sub,
  onPress,
  index,
  count,
}: {
  label: string;
  value: string | null;
  sub?: string;
  onPress: () => void;
  index: number;
  count: number;
}) {
  const { t } = useI18n();
  const { colors: C } = useTheme();
  const s = useStyles();
  return (
    <GroupItem index={index} count={count} onPress={onPress} style={s.info}>
      <Text style={s.infoLabel}>{label}</Text>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        {value ? (
          <Text style={s.infoValue} numberOfLines={2}>
            {value}
          </Text>
        ) : (
          <View style={s.addPill}>
            <Ionicons name="add" size={16} color={C.onPrimaryContainer} />
            <Text style={s.addText}>{t('common.add')}</Text>
          </View>
        )}
        {sub ? <Text style={s.infoSub}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={C.outline} />
    </GroupItem>
  );
}

function confirmDelete(title: string, onYes: () => void) {
  Alert.alert(title, undefined, [
    { text: tNow('common.cancel'), style: 'cancel' },
    { text: tNow('common.delete'), style: 'destructive', onPress: onYes },
  ]);
}

const useStyles = makeStyles((c) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.primaryContainer,
    borderRadius: R.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  bannerText: { ...T.titleMedium, fontWeight: '700', color: c.onPrimaryContainer },
  hero: { paddingVertical: 20, paddingHorizontal: 20, gap: 16, alignItems: 'center' },
  heroBadge: {
    width: 72,
    height: 72,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  tag: { fontSize: 48, lineHeight: 56, fontWeight: '900', color: c.text, letterSpacing: 1, fontVariant: ['tabular-nums'] },
  badges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  info: { minHeight: 60, gap: 10 },
  infoLabel: { ...T.bodyLarge, color: c.sub, fontWeight: '600', flexShrink: 1, maxWidth: '50%' },
  infoValue: { fontSize: 17, lineHeight: 22, color: c.text, fontWeight: '700', textAlign: 'right' },
  infoSub: { ...T.bodySmall, fontSize: 13, color: c.primary, fontWeight: '700', marginTop: 2, textAlign: 'right' },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: c.primaryContainer,
    borderRadius: R.full,
    paddingLeft: 8,
    paddingRight: 12,
    paddingVertical: 4,
  },
  addText: { fontSize: 14, fontWeight: '800', color: c.onPrimaryContainer },
  rowTitle: { fontSize: 17, lineHeight: 22, fontWeight: '700', color: c.text },
  rowSub: { ...T.bodyMedium, color: c.sub },
  due: { borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 6, alignItems: 'flex-end' },
  dueTop: { fontSize: 15, fontWeight: '800' },
  dueSub: { fontSize: 12, fontWeight: '600', opacity: 0.85 },
  doneText: { ...T.labelLarge, color: c.sub, maxWidth: '35%', textAlign: 'right' },
  empty: { color: c.sub, fontSize: 15 },
  tip: { ...T.bodySmall, fontSize: 13, color: c.sub, textAlign: 'center', marginTop: 8 },
}));
