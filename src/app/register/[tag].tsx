import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { BigButton, BigInput, Wizard, type StepDef } from '../../components/Wizard';
import { breedNames, getAnimalByTag, listEwes, saveAnimal, type AnimalInput, type Ewe } from '../../lib/db';
import { fieldStep } from '../../lib/fieldSteps';
import { useI18n } from '../../lib/i18n';
import { IconChip } from '../../components/ui';
import { makeStyles, R, T, useTheme } from '../../lib/theme';

const draft = (tag: string): AnimalInput => ({
  tag,
  sex: 'F',
  breed: null,
  birth_date: null,
  mother_tag: null,
  mating_date: null,
  status: 'active',
  notes: null,
});

const clean = (s: string | null) => s?.trim() || null;

export default function RegisterScreen() {
  const db = useSQLiteContext();
  const { t } = useI18n();
  // field steps take their colours from the theme, so re-render on a switch
  const { colors: c } = useTheme();
  const s = useStyles();
  // edit=1: opened from "Elle gir", starts at typing the number
  const params = useLocalSearchParams<{ tag: string; edit?: string }>();
  const manual = params.edit === '1';

  const [d, setD] = useState<AnimalInput>(() => draft(manual ? '' : String(params.tag)));
  const [known, setKnown] = useState<boolean | null>(null);
  const [editingTag, setEditingTag] = useState(manual);
  const [breeds, setBreeds] = useState<string[]>([]);
  const [ewes, setEwes] = useState<Ewe[]>([]);
  // current right away, so "Atla" followed by save sees the cleared value
  const latest = useRef(d);
  const set = (patch: Partial<AnimalInput>) => {
    latest.current = { ...latest.current, ...patch };
    setD(latest.current);
  };

  const openExisting = (tag: string) => router.replace({ pathname: '/animal/[tag]', params: { tag } });

  useEffect(() => {
    breedNames(db).then(setBreeds);
    listEwes(db).then(setEwes);
    if (d.tag) getAnimalByTag(db, d.tag).then((a) => setKnown(!!a));
    // only on mount; tag edits are checked when confirmed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirm: StepDef = {
    key: 'confirm',
    title: manual && editingTag
      ? t('common.tagNumber')
      : editingTag
        ? t('register.fixTitle')
        : t('register.confirmTitle'),
    hint: editingTag ? t('register.hint') : undefined,
    render: () =>
      editingTag ? (
        <BigInput
          value={d.tag}
          onChangeText={(v) => set({ tag: v.replace(/\s+/g, '').toUpperCase() })}
          keyboardType="number-pad"
          style={{ ...T.displayMedium, textAlign: 'center', minHeight: 96, fontVariant: ['tabular-nums'] }}
        />
      ) : (
        <Animated.View entering={ZoomIn.duration(260)} style={s.tagCard}>
          <IconChip icon="pricetag" accent={known ? c.green : c.amber} size={56} />
          <Text style={s.tag} adjustsFontSizeToFit numberOfLines={1}>
            {d.tag}
          </Text>
          {known !== null && (
            <Animated.View
              entering={FadeIn.delay(150)}
              style={[s.pill, { backgroundColor: (known ? c.green : c.amber).container }]}
            >
              <Text style={[s.pillText, { color: (known ? c.green : c.amber).on }]}>
                {known ? t('register.known') : t('register.new')}
              </Text>
            </Animated.View>
          )}
        </Animated.View>
      ),
    footer: ({ next }) => (
      <View style={{ gap: 10 }}>
        <BigButton
          title={editingTag ? t('register.ok') : t('register.correct')}
          icon="checkmark"
          disabled={!d.tag}
          onPress={async () => {
            const a = await getAnimalByTag(db, d.tag);
            if (a) return openExisting(a.tag);
            setKnown(false);
            setEditingTag(false);
            next();
          }}
        />
        {!editingTag && (
          <BigButton title={t('register.edit')} kind="secondary" icon="create-outline" onPress={() => setEditingTag(true)} />
        )}
      </View>
    ),
  };

  const steps: StepDef[] = [
    confirm,
    fieldStep('sex', d, set),
    fieldStep('birth_date', d, set),
    ...(d.sex === 'F' ? [fieldStep('mating_date', d, set)] : []),
    fieldStep('breed', d, set, { breeds }),
    fieldStep('mother_tag', d, set, { ewes }),
    fieldStep('notes', d, set),
  ];

  const finish = async () => {
    const d = latest.current;
    const tag = d.tag.replace(/\s+/g, '').toUpperCase();
    try {
      await saveAnimal(db, {
        ...d,
        tag,
        breed: clean(d.breed),
        mother_tag: clean(d.mother_tag),
        notes: clean(d.notes),
        mating_date: d.sex === 'F' ? d.mating_date : null,
      });
    } catch (e) {
      // registered meanwhile (e.g. typed an existing number): just open it
      if (String(e).includes('UNIQUE')) return openExisting(tag);
      throw e;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace({ pathname: '/animal/[tag]', params: { tag, saved: '1' } });
  };

  return <Wizard steps={steps} onFinish={finish} onExit={() => router.back()} />;
}

const useStyles = makeStyles((c) => ({
  tagCard: {
    backgroundColor: c.card,
    borderRadius: R.xxl,
    borderWidth: 1,
    borderColor: c.cardBorder,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 12,
  },
  tag: { ...T.displayLarge, fontWeight: '900', color: c.text, letterSpacing: 2, fontVariant: ['tabular-nums'] },
  pill: { borderRadius: R.full, paddingHorizontal: 16, paddingVertical: 8 },
  pillText: { ...T.titleMedium, fontWeight: '800' },
}));
