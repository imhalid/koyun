import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { T, makeStyles, R } from '../lib/theme';
import { TAB_BAR_HEIGHT } from './ui';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Icons per tab route: [selected, idle]. */
export const TAB_ICONS: Record<string, [IconName, IconName]> = {
  scan: ['scan', 'scan-outline'],
  index: ['list', 'list-outline'],
  upcoming: ['calendar', 'calendar-outline'],
  settings: ['settings', 'settings-outline'],
};

const ICON_SLOT = 48;
const GAP = 4;
const PAD = 8;
/** Emphasized easing, no overshoot: an overshooting spring made the pill edges wobble. */
const MOVE = { duration: 320, easing: Easing.bezier(0.2, 0, 0, 1) };

/**
 * One tab. Its width animates between an icon-only circle and the wide selected pill,
 * so the pill stretches across while the other icons slide smoothly. The bar itself has a
 * fixed width, so switching tabs never re-centres or resizes it.
 */
function Slot({ focused, wide, children, ...press }: {
  focused: boolean; wide: number; children: ReactNode;
} & React.ComponentProps<typeof Pressable>) {
  const target = focused ? wide : ICON_SLOT;
  const w = useSharedValue(target);
  useEffect(() => {
    w.value = withTiming(target, MOVE);
  }, [target, w]);
  const anim = useAnimatedStyle(() => ({ width: w.value }));
  return (
    <Animated.View style={anim}>
      <Pressable {...press}>{children}</Pressable>
    </Animated.View>
  );
}

/**
 * Floating pill toolbar (M3 Expressive). The selected tab grows into a pill
 * showing its label; the others stay icon-only.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const s = useStyles();
  const [barW, setBarW] = useState(0);
  const n = state.routes.length;
  // width left for the selected pill once the icon slots, gaps and padding are taken
  const wide = barW > 0 ? Math.max(ICON_SLOT, barW - PAD * 2 - 1 - (n - 1) * (ICON_SLOT + GAP)) : ICON_SLOT * 3;
  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: Math.max(insets.bottom, 8) + 8 }]}>
      <View style={s.bar} role="tablist" onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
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
            <Slot
              key={route.key}
              focused={focused}
              wide={wide}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              hitSlop={4}
            >
              <View style={[s.item, focused && s.itemOn]}>
                <Ionicons name={focused ? on : off} size={24} style={focused ? s.iconOn : s.icon} />
                {focused && (
                  <Animated.View entering={FadeIn.duration(180).delay(120)} style={s.labelWrap}>
                    <Text style={s.label} numberOfLines={1}>
                      {label}
                    </Text>
                  </Animated.View>
                )}
              </View>
            </Slot>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c, scheme) => ({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  bar: {
    height: TAB_BAR_HEIGHT,
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: PAD,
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
    width: '100%',
    overflow: 'hidden',
    borderRadius: R.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 0,
    gap: 8,
  },
  itemOn: { backgroundColor: c.toolbarPill, paddingHorizontal: 12 },
  icon: { color: c.toolbarIcon },
  iconOn: { color: c.toolbarPillOn },
  labelWrap: { flexShrink: 1 },
  label: { ...T.labelLarge, fontWeight: '700', color: c.toolbarPillOn },
}));
