import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';
import type { Ewe } from '../lib/db';
import { formatAge } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { completeTag } from '../lib/tag';
import { makeStyles, T, useTheme } from '../lib/theme';
import { Group, GroupItem, IconChip } from './ui';
import { BigInput } from './Wizard';

/** Few enough to stay above the keyboard. */
const MAX_SHOWN = 5;

/** The mother's tag number, completed from the ewes in the records while typing. */
export function MotherPicker({
  value,
  ewes,
  onType,
  onPick,
  onSubmit,
}: {
  value: string;
  ewes: Ewe[];
  onType: (tag: string) => void;
  onPick: (tag: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useI18n();
  const { colors: c } = useTheme();
  const s = useStyles();
  const found = completeTag(value, ewes, MAX_SHOWN);

  return (
    <>
      <BigInput
        value={value}
        onChangeText={(v) => onType(v.replace(/\s+/g, '').toUpperCase())}
        placeholder={t('field.motherPlaceholder')}
        keyboardType="number-pad"
        returnKeyType="next"
        onSubmitEditing={onSubmit}
        style={{ ...T.displaySmall, fontWeight: '400', textAlign: 'center', fontVariant: ['tabular-nums'] }}
      />
      {found.length > 0 ? (
        <Group>
          {found.map((e, i) => {
            const at = e.tag.endsWith(value) ? e.tag.length - value.length : e.tag.indexOf(value);
            const on = e.tag === value;
            return (
              <GroupItem key={e.tag} index={i} count={found.length} selected={on} onPress={() => onPick(e.tag)}>
                <IconChip icon="female" accent={c.pink} />
                <View style={{ flex: 1 }}>
                  <Text style={s.tag} numberOfLines={1}>
                    {e.tag.slice(0, at)}
                    <Text style={s.match}>{value}</Text>
                    {e.tag.slice(at + value.length)}
                  </Text>
                  <Text style={s.meta} numberOfLines={1}>
                    {[
                      e.status !== 'active' && t(e.status === 'sold' ? 'status.sold' : 'status.dead'),
                      formatAge(e.birth_date),
                      e.breed,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                {on && <Ionicons name="checkmark-circle" size={24} color={c.primary} />}
              </GroupItem>
            );
          })}
        </Group>
      ) : (
        value.length >= 3 && ewes.length > 0 && <Text style={s.none}>{t('field.motherUnknown')}</Text>
      )}
    </>
  );
}

const useStyles = makeStyles((c) => ({
  tag: { ...T.titleLarge, fontWeight: '600', color: c.sub, fontVariant: ['tabular-nums'] },
  match: { fontWeight: '900', color: c.text },
  meta: { ...T.bodyMedium, color: c.sub },
  none: { ...T.bodyLarge, color: c.sub, textAlign: 'center', paddingHorizontal: 12 },
}));
