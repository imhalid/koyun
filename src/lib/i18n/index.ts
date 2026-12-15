import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';
import { en } from './en';
import { kk } from './kk';
import { ru } from './ru';
import { tr, type ListKey, type Messages, type Plural, type PluralKey, type TextKey } from './tr';
import { uz } from './uz';

export type Lang = 'tr' | 'en' | 'kk' | 'uz' | 'ru';

/** Shown in the picker, each in its own language. */
export const LANGS: { code: Lang; name: string }[] = [
  { code: 'tr', name: 'Türkçe' },
  { code: 'en', name: 'English' },
  { code: 'kk', name: 'Қазақша' },
  { code: 'uz', name: 'Oʻzbekcha' },
  { code: 'ru', name: 'Русский' },
];

const DICTS: Record<Lang, Messages> = { tr, en, kk, uz, ru };
const STORAGE_KEY = 'lang';

const isLang = (x: unknown): x is Lang => typeof x === 'string' && x in DICTS;

/** First device language we support, else Turkish. */
function deviceLang(): Lang {
  try {
    // required lazily: a dev build made before expo-localization was added
    // has no native module, and the app should still start (in Turkish)
    const { getLocales } = require('expo-localization') as typeof import('expo-localization');
    for (const l of getLocales()) {
      const code = l.languageCode?.toLowerCase();
      if (isLang(code)) return code;
    }
  } catch {}
  return 'tr';
}

function initialLang(): Lang {
  try {
    const saved = Storage.getItemSync(STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {}
  return deviceLang();
}

// ---------- store ----------

let current: Lang = initialLang();
const listeners = new Set<() => void>();

export function getLang() {
  return current;
}

/** Switches the whole UI and remembers the choice. */
export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    Storage.setItemSync(STORAGE_KEY, lang);
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// ---------- translate ----------

type Vars = Record<string, string | number>;

function pluralForm(lang: Lang, n: number): keyof Plural {
  if (lang === 'ru') {
    const a = Math.abs(n);
    const d = a % 10;
    const h = a % 100;
    if (!Number.isInteger(a)) return 'other';
    if (d === 1 && h !== 11) return 'one';
    if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return 'few';
    return 'many';
  }
  return n === 1 ? 'one' : 'other';
}

const fill = (s: string, vars?: Vars) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;

export function translate(lang: Lang, key: TextKey, vars?: Vars): string;
export function translate(lang: Lang, key: PluralKey, vars: Vars & { count: number }): string;
export function translate(lang: Lang, key: TextKey | PluralKey, vars?: Vars): string {
  const entry = (DICTS[lang][key] ?? tr[key]) as string | Plural;
  if (typeof entry === 'string') return fill(entry, vars);
  const n = Number(vars?.count ?? 0);
  return fill(entry[pluralForm(lang, n)] ?? entry.other, vars);
}

/** Translate with the current language, for code outside components. */
export const t: typeof translateCurrent = translateCurrent;
function translateCurrent(key: TextKey, vars?: Vars): string;
function translateCurrent(key: PluralKey, vars: Vars & { count: number }): string;
function translateCurrent(key: TextKey | PluralKey, vars?: Vars) {
  return translate(current, key as TextKey, vars);
}

/** Arrays such as month names, in the current language. */
export function list(key: ListKey): string[] {
  return DICTS[current][key] ?? tr[key];
}

/**
 * Re-renders the component when the language changes. Use the returned `t`
 * in render so the text follows the picked language.
 */
export function useI18n() {
  const lang = useSyncExternalStore(subscribe, getLang, getLang);
  return { lang, t, list, setLang };
}
