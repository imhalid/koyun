import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { makeStyles, R, SPRING } from '../lib/theme';
import { TAB_BAR_HEIGHT } from './ui';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Icons per tab route: [selected, idle]. */
export const TAB_ICONS: Record<string, [IconName, IconName]> = {
  scan: ['scan', 'scan-outline'],
  index: ['list', 'list-outline'],
  upcoming: ['calendar', 'calendar-outline'],
  settings: ['settings', 'settings-outline'],
};

const stretch = LinearTransition.springify().damping(SPRING.default.damping).stiffness(SPRING.default.stiffness);

/**
 * Floating pill toolbar (M3 Expressive). The selected tab grows into a pill
 * showing its label; the others stay icon-only.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const s = useStyles();
  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: Math.max(insets.bottom, 8) + 8 }]}>
      <Animated.View layout={stretch} style={s.bar} role="tablist">
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const [on, off] = TAB_ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
          const onPress = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) {
              Haptics.selectionAsync();
              navigateToTab(route.key);
            }
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              hitSlop={4}
            >
              <Animated.View layout={stretch} style={[s.item, focused && s.itemOn]}>
                <Ionicons name={focused ? on : off} size={24} style={focused ? s.iconOn : s.icon} />
                {focused && (
                  <Animated.View entering={FadeIn.duration(180).delay(60)} style={s.labelWrap}>
                    <Text style={s.label} numberOfLines={1}>
                      {label}
                    </Text>
                  </Animated.View>
                )}
              </Animated.View>
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((c, scheme) => ({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  bar: {
    height: TAB_BAR_HEIGHT,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: R.full,
    backgroundColor: c.toolbar,
    borderWidth: scheme === 'dark' ? StyleSheet.hairlineWidth : 0,
    borderColor: c.line,
    shadowColor: c.shadow,
    shadowOpacity: scheme === 'dark' ? 0.5 : 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  item: {
    height: 48,
    minWidth: 48,
    borderRadius: R.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  itemOn: { backgroundColor: c.toolbarPill, paddingHorizontal: 16 },
  icon: { color: c.toolbarIcon },
  iconOn: { color: c.toolbarPillOn },
  labelWrap: { flexShrink: 1 },
  label: { fontSize: 15, fontWeight: '700', color: c.toolbarPillOn },
}));
