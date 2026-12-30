import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { Wizard } from '../../components/Wizard';
import { breedNames, getAnimalById, listEwes, saveAnimal, type AnimalInput, type Ewe } from '../../lib/db';
import { fieldStep, type FieldKey } from '../../lib/fieldSteps';
import { useI18n } from '../../lib/i18n';
import { useTheme } from '../../lib/theme';

/** Changes one field of an animal, with the same screen the register flow uses. */
export default function EditFieldScreen() {
  const db = useSQLiteContext();
  const { t } = useI18n();
  const { colors: c } = useTheme();
  const { id, field } = useLocalSearchParams<{ id: string; field: FieldKey }>();
  const [d, setD] = useState<AnimalInput | null>(null);
  const [breeds, setBreeds] = useState<string[]>([]);
  const [ewes, setEwes] = useState<Ewe[]>([]);
  // mirror of `d` that is current right away, so a save straight after a change sees it
  const latest = useRef<AnimalInput | null>(null);

  useEffect(() => {
    Promise.all([getAnimalById(db, Number(id)), breedNames(db), listEwes(db)]).then(([a, breeds, ewes]) => {
      if (!a) return router.back();
      setBreeds(breeds);
      setEwes(ewes);
      const { id: _i, created_at: _c, ...rest } = a;
      latest.current = rest;
      setD(rest);
    });
  }, [db, id]);

  if (!d) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  const draftNow = d;

  const set = (patch: Partial<AnimalInput>) => {
    latest.current = { ...(latest.current ?? d), ...patch };
    setD(latest.current);
  };
  const base = fieldStep(field, d, set, { breeds, ewes, editing: true });
  const step = { ...base, action: base.action && { ...base.action, title: t('common.save') } };

  const finish = async () => {
    const d = latest.current ?? draftNow;
    try {
      await saveAnimal(
        db,
        {
          ...d,
          breed: d.breed?.trim() || null,
          mother_tag: d.mother_tag?.trim() || null,
          notes: d.notes?.trim() || null,
          mating_date: d.sex === 'F' ? d.mating_date : null,
        },
        Number(id),
      );
    } catch (e) {
      if (String(e).includes('UNIQUE')) {
        Alert.alert(t('edit.tagTaken'));
        return false;
      }
      throw e;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (field === 'tag') router.dismissTo({ pathname: '/animal/[tag]', params: { tag: d.tag } });
    else router.back();
  };

  // editing a date: allow clearing it with the button at the bottom
  const clearable = field === 'birth_date' || field === 'mating_date' || field === 'breed' || field === 'mother_tag' || field === 'notes';
  const withClear = clearable
    ? {
        ...step,
        skip: true,
        skipLabel: t('edit.leaveEmpty'),
        onSkip: () => set({ [field]: null } as Partial<AnimalInput>),
      }
    : step;

  return <Wizard steps={[withClear]} onFinish={finish} onExit={() => router.back()} />;
}
