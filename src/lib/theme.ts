import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';
import { SCHEMES, THEME_COLORS, type ThemeColor } from './themes';
import { Appearance, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Material 3 Expressive tokens (one TonalSpot scheme per seed colour, see themes.ts) and
 * the app's theme store: light / dark / system plus the picked colour. Components read colours with `useTheme()` and
 * build styles with `makeStyles`, which keeps one StyleSheet per scheme.
 */

export type Scheme = 'light' | 'dark';
export type ThemePref = 'system' | Scheme;
export { THEME_COLORS, type ThemeColor };

/** Status colour in three tones: solid (icons, stripes, text on cards), container, text on container. */
export type Accent = { solid: string; container: string; on: string };

export type Colors = {
  /** page behind cards (surfaceContainer light, surface dark) */
  bg: string;
  /** cards and list rows */
  card: string;
  /** nested / tonal fills on a card, pressed rows, input fills */
  cardAlt: string;
  /** border around cards: transparent in light, soft line in dark */
  cardBorder: string;
  text: string;
  sub: string;
  line: string;
  outline: string;
  disabled: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  /** floating tab bar */
  toolbar: string;
  toolbarIcon: string;
  toolbarPill: string;
  toolbarPillOn: string;
  shadow: string;
  green: Accent;
  red: Accent;
  amber: Accent;
  blue: Accent;
  pink: Accent;
  neutral: Accent;
};

/** Semantic colours that stay the same whatever theme colour is picked. */
const SHARED: Record<Scheme, Pick<Colors, 'error' | 'onError' | 'errorContainer' | 'onErrorContainer' | 'green' | 'red' | 'amber' | 'blue' | 'pink' | 'neutral'>> = {
  light: {
    error: '#BA1A1A',
    onError: '#FFFFFF',
    errorContainer: '#FFDAD6',
    onErrorContainer: '#93000A',
    green: { solid: '#2D6A45', container: '#B1F1C2', on: '#10512E' },
    red: { solid: '#BA1A20', container: '#FFDAD6', on: '#930010' },
    amber: { solid: '#855300', container: '#FFDDB8', on: '#653E00' },
    blue: { solid: '#2B5EA7', container: '#D7E3FF', on: '#00458E' },
    pink: { solid: '#A2385F', container: '#FFD9E2', on: '#831F48' },
    neutral: { solid: '#5C645C', container: '#DFE4DD', on: '#414942' },
  },
  dark: {
    error: '#FFB4AB',
    onError: '#690005',
    errorContainer: '#93000A',
    onErrorContainer: '#FFDAD6',
    green: { solid: '#95D5A7', container: '#10512E', on: '#B1F1C2' },
    red: { solid: '#FFB3AC', container: '#930010', on: '#FFDAD6' },
    amber: { solid: '#FFB95F', container: '#653E00', on: '#FFDDB8' },
    blue: { solid: '#AAC7FF', container: '#00458E', on: '#D7E3FF' },
    pink: { solid: '#FFB1C7', container: '#831F48', on: '#FFD9E2' },
    neutral: { solid: '#8B938A', container: '#313631', on: '#C0C9BF' },
  },
};

const build = (color: ThemeColor, scheme: Scheme): Colors => ({ ...SCHEMES[color][scheme], ...SHARED[scheme] });

/** Every colour theme in light and dark, built once. */
export const PALETTES = Object.fromEntries(
  THEME_COLORS.map((k) => [k, { light: build(k, 'light'), dark: build(k, 'dark') }]),
) as Record<ThemeColor, Record<Scheme, Colors>>;

/** The seed of each theme, for swatches. */
export const SEEDS = Object.fromEntries(THEME_COLORS.map((k) => [k, SCHEMES[k].seed])) as Record<ThemeColor, string>;

/** Shape scale. `group`/`inner` are the segmented-list corners (outer 24, inner 4, 2dp gap). */
/**
 * On tablets and unfolded foldables, content stays at a readable width (M3: 840dp)
 * and is centred; phones are narrower than this, so nothing changes there.
 */
export const CONTENT = { width: '100%', maxWidth: 840, alignSelf: 'center' } as const;

export const R = { xs: 4, sm: 12, md: 16, lg: 20, xl: 28, xxl: 32, group: 24, inner: 4, gap: 2, full: 999 };

/** Type scale (size / line height / weight). */
export const T = {
  displayLarge: { fontSize: 57, lineHeight: 64, fontWeight: '700' },
  displayMedium: { fontSize: 45, lineHeight: 52, fontWeight: '700' },
  displaySmall: { fontSize: 36, lineHeight: 44, fontWeight: '700' },
  headlineLarge: { fontSize: 32, lineHeight: 40, fontWeight: '800' },
  headlineMedium: { fontSize: 28, lineHeight: 36, fontWeight: '800' },
  headlineSmall: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  titleLarge: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  titleMedium: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  titleSmall: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  bodyLarge: { fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontSize: 14, lineHeight: 20 },
  bodySmall: { fontSize: 12, lineHeight: 16 },
  labelLarge: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  labelMedium: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  labelSmall: { fontSize: 11, lineHeight: 16, fontWeight: '600' },
} as const;

/** Reanimated springs (mass 1). Spatial ones may overshoot; effects do not. */
export const SPRING = {
  fast: { damping: 33.9, stiffness: 800, mass: 1 },
  default: { damping: 31.2, stiffness: 380, mass: 1 },
  slow: { damping: 22.6, stiffness: 200, mass: 1 },
  effectsFast: { damping: 123.3, stiffness: 3800, mass: 1 },
  effects: { damping: 80, stiffness: 1600, mass: 1 },
} as const;

/** Segmented-group corners for item `i` of `n`. */
export function segment(i: number, n: number, outer: number = R.group, inner: number = R.inner) {
  const top = i === 0 ? outer : inner;
  const bottom = i === n - 1 ? outer : inner;
  return {
    borderTopLeftRadius: top,
    borderTopRightRadius: top,
    borderBottomLeftRadius: bottom,
    borderBottomRightRadius: bottom,
  };
}

// ---------- preference store ----------

const STORAGE_KEY = 'theme';
const isPref = (x: unknown): x is ThemePref => x === 'system' || x === 'light' || x === 'dark';

function initialPref(): ThemePref {
  try {
    const saved = Storage.getItemSync(STORAGE_KEY);
    if (isPref(saved)) return saved;
  } catch {}
  return 'system';
}

/** Native dialogs, keyboards and pickers follow the picked scheme too. */
function applyNative(p: ThemePref) {
  try {
    Appearance.setColorScheme(p === 'system' ? 'unspecified' : p);
  } catch {}
}

const COLOR_KEY = 'themeColor';
const isColor = (x: unknown): x is ThemeColor => (THEME_COLORS as readonly unknown[]).includes(x);

function initialColor(): ThemeColor {
  try {
    const saved = Storage.getItemSync(COLOR_KEY);
    if (isColor(saved)) return saved;
  } catch {}
  return 'green';
}

let color: ThemeColor = initialColor();
let pref: ThemePref = initialPref();
applyNative(pref);
const listeners = new Set<() => void>();

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const getThemePref = () => pref;

/** Switches the whole app and remembers the choice. */
export function setThemePref(p: ThemePref) {
  if (p === pref) return;
  pref = p;
  try {
    Storage.setItemSync(STORAGE_KEY, p);
  } catch {}
  applyNative(p);
  listeners.forEach((l) => l());
}

export const getThemeColor = () => color;

/** Re-colours the whole app and remembers the choice. */
export function setThemeColor(c: ThemeColor) {
  if (c === color) return;
  color = c;
  try {
    Storage.setItemSync(COLOR_KEY, c);
  } catch {}
  listeners.forEach((l) => l());
}

const resolve = (p: ThemePref, system: string | null | undefined): Scheme =>
  p === 'system' ? (system === 'dark' ? 'dark' : 'light') : p;

/** Current colours, for code outside components (call during a render that uses `useTheme()`). */
export function palette(): Colors {
  return PALETTES[color][resolve(pref, Appearance.getColorScheme())];
}

/** Colours of the picked scheme; re-renders when the preference or the system scheme changes. */
export function useTheme() {
  const p = useSyncExternalStore(subscribe, getThemePref, getThemePref);
  const col = useSyncExternalStore(subscribe, getThemeColor, getThemeColor);
  const system = useColorScheme();
  const scheme = resolve(p, system);
  return {
    colors: PALETTES[col][scheme],
    scheme,
    pref: p,
    setPref: setThemePref,
    color: col,
    setColor: setThemeColor,
    dark: scheme === 'dark',
  };
}

/**
 * `const useStyles = makeStyles((c) => ({ ... }))`, then `const s = useStyles()`
 * in the component. One StyleSheet per colour + scheme, created on first use.
 */
type Styles = { [k: string]: ViewStyle | TextStyle | ImageStyle };

export function makeStyles<S extends Styles>(fn: (c: Colors, scheme: Scheme) => S & Styles) {
  const cache: Partial<Record<`${ThemeColor}-${Scheme}`, Readonly<S>>> = {};
  return function useStyles(): Readonly<S> {
    const { scheme, color: col } = useTheme();
    return (cache[`${col}-${scheme}`] ??= StyleSheet.create(fn(PALETTES[col][scheme], scheme)));
  };
}
