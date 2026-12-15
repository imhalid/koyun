import { daysBetween, fromISO, todayISO } from './db';
import { C } from './theme';

const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return dateFmt.format(fromISO(iso));
}

/** "3 yaş 2 ay", "5 ay", "12 gün" */
export function formatAge(birth: string | null) {
  if (!birth) return null;
  const days = daysBetween(birth, todayISO());
  if (days < 0) return null;
  if (days < 31) return `${days} gün`;
  const months = Math.floor(days / 30.44);
  if (months < 12) return `${months} ay`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} yaş ${m} ay` : `${y} yaş`;
}

export type Tone = { color: string; soft: string; label: string };

/** Overdue red, due within a week amber, later green. */
export function dueTone(iso: string): Tone {
  const d = daysBetween(todayISO(), iso);
  if (d < 0) return { color: C.red, soft: C.redSoft, label: 'Gecikmiş' };
  if (d <= 7) return { color: C.amber, soft: C.amberSoft, label: 'Bu hafta' };
  return { color: C.green, soft: C.greenSoft, label: 'İleride' };
}

export const DONE_TONE: Tone = { color: C.sub, soft: C.line, label: 'Tamamlandı' };

/** "Bugün", "Yarın", "3 gün sonra", "2 gün gecikti" */
export function formatDue(iso: string) {
  const d = daysBetween(todayISO(), iso);
  if (d === 0) return 'Bugün';
  if (d === 1) return 'Yarın';
  if (d === -1) return 'Dün gecikti';
  if (d < 0) return `${-d} gün gecikti`;
  if (d < 30) return `${d} gün sonra`;
  return formatDate(iso);
}
