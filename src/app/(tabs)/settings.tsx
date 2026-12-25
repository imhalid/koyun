import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { ScrollView, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { DataSettings } from '../../components/DataSettings';
import { Group, GroupItem, LargeTitle, Press, SectionHeader, useTabBarSpace } from '../../components/ui';
import { LANGS, useI18n } from '../../lib/i18n';
import { T, CONTENT, makeStyles, PALETTES, R, THEME_COLORS, useTheme, type ThemePref } from '../../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const THEMES: { pref: ThemePref; key: 'settings.theme.system' | 'settings.theme.light' | 'settings.theme.dark'; icon: IconName }[] = [
  { pref: 'system', key: 'settings.theme.system', icon: 'phone-portrait-outline' },
  { pref: 'light', key: 'settings.theme.light', icon: 'sunny-outline' },
  { pref: 'dark', key: 'settings.theme.dark', icon: 'moon-outline' },
];

/**
 * App settings. Appearance is a connected button group; language is a
 * segmented list. Every pick applies and is saved at once.
 */
export default function SettingsScreen() {
  const { lang, t, setLang } = useI18n();
  const { colors: c, pref, setPref, color, setColor, scheme } = useTheme();
  const s = useStyles();
  const bottom = useTabBarSpace();

  return (
    <View style={s.root}>
      <LargeTitle title={t('tabs.settings')} />
      <ScrollView contentContainerStyle={[s.list, { paddingBottom: bottom }]}>
        <SectionHeader title={t('settings.appearance')} />
        <View style={s.segments} accessibilityRole="radiogroup">
          {THEMES.map((th, i) => {
            const on = th.pref === pref;
            const outer = R.group;
            const inner = R.inner;
            const radius = on
              ? 28
              : {
                  tl: i === 0 ? outer : inner,
                  bl: i === 0 ? outer : inner,
                  tr: i === THEMES.length - 1 ? outer : inner,
                  br: i === THEMES.length - 1 ? outer : inner,
                };
            return (
              <Press
                key={th.pref}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                haptic="select"
                radius={radius}
                pressedRadius={12}
                scaleTo={0.95}
                onPress={() => setPref(th.pref)}
                style={[s.segment, on && s.segmentOn]}
              >
                <Ionicons
                  name={on ? (th.icon.replace('-outline', '') as IconName) : th.icon}
                  size={24}
                  color={on ? c.onPrimary : c.sub}
                />
                <Text style={[s.segmentText, on && { color: c.onPrimary }]} numberOfLines={2}>
                  {t(th.key)}
                </Text>
              </Press>
            );
          })}
        </View>

        <SectionHeader title={t('settings.color')} />
        <View style={s.swatches} accessibilityRole="radiogroup">
          {THEME_COLORS.map((k) => {
            const on = k === color;
            const p = PALETTES[k][scheme];
            return (
              <View key={k} style={s.swatchCell}>
                <Press
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(`settings.color.${k}`)}
                  haptic="select"
                  radius={on ? 18 : 28}
                  pressedRadius={14}
                  scaleTo={0.9}
                  onPress={() => setColor(k)}
                  style={[s.swatch, { backgroundColor: p.primaryContainer }]}
                >
                  <View style={[s.swatchDot, { backgroundColor: p.primary }]}>
                    {on && (
                      <Animated.View entering={ZoomIn.duration(180)}>
                        <Ionicons name="checkmark" size={22} color={p.onPrimary} />
                      </Animated.View>
                    )}
                  </View>
                </Press>
                <Text style={[s.swatchText, on && { color: c.primary }]} numberOfLines={1}>
                  {t(`settings.color.${k}`)}
                </Text>
              </View>
            );
          })}
        </View>

        <SectionHeader title={t('settings.language')} />
        <Group>
          {LANGS.map((l, i) => {
            const on = l.code === lang;
            return (
              <GroupItem
                key={l.code}
                index={i}
                count={LANGS.length}
                selected={on}
                onPress={() => {
                  Haptics.selectionAsync();
                  setLang(l.code);
                }}
              >
                <View style={[s.code, on && { backgroundColor: c.primary }]}>
                  <Text style={[s.codeText, on && { color: c.onPrimary }]}>{l.code.toUpperCase()}</Text>
                </View>
                <Text style={[s.name, on && { color: c.onSecondaryContainer }]}>{l.name}</Text>
                {on && (
                  <Animated.View entering={ZoomIn.duration(180)}>
                    <Ionicons name="checkmark-circle" size={26} color={c.primary} />
                  </Animated.View>
                )}
              </GroupItem>
            );
          })}
        </Group>

        <DataSettings />
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.bg, ...CONTENT },
  list: { paddingHorizontal: 16, paddingTop: 0 },
  segments: { flexDirection: 'row', gap: R.gap },
  segment: {
    flex: 1,
    minHeight: 84,
    paddingHorizontal: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.cardBorder,
  },
  segmentOn: { backgroundColor: c.primary, borderColor: c.primary },
  segmentText: { ...T.labelLarge, fontWeight: '700', color: c.text, textAlign: 'center' },
  code: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.cardAlt,
  },
  codeText: { ...T.labelMedium, fontWeight: '800', color: c.sub, letterSpacing: 0.5 },
  name: { flex: 1, ...T.titleMedium, fontWeight: '700', color: c.text },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.cardBorder,
    borderRadius: R.group,
    paddingVertical: 16,
    paddingHorizontal: 4,
    rowGap: 16,
  },
  swatchCell: { width: '25%', alignItems: 'center', gap: 8 },
  swatch: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  swatchDot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  swatchText: { ...T.labelMedium, color: c.sub, textAlign: 'center' },
}));
