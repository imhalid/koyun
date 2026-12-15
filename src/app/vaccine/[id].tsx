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

const COMMON = ['Şap', 'Çiçek', 'Enterotoksemi', 'Brusella', 'PPR', 'Mavi dil', 'İç parazit', 'Dış parazit'];

const REPEATS = [
  { value: '30', label: '1 ay sonra', days: 30 },
  { value: '90', label: '3 ay sonra', days: 90 },
  { value: '180', label: '6 ay sonra', days: 180 },
  { value: '365', label: '1 yıl sonra', days: 365 },
] as const;

type V = { name: string; date: string; next_due: string | null; repeat: string | null };

export default function AddVaccineScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [names, setNames] = useState<string[]>(COMMON);
  const [v, setV] = useState<V>({ name: '', date: todayISO(), next_due: null, repeat: null });
  const latest = useRef(v);
  const set = (patch: Partial<V>) => {
    latest.current = { ...latest.current, ...patch };
    setV(latest.current);
  };

  useEffect(() => {
    vaccineNames(db).then((rows) => {
      const used = rows.map((r) => r.name);
      setNames([...used, ...COMMON.filter((c) => !used.includes(c))].slice(0, 10));
    });
  }, [db]);

  const steps: StepDef[] = [
    {
      key: 'name',
      title: 'Hangi aşı?',
      render: ({ next }) => (
        <>
          <BigChoice
            columns={2}
            options={names.map((n) => ({ value: n, label: n }))}
            onPick={(name) => {
              set({ name });
              next();
            }}
          />
          <BigInput
            value={COMMON.includes(v.name) || names.includes(v.name) ? '' : v.name}
            onChangeText={(name) => set({ name })}
            placeholder="Başka bir aşı yazın"
            autoFocus={false}
            style={{ fontSize: 19, marginTop: 8 }}
          />
        </>
      ),
      footer: ({ next }) =>
        v.name.trim() && !names.includes(v.name) ? <BigButton title="Devam" onPress={next} /> : null,
    },
    {
      key: 'date',
      title: 'Ne zaman yapıldı?',
      hint: v.name,
      render: ({ next }) => (
        <DateStepBody
          value={v.date}
          max={todayISO()}
          quick={[
            { label: 'Bugün', iso: todayISO() },
            { label: 'Dün', iso: addDays(todayISO(), -1) },
            { label: '1 hafta önce', iso: addDays(todayISO(), -7) },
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
      title: 'Tekrarı ne zaman?',
      hint: 'Seçtiğiniz tarih Yaklaşan listesine eklenir.',
      render: ({ next, finish }) => (
        <BigChoice
          options={[
            ...REPEATS.map((r) => ({
              value: r.value,
              label: r.label,
              sub: formatDate(addDays(v.date, r.days)),
              icon: 'repeat' as const,
            })),
            { value: 'custom', label: 'Başka tarih', icon: 'calendar-outline' as const },
            { value: 'none', label: 'Tekrar yok', icon: 'close' as const },
          ]}
          onPick={(repeat) => {
            const r = REPEATS.find((x) => x.value === repeat);
            set({ repeat, next_due: r ? addDays(latest.current.date, r.days) : null });
            // only "Başka tarih" needs the calendar step after this one
            if (repeat === 'custom') next();
            else finish();
          }}
        />
      ),
    },
    {
      key: 'custom',
      title: 'Tekrar tarihi',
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
