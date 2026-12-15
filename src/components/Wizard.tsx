import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  SlideInLeft,
  SlideInRight,
  SlideOutLeft,
  SlideOutRight,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDate } from '../lib/format';
import { C, R } from '../lib/theme';
import { Calendar } from './Calendar';

/** next: go to the following step (or finish on the last); finish: save now. */
export type StepCtx = { next: () => void; finish: () => void };

export type StepDef = {
  key: string;
  title: string;
  hint?: string;
  /** shows a big "Atla" button that moves on without an answer */
  skip?: boolean;
  /** called when "Atla" is pressed, before moving on */
  onSkip?: () => void;
  skipLabel?: string;
  render: (ctx: StepCtx) => ReactNode;
  /** bottom area above "Atla", e.g. a "Devam" button for typed answers */
  footer?: (ctx: StepCtx) => ReactNode;
};

const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const D = 320;

/**
 * One question per screen. Steps slide in from the right going forward and
 * from the left going back; the bar on top shows how far along you are.
 */
export function Wizard({
  steps,
  onFinish,
  onExit,
  initial = 0,
}: {
  steps: StepDef[];
  onFinish: () => void | Promise<void>;
  onExit: () => void;
  initial?: number;
}) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(initial);
  const [dir, setDir] = useState(1);
  const busy = useRef(false);
  const step = steps[Math.min(index, steps.length - 1)];

  const progress = useSharedValue((index + 1) / steps.length);
  useEffect(() => {
    progress.value = withTiming((index + 1) / steps.length, { duration: D, easing: EASE });
  }, [index, steps.length, progress]);
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  // Read through refs: an answer can add or remove later steps in the same
  // tap, so `next` must see the step list of the latest render.
  const live = useRef({ index, count: steps.length, onFinish });
  live.current = { index, count: steps.length, onFinish };

  const finish = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      await live.current.onFinish();
    } finally {
      busy.current = false;
    }
  }, []);

  const next = useCallback(() => {
    if (busy.current) return;
    const { index: i, count } = live.current;
    if (i >= count - 1) return void finish();
    setDir(1);
    setIndex(i + 1);
  }, [finish]);

  const back = useCallback(() => {
    if (index === 0) return onExit();
    Haptics.selectionAsync();
    setDir(-1);
    setIndex((i) => i - 1);
  }, [index, onExit]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  const ctx: StepCtx = { next, finish };
  const enter = (dir > 0 ? SlideInRight : SlideInLeft).duration(D).easing(EASE);
  const exit = (dir > 0 ? SlideOutLeft : SlideOutRight).duration(D).easing(EASE);

  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.top}>
        <Pressable onPress={back} style={s.back} hitSlop={8}>
          <Ionicons name={index === 0 ? 'close' : 'arrow-back'} size={26} color={C.text} />
        </Pressable>
        <View style={s.track}>
          <Animated.View style={[s.fill, bar]} />
        </View>
        <Text style={s.count}>
          {index + 1}/{steps.length}
        </Text>
      </View>

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={0}>
        <View style={s.stage}>
          <Animated.View key={step.key} entering={enter} exiting={exit} style={StyleSheet.absoluteFill}>
            <ScrollView
              contentContainerStyle={s.body}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={s.title}>{step.title}</Text>
              {step.hint ? <Text style={s.hint}>{step.hint}</Text> : null}
              <View style={{ marginTop: 24, gap: 12 }}>{step.render(ctx)}</View>
            </ScrollView>
          </Animated.View>
        </View>

        {(step.footer || step.skip) && (
          <Animated.View
            key={`${step.key}-foot`}
            entering={FadeIn.duration(200).delay(120)}
            exiting={FadeOut.duration(100)}
            style={[s.foot, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}
          >
            {step.footer?.(ctx)}
            {step.skip && (
              <BigButton
                title={step.skipLabel ?? 'Atla'}
                kind="ghost"
                onPress={() => {
                  step.onSkip?.();
                  next();
                }}
              />
            )}
          </Animated.View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

// ---------- Building blocks for steps ----------

export function BigButton({
  title,
  onPress,
  kind = 'primary',
  disabled,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  style?: ViewStyle;
}) {
  const bg = { primary: C.green, secondary: C.card, ghost: 'transparent', danger: C.redSoft }[kind];
  const fg = { primary: '#fff', secondary: C.text, ghost: C.sub, danger: C.red }[kind];
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        s.big,
        { backgroundColor: bg, opacity: disabled ? 0.35 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        kind === 'secondary' && { borderWidth: 1.5, borderColor: C.line },
        kind === 'ghost' && { minHeight: 52 },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={24} color={fg} />}
      <Text style={[s.bigText, { color: fg }, kind === 'ghost' && { fontSize: 17 }]}>{title}</Text>
    </Pressable>
  );
}

export type Choice<T extends string> = {
  value: T;
  label: string;
  sub?: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  color?: string;
  soft?: string;
};

/** Large tiles; tapping one marks it and moves on a beat later. */
export function BigChoice<T extends string>({
  options,
  value,
  onPick,
  columns = 1,
}: {
  options: Choice<T>[];
  value?: T | null;
  onPick: (v: T) => void;
  columns?: 1 | 2;
}) {
  const [picked, setPicked] = useState<T | null | undefined>(value);
  return (
    <View style={[s.choices, columns === 2 && { flexDirection: 'row', flexWrap: 'wrap' }]}>
      {options.map((o, i) => {
        const on = picked === o.value;
        const color = o.color ?? C.green;
        return (
          <Animated.View
            key={o.value}
            entering={FadeIn.duration(220).delay(60 + i * 40)}
            style={columns === 2 ? { width: '48.5%' } : undefined}
          >
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setPicked(o.value);
                setTimeout(() => onPick(o.value), 170);
              }}
              style={({ pressed }) => [
                s.tile,
                columns === 2 && { minHeight: 96, flexDirection: 'column', justifyContent: 'center' },
                on && { borderColor: color, backgroundColor: o.soft ?? C.greenSoft },
                { transform: [{ scale: pressed ? 0.97 : 1 }] },
              ]}
            >
              {o.icon && (
                <View style={[s.tileIcon, { backgroundColor: o.soft ?? C.greenSoft }]}>
                  <Ionicons name={o.icon} size={26} color={color} />
                </View>
              )}
              <View style={columns === 2 ? { alignItems: 'center' } : { flex: 1 }}>
                <Text style={[s.tileText, on && { color }]}>{o.label}</Text>
                {o.sub ? <Text style={s.tileSub}>{o.sub}</Text> : null}
              </View>
              {on && columns === 1 && (
                <Animated.View entering={ZoomIn.duration(180)}>
                  <Ionicons name="checkmark-circle" size={28} color={color} />
                </Animated.View>
              )}
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Quick picks on top, the full calendar under them. */
export function DateStepBody({
  value,
  onChange,
  quick,
  min,
  max,
}: {
  value: string | null;
  onChange: (iso: string, advance: boolean) => void;
  quick: { label: string; iso: string }[];
  min?: string;
  max?: string;
}) {
  return (
    <>
      <View style={s.quick}>
        {quick.map((q) => {
          const on = q.iso === value;
          return (
            <Pressable
              key={q.label}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onChange(q.iso, true);
              }}
              style={({ pressed }) => [
                s.quickBtn,
                on && { backgroundColor: C.green, borderColor: C.green },
                { transform: [{ scale: pressed ? 0.96 : 1 }] },
              ]}
            >
              <Text style={[s.quickText, on && { color: '#fff' }]}>{q.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Calendar value={value} onChange={(iso) => onChange(iso, false)} min={min} max={max} />
    </>
  );
}

/** "Devam · 14 Ara 2026" under a calendar once a day is picked. */
export function DateContinue({ value, onPress }: { value: string | null; onPress: () => void }) {
  return (
    <BigButton
      title={value ? `Devam · ${formatDate(value)}` : 'Bir gün seçin'}
      disabled={!value}
      onPress={onPress}
    />
  );
}

export function BigInput(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      placeholderTextColor={C.sub}
      underlineColorAndroid="transparent"
      autoFocus
      {...props}
      style={[s.input, props.style]}
    />
  );
}

export function Chips({ items, value, onPick }: { items: string[]; value?: string; onPick: (v: string) => void }) {
  return (
    <View style={s.quick}>
      {items.map((it) => {
        const on = it === value;
        return (
          <Pressable
            key={it}
            onPress={() => {
              Haptics.selectionAsync();
              onPick(it);
            }}
            style={[s.quickBtn, on && { backgroundColor: C.greenSoft, borderColor: C.green }]}
          >
            <Text style={[s.quickText, on && { color: C.green }]}>{it}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, height: 56 },
  back: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.line, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: C.green },
  count: { fontSize: 15, fontWeight: '700', color: C.sub, minWidth: 36, textAlign: 'right' },
  stage: { flex: 1, overflow: 'hidden' },
  body: { padding: 20, paddingTop: 16, paddingBottom: 24 },
  title: { fontSize: 30, fontWeight: '800', color: C.text, letterSpacing: -0.4 },
  hint: { fontSize: 16, color: C.sub, marginTop: 6, lineHeight: 22 },
  foot: { paddingHorizontal: 20, paddingTop: 8, gap: 4, backgroundColor: C.bg },
  big: {
    minHeight: 64,
    borderRadius: R.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
  },
  bigText: { fontSize: 20, fontWeight: '800' },
  choices: { gap: 12 },
  tile: {
    minHeight: 80,
    borderRadius: R.lg,
    borderWidth: 2,
    borderColor: C.line,
    backgroundColor: C.card,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  tileIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontSize: 22, fontWeight: '800', color: C.text },
  tileSub: { fontSize: 15, color: C.sub, marginTop: 2 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickBtn: {
    paddingHorizontal: 18,
    minHeight: 52,
    justifyContent: 'center',
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  quickText: { fontSize: 17, fontWeight: '700', color: C.text },
  input: {
    minHeight: 68,
    borderRadius: R.lg,
    borderWidth: 2,
    borderColor: C.green,
    backgroundColor: C.card,
    paddingHorizontal: 18,
    fontSize: 24,
    fontWeight: '700',
    color: C.text,
  },
});
