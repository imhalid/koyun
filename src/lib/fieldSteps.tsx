import { Text } from 'react-native';
import { BigButton, BigChoice, BigInput, Chips, DateContinue, DateStepBody, type StepDef } from '../components/Wizard';
import { addDays, GESTATION_DAYS, todayISO, type AnimalInput } from './db';
import { formatDate } from './format';
import { C } from './theme';

/**
 * One step per animal field. The register flow strings several together; the
 * detail screen opens a single one to change that field.
 */
export type FieldKey = 'tag' | 'sex' | 'birth_date' | 'mating_date' | 'breed' | 'mother_tag' | 'notes' | 'status';

export const COMMON_BREEDS = ['Merinos', 'Akkaraman', 'Morkaraman', 'İvesi', 'Kıvırcık', 'Sakız', 'Karayaka', 'Romanov'];

type Set = (patch: Partial<AnimalInput>) => void;

const ago = (days: number) => addDays(todayISO(), -days);

export function fieldStep(
  field: FieldKey,
  d: AnimalInput,
  set: Set,
  opts: { breeds?: string[]; editing?: boolean } = {},
): StepDef {
  const skip = !opts.editing;
  switch (field) {
    case 'sex':
      return {
        key: 'sex',
        title: 'Dişi mi, erkek mi?',
        render: ({ next }) => (
          <BigChoice
            value={opts.editing ? d.sex : null}
            onPick={(sex) => {
              set({ sex });
              next();
            }}
            options={[
              { value: 'F', label: 'Dişi', icon: 'female', color: C.pink, soft: C.pinkSoft },
              { value: 'M', label: 'Erkek', icon: 'male', color: C.blue, soft: C.blueSoft },
            ]}
          />
        ),
      };

    case 'birth_date':
      return {
        key: 'birth_date',
        title: 'Doğum tarihi',
        hint: 'Tam bilmiyorsanız yaklaşık yaşı seçin.',
        skip,
        render: ({ next }) => (
          <DateStepBody
            value={d.birth_date}
            max={todayISO()}
            quick={[
              { label: 'Bugün', iso: todayISO() },
              { label: '~6 ay', iso: ago(182) },
              { label: '~1 yaş', iso: ago(365) },
              { label: '~2 yaş', iso: ago(730) },
              { label: '~3 yaş', iso: ago(1095) },
              { label: '~4 yaş', iso: ago(1461) },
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
        title: 'Koça verildiği tarih',
        hint: 'Girerseniz tahmini doğum tarihi Yaklaşan listesine eklenir.',
        skip,
        render: ({ next }) => (
          <>
            <DateStepBody
              value={d.mating_date}
              max={todayISO()}
              quick={[
                { label: 'Bugün', iso: todayISO() },
                { label: 'Dün', iso: ago(1) },
                { label: '1 hafta önce', iso: ago(7) },
                { label: '1 ay önce', iso: ago(30) },
              ]}
              onChange={(iso, advance) => {
                set({ mating_date: iso });
                if (advance) setTimeout(next, 150);
              }}
            />
            {expected && (
              <Text style={{ fontSize: 17, fontWeight: '700', color: C.green, textAlign: 'center' }}>
                Tahmini doğum: {formatDate(expected)}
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
        title: 'Irkı',
        skip,
        onSkip: () => set({ breed: null }),
        render: () => (
          <>
            <BigInput
              value={d.breed ?? ''}
              onChangeText={(v) => set({ breed: v })}
              placeholder="Irk yazın"
              autoFocus={false}
              autoCapitalize="words"
            />
            <Chips
              items={[...(opts.breeds ?? []), ...COMMON_BREEDS.filter((b) => !opts.breeds?.includes(b))].slice(0, 10)}
              value={d.breed ?? undefined}
              onPick={(breed) => set({ breed })}
            />
          </>
        ),
        footer: ({ next }) => <BigButton title="Devam" disabled={!d.breed?.trim()} onPress={next} />,
      };

    case 'mother_tag':
      return {
        key: 'mother_tag',
        title: 'Annesinin küpe numarası',
        skip,
        onSkip: () => set({ mother_tag: null }),
        render: ({ next }) => (
          <BigInput
            value={d.mother_tag ?? ''}
            onChangeText={(v) => set({ mother_tag: v })}
            placeholder="ör. 1234"
            keyboardType="number-pad"
            returnKeyType="next"
            onSubmitEditing={() => d.mother_tag?.trim() && next()}
            style={{ fontSize: 34, textAlign: 'center', fontVariant: ['tabular-nums'] }}
          />
        ),
        footer: ({ next }) => <BigButton title="Devam" disabled={!d.mother_tag?.trim()} onPress={next} />,
      };

    case 'notes':
      return {
        key: 'notes',
        title: 'Not',
        hint: 'Hastalık, özellik, nereden alındığı…',
        skip,
        onSkip: () => set({ notes: null }),
        render: () => (
          <BigInput
            value={d.notes ?? ''}
            onChangeText={(v) => set({ notes: v })}
            placeholder="Not yazın"
            multiline
            style={{ minHeight: 140, fontSize: 19, fontWeight: '500', paddingTop: 16, textAlignVertical: 'top' }}
          />
        ),
        footer: ({ next }) => (
          <BigButton title={opts.editing ? 'Kaydet' : 'Bitir ve kaydet'} disabled={!d.notes?.trim()} onPress={next} />
        ),
      };

    case 'status':
      return {
        key: 'status',
        title: 'Durumu',
        render: ({ next }) => (
          <BigChoice
            value={d.status}
            onPick={(status) => {
              set({ status });
              next();
            }}
            options={[
              { value: 'active', label: 'Sürüde', icon: 'checkmark-circle-outline' },
              { value: 'sold', label: 'Satıldı', icon: 'cash-outline', color: C.amber, soft: C.amberSoft },
              { value: 'dead', label: 'Öldü', icon: 'close-circle-outline', color: C.red, soft: C.redSoft },
            ]}
          />
        ),
      };

    case 'tag':
      return {
        key: 'tag',
        title: 'Küpe numarası',
        render: ({ next }) => (
          <BigInput
            value={d.tag}
            onChangeText={(v) => set({ tag: v.replace(/\s+/g, '').toUpperCase() })}
            keyboardType="number-pad"
            onSubmitEditing={() => d.tag && next()}
            style={{ fontSize: 40, textAlign: 'center', fontVariant: ['tabular-nums'] }}
          />
        ),
        footer: ({ next }) => <BigButton title="Kaydet" disabled={!d.tag} onPress={next} />,
      };
  }
}
