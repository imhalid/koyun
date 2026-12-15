import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { C, R } from '../lib/theme';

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
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  style?: ViewStyle;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const bg = { primary: C.green, secondary: C.card, danger: C.redSoft, ghost: 'transparent' }[kind];
  const fg = { primary: '#fff', secondary: C.text, danger: C.red, ghost: C.green }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        kind === 'secondary' && { borderWidth: 1, borderColor: C.line },
        style,
      ]}
    >
      {icon}
      <Text style={[s.btnText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Badge({ text, color, soft }: { text: string; color: string; soft: string }) {
  return (
    <View style={[s.badge, { backgroundColor: soft }]}>
      <Text style={[s.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  btn: {
    minHeight: 54,
    borderRadius: R.md,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  btnText: { fontSize: 17, fontWeight: '700' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badgeText: { fontSize: 13, fontWeight: '700' },
});
