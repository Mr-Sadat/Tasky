/** Pure helpers for tasks, retention, streaks and quote rotation (unit-testable without Angular). */
import { DateKey, addDays, diffDays, jalaliOfKey, persianWeekday } from './jalali';
import { MonthSummary, PersonalOccasion, Progress, Series, Task, uid } from './models';
import { keyOfJalali, jalaliMonthLength } from './jalali';

export const KEEP_TASK_DAYS = 30;

/** Removes tasks older than 30 days, folding them into monthly summaries first. */
export function purgeTasks(
  tasks: Task[],
  summaries: MonthSummary[],
  today: DateKey,
): { tasks: Task[]; summaries: MonthSummary[]; removed: number } {
  const cutoff = addDays(today, -KEEP_TASK_DAYS);
  const keep: Task[] = [];
  const map = new Map(summaries.map((s) => [s.key, { ...s, minutesByCat: { ...s.minutesByCat } }]));
  let removed = 0;
  for (const t of tasks) {
    if (t.date >= cutoff) {
      keep.push(t);
      continue;
    }
    removed++;
    const j = jalaliOfKey(t.date);
    const key = j.jy + '-' + (j.jm < 10 ? '0' : '') + j.jm;
    const s = map.get(key) ?? { key, planned: 0, done: 0, minutesByCat: {} };
    s.planned++;
    if (t.done) {
      s.done++;
      s.minutesByCat[t.category] = (s.minutesByCat[t.category] ?? 0) + t.duration;
    }
    map.set(key, s);
  }
  return {
    tasks: keep,
    summaries: [...map.values()].sort((a, b) => (a.key < b.key ? -1 : 1)).slice(-24),
    removed,
  };
}

export function seriesOccursOn(s: Series, date: DateKey): boolean {
  if (!s.active || date < s.startDate) return false;
  const wd = persianWeekday(date);
  switch (s.rule) {
    case 'daily':
      return true;
    case 'weekdays':
      return wd <= 4; // Saturday .. Wednesday
    case 'weekly':
      return wd === (s.weekday ?? persianWeekday(s.startDate));
    default:
      return date === s.startDate;
  }
}

/** Creates concrete task records for repeating series in [from, from+days). */
export function materializeSeries(series: Series[], tasks: Task[], from: DateKey, days = 14): Task[] {
  const have = new Set(tasks.filter((t) => t.seriesId).map((t) => t.seriesId + '|' + t.date));
  const out: Task[] = [];
  for (const s of series) {
    for (let i = 0; i < days; i++) {
      const d = addDays(from, i);
      if (!seriesOccursOn(s, d) || have.has(s.id + '|' + d)) continue;
      out.push({
        id: uid(),
        title: s.title,
        date: d,
        time: s.time,
        duration: s.duration,
        category: s.category,
        done: false,
        alarmLead: s.alarmLead,
        seriesId: s.id,
        createdAt: new Date().toISOString(),
      });
    }
  }
  return out;
}

/** Updates the streak when the user completes at least one task on `day`. */
export function touchStreak(p: Progress, day: DateKey): Progress {
  if (p.lastActiveDay === day) return p;
  const gap = p.lastActiveDay ? diffDays(p.lastActiveDay, day) : 99;
  const streak = gap === 1 ? p.streak + 1 : 1;
  return { ...p, streak, bestStreak: Math.max(p.bestStreak, streak), lastActiveDay: day };
}

/** Streak shown today: broken if yesterday had no completed task. */
export function liveStreak(p: Progress, today: DateKey): number {
  if (!p.lastActiveDay) return 0;
  const gap = diffDays(p.lastActiveDay, today);
  return gap <= 1 ? p.streak : 0;
}

/** «…ِ تو» as a suffix: دانه → دانه‌ات، درخت → درختت، نهال → نهالت. */
export function yourWord(w: string): string {
  return /[هة]$/.test(w) ? w + '\u200cات' : w + 'ت';
}

/** Age in whole years from a Jalali birth date (or the legacy typed age). */
export function ageOf(p: { age?: number; birth?: { jy: number; jm: number; jd: number } } | null | undefined, today: { jy: number; jm: number; jd: number }): number | null {
  if (!p) return null;
  if (p.birth) {
    let a = today.jy - p.birth.jy;
    if (today.jm < p.birth.jm || (today.jm === p.birth.jm && today.jd < p.birth.jd)) a--;
    return a;
  }
  return p.age ?? null;
}

export const STAGES = [
  { min: 0, title: 'دانه' },
  { min: 8, title: 'جوانه' },
  { min: 30, title: 'نهال' },
  { min: 90, title: 'درختچه' },
  { min: 220, title: 'درخت' },
];

export function stageOf(totalDone: number): { index: number; title: string; next: number | null; progress: number } {
  let index = 0;
  for (let i = 0; i < STAGES.length; i++) if (totalDone >= STAGES[i].min) index = i;
  const next = index < STAGES.length - 1 ? STAGES[index + 1].min : null;
  const progress = next === null ? 1 : (totalDone - STAGES[index].min) / (next - STAGES[index].min);
  return { index, title: STAGES[index].title, next, progress };
}

/** Next occurrence (today or later) of a yearly Jalali occasion. */
export function nextOccurrence(o: PersonalOccasion, today: DateKey): { date: DateKey; days: number; years?: number } {
  const tj = jalaliOfKey(today);
  for (const jy of [tj.jy, tj.jy + 1]) {
    const jd = Math.min(o.jd, jalaliMonthLength(jy, o.jm));
    const date = keyOfJalali(jy, o.jm, jd);
    const days = diffDays(today, date);
    if (days >= 0) return { date, days, years: o.year ? jy - o.year : undefined };
  }
  return { date: today, days: 0 };
}

// ---------- Quote rotation (shuffle bag, no repeats until exhausted) ----------

export interface Bag {
  order: string[];
  i: number;
}

export function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Returns the next id and the updated bag. New ids added to the file join the next round. */
export function drawFromBag(bag: Bag | undefined, ids: string[], rnd = Math.random): { id: string | null; bag: Bag } {
  if (!ids.length) return { id: null, bag: { order: [], i: 0 } };
  let b = bag && bag.order.length ? bag : { order: shuffle(ids, rnd), i: 0 };
  const valid = new Set(ids);
  while (b.i < b.order.length && !valid.has(b.order[b.i])) b = { ...b, i: b.i + 1 };
  if (b.i >= b.order.length) {
    const last = b.order[b.order.length - 1];
    let order = shuffle(ids, rnd);
    if (order.length > 1 && order[0] === last) order = [...order.slice(1), order[0]];
    b = { order, i: 0 };
  }
  return { id: b.order[b.i], bag: { order: b.order, i: b.i + 1 } };
}

// ---------- Persian quick-add parser ----------

export interface QuickParse {
  title: string;
  dayOffset?: number;
  time?: string;
  duration?: number;
}

const NUM = '([0-9۰-۹]{1,3})';
const toN = (s: string) => +s.replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0));

/** "جلسه فردا ساعت ۱۰ به مدت ۱ ساعت" -> title "جلسه", tomorrow, 10:00, 60 min. */
export function parseQuick(input: string): QuickParse {
  let s = ' ' + input + ' ';
  const out: QuickParse = { title: '' };
  const day: [RegExp, number][] = [[/\sپس[‌ ]?فردا\s/, 2], [/\sفردا\s/, 1], [/\sامروز\s/, 0]];
  for (const [re, off] of day) {
    if (re.test(s)) {
      out.dayOffset = off;
      s = s.replace(re, ' ');
      break;
    }
  }
  const dur = new RegExp('\\s(?:به\\s*مدت|برای)\\s*' + NUM + '\\s*(دقیقه|ساعت)').exec(s);
  if (dur) {
    out.duration = toN(dur[1]) * (dur[2] === 'ساعت' ? 60 : 1);
    s = s.replace(dur[0], ' ');
  }
  const tm = new RegExp('\\sساعت\\s*' + NUM + '(?:[:٫.]' + '([0-9۰-۹]{2}))?(\\s*(?:بعدازظهر|عصر|شب))?').exec(s);
  if (tm) {
    let h = toN(tm[1]);
    const m = tm[2] ? toN(tm[2]) : 0;
    if (tm[3] && h < 12) h += 12;
    if (h <= 23 && m <= 59) out.time = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    s = s.replace(tm[0], ' ');
  }
  out.title = s.replace(/\s+/g, ' ').trim();
  return out;
}

// ---------- Backups ----------

/** FNV-1a 32-bit hash of a string, as 8 hex chars. Used to skip backups when nothing changed. */
export function hashString(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Stable JSON (sorted keys) so the same data always gives the same hash. */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  const o = v as Record<string, unknown>;
  return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stableStringify(o[k])).join(',') + '}';
}

export interface Snapshot {
  at: string;
  hash: string;
  version: string;
  data: object;
}

export const KEEP_SNAPSHOTS = 5;

/**
 * Decides whether an automatic backup is due and adds it.
 * Returns the new list, or null when nothing should be written (off, not due, or unchanged data).
 */
export function autoSnapshot(
  list: Snapshot[],
  data: object,
  hash: string,
  version: string,
  now: Date,
  intervalDays: number,
  lastAt: string | undefined,
  force = false,
): Snapshot[] | null {
  if (!force) {
    if (intervalDays <= 0) return null;
    if (lastAt && now.getTime() - new Date(lastAt).getTime() < intervalDays * 86400000) return null;
  }
  if (list.length && list[0].hash === hash) return null;
  return [{ at: now.toISOString(), hash, version, data }, ...list].slice(0, KEEP_SNAPSHOTS);
}

/** Should we remind the user to export a backup file? */
export function exportDue(intervalDays: number, lastExportAt: string | undefined, lastExportHash: string | undefined, hash: string, now: Date, createdAt?: string): boolean {
  if (intervalDays <= 0 || lastExportHash === hash) return false;
  const since = lastExportAt ?? createdAt;
  if (!since) return true;
  return now.getTime() - new Date(since).getTime() >= intervalDays * 86400000;
}

// ---------- Navigation ----------

/** The bottom bar shows on every screen after onboarding (the print stylesheet hides it on paper). */
export function showNavFor(url: string, onboarded: boolean): boolean {
  if (!onboarded) return false;
  const path = url.split('?')[0].split('#')[0];
  return !(path === '/welcome' || path.startsWith('/welcome/'));
}

/** Which mode a screen belongs to (null = shared screen such as Profile). */
export function modeForUrl(url: string): 'tasky' | 'period' | null {
  const path = url.split('?')[0].split('#')[0];
  if (path === '/period' || path.startsWith('/period/')) return 'period';
  if (['/today', '/calendar', '/dashboard'].some((p) => path === p || path.startsWith(p + '/'))) return 'tasky';
  return null;
}
