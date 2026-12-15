import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, R, segment, SPRING, T, useTheme, type Accent } from '../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Corners = { tl: number; tr: number; bl: number; br: number };

const cornersOf = (r: number | Partial<Corners> | undefined): Corners | null => {
  if (r === undefined) return null;
  if (typeof r === 'number') return { tl: r, tr: r, bl: r, br: r };
  return { tl: r.tl ?? 0, tr: r.tr ?? 0, bl: r.bl ?? 0, br: r.br ?? 0 };
};

/**
 * Pressable with Expressive feedback: on press the corners morph towards
 * `pressedRadius` and the whole thing shrinks a little, both on a fast spring.
 */
export function Press({
  radius,
  pressedRadius,
  scaleTo = 0.96,
  haptic,
  style,
  children,
  onPress,
  onPressIn,
  onPressOut,
  onLayout,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  radius?: number | Partial<Corners>;
  pressedRadius?: number;
  scaleTo?: number;
  haptic?: 'light' | 'medium' | 'select';
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const p = useSharedValue(0);
  const half = useSharedValue(0); // half the shorter side: the real "pill" radius
  const base = cornersOf(radius);
  const to = pressedRadius;
  const anim = useAnimatedStyle(() => {
    const scale = interpolate(p.value, [0, 1], [1, scaleTo]);
    if (!base) return { transform: [{ scale }] };
    // R.full (999) would sweep 999 -> 12 and look square-cornered only at the very end;
    // cap at the visible maximum so the morph is smooth. Clamp so the bouncy spring's
    // overshoot can't push a radius negative (Android draws that as a sharp corner).
    const cap = (v: number) => (half.value > 0 ? Math.min(v, half.value) : v);
    const r = (from: number) =>
      to === undefined ? cap(from) : interpolate(p.value, [0, 1], [cap(from), cap(to)], Extrapolation.CLAMP);
    return {
      transform: [{ scale }],
      borderTopLeftRadius: r(base.tl),
      borderTopRightRadius: r(base.tr),
      borderBottomLeftRadius: r(base.bl),
      borderBottomRightRadius: r(base.br),
    };
  });
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPress={
        onPress &&
        ((e) => {
          if (haptic === 'select') Haptics.selectionAsync();
          else if (haptic) {
            Haptics.impactAsync(haptic === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
          }
          onPress(e);
        })
      }
      onPressIn={(e) => {
        p.value = withSpring(1, SPRING.fast);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        p.value = withSpring(0, SPRING.default);
        onPressOut?.(e);
      }}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        half.value = Math.min(width, height) / 2;
        onLayout?.(e);
      }}
      style={[style, anim]}
    >
      {children}
    </AnimatedPressable>
  );
}

export type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost';

/** Fill and label colour for each button kind. */
export function useButtonColors(kind: ButtonKind) {
  const { colors: c } = useTheme();
  return {
    primary: { bg: c.primary, fg: c.onPrimary },
    secondary: { bg: c.secondaryContainer, fg: c.onSecondaryContainer },
    danger: { bg: c.errorContainer, fg: c.onErrorContainer },
    ghost: { bg: 'transparent', fg: c.primary },
  }[kind];
}

/** Pill button, 56 tall. */
export function Button({
  title,
  onPress,
  kind = 'primary',
  style,
  disabled,
  icon,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  style?: ViewStyle;
  disabled?: boolean;
  icon?: IconName;
}) {
  const s = useStyles();
  const { bg, fg } = useButtonColors(kind);
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={title}
      haptic="light"
      radius={28}
      pressedRadius={16}
      style={[s.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : 1 }, style]}
    >
      {icon && <Ionicons name={icon} size={20} color={fg} />}
      <Text style={[s.btnText, { color: fg }]}>{title}</Text>
    </Press>
  );
}

/** Small pill label; `color` is the text on `soft`. */
export function Badge({ text, color, soft }: { text: string; color: string; soft: string }) {
  const s = useStyles();
  return (
    <View style={[s.badge, { backgroundColor: soft }]}>
      <Text style={[s.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

/** Same as Badge, coloured from an accent. */
export function AccentBadge({ text, accent }: { text: string; accent: Accent }) {
  return <Badge text={text} color={accent.on} soft={accent.container} />;
}

/** Round tonal chip with an icon, the leading element of list rows. */
export function IconChip({ icon, accent, size = 40 }: { icon: IconName; accent: Accent; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: accent.container,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={Math.round(size * 0.55)} color={accent.on} />
    </View>
  );
}

/** Large expressive page title for tab screens. */
export function LargeTitle({ title, right }: { title: string; right?: ReactNode }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.largeTitle, { paddingTop: insets.top + 20 }]}>
      <Text style={s.largeTitleText} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </Text>
      {right}
    </View>
  );
}

/** Section label above a segmented group. */
export function SectionHeader({ title, color }: { title: string; color?: string }) {
  const s = useStyles();
  return <Text style={[s.section, color ? { color } : null]}>{title}</Text>;
}

/** Vertical stack with the 2dp segmented gap; use `segment(i, n)` for the corners of each child. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap: R.gap }, style]}>{children}</View>;
}

/** One row of a segmented group: card surface, corners by position, morphs on press. */
export function GroupItem({
  index,
  count,
  onPress,
  onLongPress,
  selected,
  style,
  children,
}: {
  index: number;
  count: number;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const s = useStyles();
  const { colors: c } = useTheme();
  const sg = segment(index, count);
  const bg = { backgroundColor: selected ? c.secondaryContainer : c.card };
  if (!onPress && !onLongPress) return <View style={[s.item, sg, bg, style]}>{children}</View>;
  return (
    <Press
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityState={selected === undefined ? undefined : { selected }}
      scaleTo={0.98}
      radius={{ tl: sg.borderTopLeftRadius, tr: sg.borderTopRightRadius, bl: sg.borderBottomLeftRadius, br: sg.borderBottomRightRadius }}
      pressedRadius={16}
      style={[s.item, bg, style]}
    >
      {children}
    </Press>
  );
}

/** Vertical room the floating tab bar takes at the bottom of a tab screen. */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + Math.max(insets.bottom, 8) + 8 + 16;
}

export const TAB_BAR_HEIGHT = 64;

const useStyles = makeStyles((c) => ({
  btn: {
    minHeight: 56,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  btnText: { ...T.titleMedium, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  badge: { borderRadius: R.full, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badgeText: { ...T.labelMedium, fontWeight: '700' },
  largeTitle: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  largeTitleText: { ...T.displaySmall, color: c.primary, flexShrink: 1, letterSpacing: -0.5 },
  section: { ...T.titleSmall, fontWeight: '700', color: c.primary, paddingHorizontal: 8, paddingTop: 12, paddingBottom: 6 },
  item: {
    borderWidth: 1,
    borderColor: c.cardBorder,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
}));
