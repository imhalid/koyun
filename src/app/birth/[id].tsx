import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { BigButton, BigChoice, BigInput, DateContinue, DateStepBody, Wizard, type StepDef } from '../../components/Wizard';
import { addBirth, addDays, todayISO } from '../../lib/db';
import { useI18n } from '../../lib/i18n';
import { T } from '../../lib/theme';

type B = { date: string; count: number; notes: string };

export default function AddBirthScreen() {
  const db = useSQLiteContext();
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [b, setB] = useState<B>({ date: todayISO(), count: 1, notes: '' });
  const latest = useRef(b);
  const set = (patch: Partial<B>) => {
    latest.current = { ...latest.current, ...patch };
    setB(latest.current);
  };

  const steps: StepDef[] = [
    {
      key: 'date',
      title: t('birth.whenTitle'),
      render: ({ next }) => (
        <DateStepBody
          value={b.date}
          max={todayISO()}
          quick={[
            { label: t('common.today'), iso: todayISO() },
            { label: t('common.yesterday'), iso: addDays(todayISO(), -1) },
            { label: t('common.daysAgo', { count: 2 }), iso: addDays(todayISO(), -2) },
          ]}
          onChange={(date, advance) => {
            set({ date });
            if (advance) setTimeout(next, 150);
          }}
        />
      ),
      footer: ({ next }) => <DateContinue value={b.date} onPress={next} />,
    },
    {
      key: 'count',
      title: t('birth.countTitle'),
      render: ({ next }) => (
        <BigChoice
          columns={2}
          options={['1', '2', '3', '4'].map((n) => ({ value: n, label: n }))}
          onPick={(n) => {
            set({ count: Number(n) });
            next();
          }}
        />
      ),
    },
    {
      key: 'notes',
      title: t('common.note'),
      hint: t('birth.notesHint'),
      skip: true,
      onSkip: () => set({ notes: '' }),
      render: () => (
        <BigInput
          value={b.notes}
          onChangeText={(notes) => set({ notes })}
          placeholder={t('common.notePlaceholder')}
          multiline
          style={{ minHeight: 120, ...T.titleLarge, fontWeight: '500', paddingTop: 16, textAlignVertical: 'top' }}
        />
      ),
      footer: ({ next }) => <BigButton title={t('common.save')} disabled={!b.notes.trim()} onPress={next} />,
    },
  ];

  const finish = async () => {
    const x = latest.current;
    await addBirth(db, { animal_id: Number(id), date: x.date, count: x.count, notes: x.notes.trim() || null });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return <Wizard steps={steps} onFinish={finish} onExit={() => router.back()} />;
}
