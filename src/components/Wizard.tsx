import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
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
import { useI18n } from '../lib/i18n';
import { CONTENT, makeStyles, R, T, useTheme } from '../lib/theme';
import { Calendar } from './Calendar';
import { Press, useButtonColors, type ButtonKind } from './ui';

/** next: go to the following step (or finish on the last); finish: save now. */
export type StepCtx = { next: () => void; finish: () => void };

export type StepDef = {
  key: string;
  title: string;
  hint?: string;
  /** what was picked so far, shown in place of the hint */
  answer?: string | null;
  /** shows a big "Atla" button that moves on without an answer */
  skip?: boolean;
  /** called when "Atla" is pressed, before moving on */
  onSkip?: () => void;
  skipLabel?: string;
  render: (ctx: StepCtx) => ReactNode;
  /** "Devam" button at the bottom, waiting until there is an answer */
  action?: { ready: boolean; title?: string };
  /** own bottom area instead of `action` */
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
  /** Saves and leaves the screen; return false to stay (nothing saved). */
  onFinish: () => void | false | Promise<void | false>;
  onExit: () => void;
  initial?: number;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { colors: c } = useTheme();
  const s = useStyles();
  const [index, setIndex] = useState(initial);
  const [dir, setDir] = useState(1);
  // true while saving and after it, so a second tap can't save twice
  const busy = useRef(false);
  useEffect(() => {
    busy.current = false;
    return () => {
      busy.current = true;
    };
  }, []);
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
      if ((await live.current.onFinish()) === false) busy.current = false;
    } catch (e) {
      busy.current = false;
      throw e;
    }
  }, []);

  const next = useCallback(() => {
    const { index: i, count } = live.current;
    // a late second tap still holds the `next` of a step that was already left
    if (busy.current || i !== index) return;
    if (i >= count - 1) return void finish();
    setDir(1);
    setIndex(i + 1);
  }, [finish, index]);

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
        <Press onPress={back} style={s.back} radius={24} pressedRadius={14} scaleTo={0.92} hitSlop={8} accessibilityLabel={t('a11y.back')}>
          <Ionicons name={index === 0 ? 'close' : 'arrow-back'} size={24} color={c.text} />
        </Press>
        <View style={s.track}>
          <Animated.View style={[s.fill, bar]} />
        </View>
        <View style={s.count}>
          <Text style={s.countText}>
            {index + 1}/{steps.length}
          </Text>
        </View>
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
              {step.answer ? (
                <Text style={[s.hint, s.answer]} accessibilityLiveRegion="polite">
                  {step.answer}
                </Text>
              ) : step.hint ? (
                <Text style={s.hint}>{step.hint}</Text>
              ) : null}
              <View style={{ marginTop: 24, gap: 12 }}>{step.render(ctx)}</View>
            </ScrollView>
          </Animated.View>
        </View>

        {(step.footer || step.action || step.skip) && (
          <Animated.View
            key={`${step.key}-foot`}
            entering={FadeIn.duration(200).delay(120)}
            exiting={FadeOut.duration(100)}
            style={[s.foot, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}
          >
            {step.skip && (
              <View style={{ flex: 2 }}>
                <BigButton
                  title={step.skipLabel ?? t('common.skip')}
                  kind="secondary"
                  shape={step.action ? 'start' : 'pill'}
                  onPress={() => {
                    step.onSkip?.();
                    next();
                  }}
                />
              </View>
            )}
            {step.action && (
              <View style={{ flex: 3 }}>
                <BigButton
                  title={step.action.title ?? t('common.continue')}
                  disabled={!step.action.ready}
                  shape={step.skip ? 'end' : 'pill'}
                  onPress={next}
                />
              </View>
            )}
            {step.footer && <View style={{ flex: 1 }}>{step.footer(ctx)}</View>}
          </Animated.View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

// ---------- Building blocks for steps ----------

/**
 * Big pill button (64 tall). `shape` start / end makes the two halves of a
 * connected pair: outer corners round, inner corners tight.
 */
export function BigButton({
  title,
  onPress,
  kind = 'primary',
  disabled,
  icon,
  style,
  shape = 'pill',
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  style?: ViewStyle;
  shape?: 'pill' | 'start' | 'end';
}) {
  const s = useStyles();
  const { colors: c } = useTheme();
  const colors = useButtonColors(kind);
  const { bg, fg } = disabled ? { bg: c.cardAlt, fg: c.disabled } : colors;
  const o = 32;
  const i = 6;
  const radius =
    shape === 'start' ? { tl: o, bl: o, tr: i, br: i } : shape === 'end' ? { tl: i, bl: i, tr: o, br: o } : o;
  return (
    <Press
      disabled={disabled}
      haptic="light"
      radius={radius}
      pressedRadius={16}
      onPress={onPress}
      style={[
        s.big,
        { backgroundColor: bg },
        shape !== 'pill' && { paddingHorizontal: 12 },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={24} color={fg} />}
      <Text style={[s.bigText, shape !== 'pill' && s.bigTextHalf, { color: fg }]} numberOfLines={2}>
        {title}
      </Text>
    </Press>
  );
}

export type Choice<T extends string> = {
  value: T;
  label: string;
  sub?: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  /** accent for icon, border and check (defaults to primary) */
  color?: string;
  /** tinted fill of the icon chip and the picked tile */
  soft?: string;
  /** text on `soft` */
  on?: string;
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
  const s = useStyles();
  const { colors: c } = useTheme();
  const [picked, setPicked] = useState<T | null | undefined>(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const renderTile = (o: Choice<T>, i: number) => {
    const on = picked === o.value;
    const color = o.color ?? c.primary;
    const soft = o.soft ?? c.primaryContainer;
    const onSoft = o.on ?? c.onPrimaryContainer;
    return (
      <Animated.View
        key={o.value}
        entering={FadeIn.duration(220).delay(60 + i * 40)}
        style={columns === 2 ? { flex: 1 } : undefined}
      >
        <Press
          haptic="medium"
          radius={R.xl}
          pressedRadius={R.md}
          scaleTo={0.96}
          onPress={() => {
            setPicked(o.value);
            // the last tap wins, a double tap picks once
            clearTimeout(timer.current);
            timer.current = setTimeout(() => onPick(o.value), 170);
          }}
          accessibilityRole="radio"
          accessibilityState={{ selected: on }}
          style={[
            s.tile,
            columns === 2 && s.tile2,
            on && { borderColor: color, backgroundColor: soft },
          ]}
        >
          {o.icon && (
            <View style={[s.tileIcon, { backgroundColor: on ? c.card : soft }]}>
              <Ionicons name={o.icon} size={26} color={on ? color : onSoft} />
            </View>
          )}
          <View style={columns === 2 ? s.tileLabel2 : { flex: 1 }}>
            <Text style={[s.tileText, columns === 2 && s.tileText2, on && { color: onSoft }]}>{o.label}</Text>
            {o.sub ? <Text style={[s.tileSub, on && { color: onSoft }]}>{o.sub}</Text> : null}
          </View>
          {on && columns === 1 && (
            <Animated.View entering={ZoomIn.duration(180)}>
              <Ionicons name="checkmark-circle" size={28} color={color} />
            </Animated.View>
          )}
        </Press>
      </Animated.View>
    );
  };

  if (columns === 1) return <View style={s.choices}>{options.map(renderTile)}</View>;

  // Explicit rows of two: percentage widths + `gap` overflow on narrow screens and wrap to one column.
  const rows: Choice<T>[][] = [];
  for (let i = 0; i < options.length; i += 2) rows.push(options.slice(i, i + 2));
  return (
    <View style={s.choices}>
      {rows.map((row, r) => (
        <View key={r} style={s.choiceRow}>
          {row.map((o, j) => renderTile(o, r * 2 + j))}
          {row.length === 1 && <View style={{ flex: 1 }} />}
        </View>
      ))}
    </View>
  );
}

/** Equal cells edge to edge, in line with whatever is above and below them. */
export function PickGrid({
  items,
  value,
  onPick,
  columns: most,
}: {
  items: { label: string; value: string }[];
  value?: string | null;
  onPick: (value: string) => void;
  columns: 2 | 3;
}) {
  const s = useStyles();
  const columns = Math.min(most, items.length);
  const rows: (typeof items)[] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={s.grid}>
      {rows.map((row) => (
        <View key={row[0].label} style={s.gridRow}>
          {row.map((it) => {
            const on = it.value === value;
            return (
              <View key={it.label} style={{ flex: 1 }}>
                <Press
                  haptic="medium"
                  radius={R.lg}
                  pressedRadius={R.sm}
                  scaleTo={0.95}
                  onPress={() => onPick(it.value)}
                  style={[s.gridCell, on && s.gridOn]}
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[s.gridText, on && s.gridOnText]} numberOfLines={2}>
                    {it.label}
                  </Text>
                </Press>
              </View>
            );
          })}
          {/* keeps a short last row in its columns */}
          {row.length < columns && <View style={{ flex: columns - row.length, marginLeft: (columns - row.length - 1) * GRID_GAP }} />}
        </View>
      ))}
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
      {quick.length > 0 && (
        <PickGrid
          items={quick.map((q) => ({ label: q.label, value: q.iso }))}
          value={value}
          onPick={(iso) => onChange(iso, true)}
          columns={quick.length % 3 === 0 ? 3 : 2}
        />
      )}
      <Calendar value={value} onChange={(iso) => onChange(iso, false)} min={min} max={max} />
    </>
  );
}

/** Lower case without accents and Turkish dots, so "kivircik" finds "Kıvırcık". */
const fold = (x: string) =>
  x
    .replace(/[Iİı]/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** A name typed on top or picked from the grid below, which narrows down while typing. */
export function PickOrType({
  items,
  value,
  onType,
  onPick,
  placeholder,
}: {
  items: string[];
  value: string | null;
  onType: (text: string) => void;
  onPick: (name: string) => void;
  placeholder: string;
}) {
  // a picked name is marked in the grid instead, so all others stay in view
  const [typed, setTyped] = useState(value && !items.includes(value) ? value : '');
  const shown = items.filter((x) => fold(x).includes(fold(typed.trim())));
  return (
    <>
      <BigInput
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          onType(text);
        }}
        placeholder={placeholder}
        autoFocus={false}
        autoCapitalize="words"
        autoCorrect={false}
        style={{ textAlign: 'center' }}
      />
      <PickGrid items={shown.map((x) => ({ label: x, value: x }))} value={value} onPick={onPick} columns={2} />
    </>
  );
}

export function BigInput(props: React.ComponentProps<typeof TextInput>) {
  const s = useStyles();
  const { colors: c, scheme } = useTheme();
  return (
    <TextInput
      placeholderTextColor={c.outline}
      selectionColor={c.primary}
      cursorColor={c.primary}
      keyboardAppearance={scheme}
      underlineColorAndroid="transparent"
      autoFocus
      {...props}
      style={[s.input, props.style]}
    />
  );
}

const GRID_GAP = 8;

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.bg, ...CONTENT },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, height: 56 },
  back: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.cardBorder,
  },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: c.secondaryContainer, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: c.primary },
  count: {
    minWidth: 48,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: R.full,
    backgroundColor: c.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { ...T.labelLarge, fontWeight: '800', color: c.sub, fontVariant: ['tabular-nums'] },
  stage: { flex: 1, overflow: 'hidden' },
  body: { padding: 20, paddingTop: 20, paddingBottom: 24 },
  title: { ...T.headlineLarge, color: c.text, letterSpacing: -0.4, textAlign: 'center' },
  hint: { ...T.bodyLarge, color: c.sub, marginTop: 8, textAlign: 'center' },
  answer: { color: c.primary, fontWeight: '700' },
  foot: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 8, gap: 4, backgroundColor: c.bg },
  big: {
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 24,
  },
  bigText: { ...T.titleLarge, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  bigTextHalf: { fontSize: 18, lineHeight: 24 },
  choices: { gap: 10 },
  choiceRow: { flexDirection: 'row', gap: 10 },
  tile: {
    minHeight: 80,
    borderWidth: 2,
    borderColor: c.cardBorder === 'transparent' ? c.card : c.cardBorder,
    backgroundColor: c.card,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  tile2: { minHeight: 136, flexDirection: 'column', justifyContent: 'center', paddingHorizontal: 10, gap: 12 },
  tileIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  tileLabel2: { alignItems: 'center', alignSelf: 'stretch' },
  tileText: { ...T.titleLarge, fontWeight: '800', color: c.text },
  tileText2: { ...T.headlineSmall, fontWeight: '800', textAlign: 'center' },
  tileSub: { ...T.bodyLarge, color: c.sub, marginTop: 2 },
  grid: { gap: GRID_GAP },
  gridRow: { flexDirection: 'row', gap: GRID_GAP },
  gridCell: {
    minHeight: 56,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.cardBorder === 'transparent' ? c.card : c.cardBorder,
  },
  gridText: { ...T.titleMedium, lineHeight: 20, fontWeight: '700', color: c.text, textAlign: 'center' },
  gridOn: { backgroundColor: c.primary, borderColor: c.primary },
  gridOnText: { color: c.onPrimary },
  input: {
    minHeight: 68,
    borderRadius: R.lg,
    borderWidth: 2,
    borderColor: c.primary,
    backgroundColor: c.card,
    paddingHorizontal: 20,
    ...T.headlineSmall,
    color: c.text,
  },
}));
