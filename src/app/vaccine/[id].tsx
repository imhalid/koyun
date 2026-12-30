import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { BigChoice, DateStepBody, PickOrType, Wizard, type StepDef } from '../../components/Wizard';
import { addDays, addVaccine, todayISO, vaccineNames } from '../../lib/db';
import { formatDate } from '../../lib/format';
import { useI18n } from '../../lib/i18n';

const REPEATS = [
  { value: '30', label: 'vaccine.in1m', days: 30 },
  { value: '90', label: 'vaccine.in3m', days: 90 },
  { value: '180', label: 'vaccine.in6m', days: 180 },
  { value: '365', label: 'vaccine.in1y', days: 365 },
] as const;

type V = { name: string; date: string; next_due: string | null; repeat: string | null };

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
  const [v, setV] = useState<V>({ name: '', date: todayISO(), next_due: null, repeat: null });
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
        <PickOrType
          items={names}
          value={v.name}
          placeholder={t('vaccine.otherPlaceholder')}
          onType={(name) => set({ name })}
          onPick={(name) => {
            set({ name });
            setTimeout(next, 150);
          }}
        />
      ),
      action: { ready: !!v.name.trim() },
    },
    {
      key: 'date',
      title: t('vaccine.whenTitle'),
      answer: `${v.name.trim()} · ${formatDate(v.date)}`,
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
      action: { ready: true },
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
      hint: v.name.trim(),
      answer: v.next_due && `${v.name.trim()} · ${formatDate(v.next_due)}`,
      render: () => (
        <DateStepBody
          value={v.next_due}
          min={addDays(v.date, 1)}
          quick={[]}
          onChange={(next_due) => set({ next_due })}
        />
      ),
      action: { ready: !!v.next_due },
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
