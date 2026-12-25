import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import {
  BigButton,
  BigChoice,
  BigInput,
  DateContinue,
  DateStepBody,
  Wizard,
  type StepDef,
} from '../../components/Wizard';
import { addDays, addVaccine, todayISO, vaccineNames } from '../../lib/db';
import { formatDate } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { T } from '../../lib/theme';

const REPEATS = [
  { value: '30', label: 'vaccine.in1m', days: 30 },
  { value: '90', label: 'vaccine.in3m', days: 90 },
  { value: '180', label: 'vaccine.in6m', days: 180 },
  { value: '365', label: 'vaccine.in1y', days: 365 },
] as const;

/** `typed`: what is in the text field; empty when a listed name was picked */
type V = { name: string; typed: string; date: string; next_due: string | null; repeat: string | null };

export default function AddVaccineScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, list } = useI18n();
  // Common names in the picked language. A name is saved exactly as shown, so
  // records keep the language they were entered in and show up as-is under
  // "recently used" after a language switch.
  const COMMON = list('vaccine.common');
  const [used, setUsed] = useState<string[]>([]);
  const names = [...used, ...COMMON.filter((c) => !used.includes(c))].slice(0, 10);
  const [v, setV] = useState<V>({ name: '', typed: '', date: todayISO(), next_due: null, repeat: null });
  const latest = useRef(v);
  const set = (patch: Partial<V>) => {
    latest.current = { ...latest.current, ...patch };
    setV(latest.current);
  };

  useEffect(() => {
    vaccineNames(db).then((rows) => setUsed(rows.map((r) => r.name)));
  }, [db]);

  const steps: StepDef[] = [
    {
      key: 'name',
      title: t('vaccine.whichTitle'),
      render: ({ next }) => (
        <>
          <BigChoice
            columns={2}
            options={names.map((n) => ({ value: n, label: n }))}
            onPick={(name) => {
              set({ name, typed: '' });
              next();
            }}
          />
          <BigInput
            value={v.typed}
            onChangeText={(typed) => set({ name: typed, typed })}
            placeholder={t('vaccine.otherPlaceholder')}
            autoFocus={false}
            style={{ ...T.titleLarge, fontWeight: '400', marginTop: 8 }}
          />
        </>
      ),
      footer: ({ next }) =>
        v.typed.trim() ? <BigButton title={t('common.continue')} onPress={next} /> : null,
    },
    {
      key: 'date',
      title: t('vaccine.whenTitle'),
      hint: v.name,
      render: ({ next }) => (
        <DateStepBody
          value={v.date}
          max={todayISO()}
          quick={[
            { label: t('common.today'), iso: todayISO() },
            { label: t('common.yesterday'), iso: addDays(todayISO(), -1) },
            { label: t('common.weekAgo'), iso: addDays(todayISO(), -7) },
          ]}
          onChange={(date, advance) => {
            set({ date });
            if (advance) setTimeout(next, 150);
          }}
        />
      ),
      footer: ({ next }) => <DateContinue value={v.date} onPress={next} />,
    },
    {
      key: 'repeat',
      title: t('vaccine.repeatTitle'),
      hint: t('vaccine.repeatHint'),
      render: ({ next, finish }) => (
        <BigChoice
          options={[
            ...REPEATS.map((r) => ({
              value: r.value,
              label: t(r.label),
              sub: formatDate(addDays(v.date, r.days)),
              icon: 'repeat' as const,
            })),
            { value: 'custom', label: t('vaccine.otherDate'), icon: 'calendar-outline' as const },
            { value: 'none', label: t('vaccine.noRepeat'), icon: 'close' as const },
          ]}
          onPick={(repeat) => {
            const r = REPEATS.find((x) => x.value === repeat);
            set({ repeat, next_due: r ? addDays(latest.current.date, r.days) : null });
            // only "other date" needs the calendar step after this one
            if (repeat === 'custom') next();
            else finish();
          }}
        />
      ),
    },
    {
      key: 'custom',
      title: t('vaccine.customTitle'),
      hint: v.name,
      render: () => (
        <DateStepBody
          value={v.next_due}
          min={addDays(v.date, 1)}
          quick={[]}
          onChange={(next_due) => set({ next_due })}
        />
      ),
      footer: ({ next }) => <DateContinue value={v.next_due} onPress={next} />,
    },
  ];

  const finish = async () => {
    const x = latest.current;
    await addVaccine(db, { animal_id: Number(id), name: x.name.trim(), date: x.date, next_due: x.next_due });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return <Wizard steps={steps} onFinish={finish} onExit={() => router.back()} />;
}
