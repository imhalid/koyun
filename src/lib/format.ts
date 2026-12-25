import { daysBetween, fromISO, monthsBetween, todayISO } from './db';
import { list, t } from './i18n';
import { palette } from './theme';

// Month names come from the translations rather than Intl, so every language
// (Kazakh and Uzbek included) looks the same on Hermes, Android and iOS.
// Call these during render of a component that uses `useI18n()`, so they
// re-run when the language changes.

/** "14 Ara 2026" in the current language */
export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = fromISO(iso);
  return t('date.pattern', { d: d.getDate(), m: list('date.monthsShort')[d.getMonth()], y: d.getFullYear() });
}

/** "3 yaş 2 ay", "5 ay", "12 gün" */
export function formatAge(birth: string | null) {
  if (!birth) return null;
  const today = todayISO();
  const days = daysBetween(birth, today);
  if (days < 0) return null;
  const months = monthsBetween(birth, today);
  if (months < 1) return t('age.days', { count: days });
  if (months < 12) return t('age.months', { count: months });
  const y = Math.floor(months / 12);
  const m = months % 12;
  const years = t('age.years', { count: y });
  return m ? `${years} ${t('age.months', { count: m })}` : years;
}

/** `color`: icons, stripes and text on a card; `soft`: tinted fill; `on`: text on `soft`. */
export type Tone = { color: string; soft: string; on: string; label: string };

/** Overdue red, due within a week amber, later green (in the current light / dark scheme). */
export function dueTone(iso: string): Tone {
  const c = palette();
  const d = daysBetween(todayISO(), iso);
  const a = d < 0 ? c.red : d <= 7 ? c.amber : c.green;
  const label = d < 0 ? t('tone.overdue') : d <= 7 ? t('tone.thisWeek') : t('tone.later');
  return { color: a.solid, soft: a.container, on: a.on, label };
}

/** Grey tone for vaccines with nothing left to do. */
export const DONE_TONE: Tone = {
  get color() {
    return palette().neutral.solid;
  },
  get soft() {
    return palette().neutral.container;
  },
  get on() {
    return palette().neutral.on;
  },
  get label() {
    return t('tone.done');
  },
};

/** "Bugün", "Yarın", "3 gün sonra", "2 gün gecikti" */
export function formatDue(iso: string) {
  const d = daysBetween(todayISO(), iso);
  if (d === 0) return t('common.today');
  if (d === 1) return t('due.tomorrow');
  if (d === -1) return t('due.yesterdayLate');
  if (d < 0) return t('due.daysLate', { count: -d });
  if (d < 30) return t('due.inDays', { count: d });
  return formatDate(iso);
}
