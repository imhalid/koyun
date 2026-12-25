import { Text } from 'react-native';
import { BigButton, BigChoice, BigInput, Chips, DateContinue, DateStepBody, type StepDef } from '../components/Wizard';
import { addDays, addMonths, GESTATION_DAYS, todayISO, type AnimalInput } from './db';
import { formatDate } from './format';
import { list, t } from './i18n';
import { T, palette, type Accent } from './theme';

/**
 * One step per animal field. The register flow strings several together; the
 * detail screen opens a single one to change that field.
 */
export type FieldKey = 'tag' | 'sex' | 'birth_date' | 'mating_date' | 'breed' | 'mother_tag' | 'notes' | 'status';

/** Suggested breeds for the current language (local breeds differ by country). */
export const commonBreeds = () => list('field.breeds');

type Set = (patch: Partial<AnimalInput>) => void;

const ago = (days: number) => addDays(todayISO(), -days);
const monthsAgo = (months: number) => addMonths(todayISO(), -months);

/** Choice colours from an accent of the current scheme. */
const tint = (a: Accent) => ({ color: a.solid, soft: a.container, on: a.on });

export function fieldStep(
  field: FieldKey,
  d: AnimalInput,
  set: Set,
  opts: { breeds?: string[]; editing?: boolean } = {},
): StepDef {
  const skip = !opts.editing;
  const C = palette();
  switch (field) {
    case 'sex':
      return {
        key: 'sex',
        title: t('field.sexTitle'),
        render: ({ next }) => (
          <BigChoice
            value={opts.editing ? d.sex : null}
            onPick={(sex) => {
              set({ sex });
              next();
            }}
            options={[
              { value: 'F', label: t('common.female'), icon: 'female', ...tint(C.pink) },
              { value: 'M', label: t('common.male'), icon: 'male', ...tint(C.blue) },
            ]}
          />
        ),
      };

    case 'birth_date':
      return {
        key: 'birth_date',
        title: t('field.birthTitle'),
        hint: t('field.birthHint'),
        skip,
        render: ({ next }) => (
          <DateStepBody
            value={d.birth_date}
            max={todayISO()}
            quick={[
              { label: t('common.today'), iso: todayISO() },
              { label: `~${t('age.months', { count: 6 })}`, iso: monthsAgo(6) },
              { label: `~${t('age.years', { count: 1 })}`, iso: monthsAgo(12) },
              { label: `~${t('age.years', { count: 2 })}`, iso: monthsAgo(24) },
              { label: `~${t('age.years', { count: 3 })}`, iso: monthsAgo(36) },
              { label: `~${t('age.years', { count: 4 })}`, iso: monthsAgo(48) },
            ]}
            onChange={(iso, advance) => {
              set({ birth_date: iso });
              if (advance) setTimeout(next, 150);
            }}
          />
        ),
        footer: ({ next }) => <DateContinue value={d.birth_date} onPress={next} />,
      };

    case 'mating_date': {
      const expected = d.mating_date ? addDays(d.mating_date, GESTATION_DAYS) : null;
      return {
        key: 'mating_date',
        title: t('field.matingTitle'),
        hint: t('field.matingHint'),
        skip,
        render: ({ next }) => (
          <>
            <DateStepBody
              value={d.mating_date}
              max={todayISO()}
              quick={[
                { label: t('common.today'), iso: todayISO() },
                { label: t('common.yesterday'), iso: ago(1) },
                { label: t('common.weekAgo'), iso: ago(7) },
                { label: t('common.monthAgo'), iso: ago(30) },
              ]}
              onChange={(iso, advance) => {
                set({ mating_date: iso });
                if (advance) setTimeout(next, 150);
              }}
            />
            {expected && (
              <Text style={{ ...T.titleMedium, fontWeight: '700', color: C.primary, textAlign: 'center' }}>
                {t('field.expected', { date: formatDate(expected) })}
              </Text>
            )}
          </>
        ),
        footer: ({ next }) => <DateContinue value={d.mating_date} onPress={next} />,
      };
    }

    case 'breed':
      return {
        key: 'breed',
        title: t('field.breedTitle'),
        skip,
        onSkip: () => set({ breed: null }),
        render: () => (
          <>
            <BigInput
              value={d.breed ?? ''}
              onChangeText={(v) => set({ breed: v })}
              placeholder={t('field.breedPlaceholder')}
              autoFocus={false}
              autoCapitalize="words"
            />
            <Chips
              items={[...(opts.breeds ?? []), ...commonBreeds().filter((b) => !opts.breeds?.includes(b))].slice(0, 10)}
              value={d.breed ?? undefined}
              onPick={(breed) => set({ breed })}
            />
          </>
        ),
        footer: ({ next }) => <BigButton title={t('common.continue')} disabled={!d.breed?.trim()} onPress={next} />,
      };

    case 'mother_tag':
      return {
        key: 'mother_tag',
        title: t('field.motherTitle'),
        skip,
        onSkip: () => set({ mother_tag: null }),
        render: ({ next }) => (
          <BigInput
            value={d.mother_tag ?? ''}
            onChangeText={(v) => set({ mother_tag: v })}
            placeholder={t('field.motherPlaceholder')}
            keyboardType="number-pad"
            returnKeyType="next"
            onSubmitEditing={() => d.mother_tag?.trim() && next()}
            style={{ ...T.displaySmall, fontWeight: '400', textAlign: 'center', fontVariant: ['tabular-nums'] }}
          />
        ),
        footer: ({ next }) => <BigButton title={t('common.continue')} disabled={!d.mother_tag?.trim()} onPress={next} />,
      };

    case 'notes':
      return {
        key: 'notes',
        title: t('common.note'),
        hint: t('field.notesHint'),
        skip,
        onSkip: () => set({ notes: null }),
        render: () => (
          <BigInput
            value={d.notes ?? ''}
            onChangeText={(v) => set({ notes: v })}
            placeholder={t('common.notePlaceholder')}
            multiline
            style={{ minHeight: 140, ...T.titleLarge, fontWeight: '500', paddingTop: 16, textAlignVertical: 'top' }}
          />
        ),
        footer: ({ next }) => (
          <BigButton title={opts.editing ? t('common.save') : t('field.finishSave')} disabled={!d.notes?.trim()} onPress={next} />
        ),
      };

    case 'status':
      return {
        key: 'status',
        title: t('field.statusTitle'),
        render: ({ next }) => (
          <BigChoice
            value={d.status}
            onPick={(status) => {
              set({ status });
              next();
            }}
            options={[
              { value: 'active', label: t('status.active'), icon: 'checkmark-circle-outline' },
              { value: 'sold', label: t('status.sold'), icon: 'cash-outline', ...tint(C.amber) },
              { value: 'dead', label: t('status.dead'), icon: 'close-circle-outline', ...tint(C.red) },
            ]}
          />
        ),
      };

    case 'tag':
      return {
        key: 'tag',
        title: t('common.tagNumber'),
        render: ({ next }) => (
          <BigInput
            value={d.tag}
            onChangeText={(v) => set({ tag: v.replace(/\s+/g, '').toUpperCase() })}
            keyboardType="number-pad"
            onSubmitEditing={() => d.tag && next()}
            style={{ ...T.displayMedium, fontWeight: '400', textAlign: 'center', fontVariant: ['tabular-nums'] }}
          />
        ),
        footer: ({ next }) => <BigButton title={t('common.save')} disabled={!d.tag} onPress={next} />,
      };
  }
}
