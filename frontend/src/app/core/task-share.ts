/**
 * Sharing tasks between people: a small JSON file ("kind": "tasks") sent through the share sheet,
 * and its import on the other phone. Pure functions (unit-tested in scripts/selftest.ts).
 */
import { DateKey, jalaliOfKey } from './jalali';
import { CATEGORIES, Category, RepeatRule, Series, Task } from './models';

export interface ImportedTask {
  title: string;
  date: DateKey;
  time: string;
  duration: number;
  category: string;
  alarmLead: number;
  note?: string;
  repeat?: { rule: RepeatRule; weekday?: number };
}

export interface TaskShareFile {
  app: 'tasky';
  kind: 'tasks';
  v: 1;
  from: string;
  exportedAt: string;
  categories: Category[];
  tasks: ImportedTask[];
}

export function buildTaskShare(tasks: Task[], series: Series[], allCats: Category[], from: string, now = new Date()): TaskShareFile {
  const usedCustom = new Set(tasks.map((t) => t.category).filter((c) => !CATEGORIES.some((b) => b.id === c)));
  return {
    app: 'tasky',
    kind: 'tasks',
    v: 1,
    from: from.trim(),
    exportedAt: now.toISOString(),
    categories: allCats.filter((c) => usedCustom.has(c.id)),
    tasks: tasks.map((t) => {
      const s = t.seriesId ? series.find((x) => x.id === t.seriesId) : undefined;
      return {
        title: t.title,
        date: t.date,
        time: t.time,
        duration: t.duration,
        category: t.category,
        alarmLead: t.alarmLead,
        ...(t.note ? { note: t.note } : {}),
        ...(s && s.rule !== 'none' ? { repeat: { rule: s.rule, ...(s.weekday !== undefined ? { weekday: s.weekday } : {}) } } : {}),
      };
    }),
  };
}

export function taskShareFileName(today: DateKey): string {
  const j = jalaliOfKey(today);
  return 'Tasky-tasks-' + j.jy + '-' + String(j.jm).padStart(2, '0') + '-' + String(j.jd).padStart(2, '0') + '.json';
}

const RULES: RepeatRule[] = ['none', 'daily', 'weekdays', 'weekly'];
const isKey = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s: unknown) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export class TaskShareError extends Error {}

/**
 * Validates a shared file. Custom categories are matched by title to the receiver's own
 * (or created via `addCategory`); unknown ids fall back to «شخصی».
 */
export function parseTaskShare(
  json: unknown,
  myCats: Category[],
  addCategory: (title: string, color: string) => Category,
): { from: string; items: ImportedTask[] } {
  const o = json as Partial<TaskShareFile> & { data?: unknown };
  if (o && (o as { app?: string }).app === 'tasky' && o.data && !o.kind) {
    throw new TaskShareError('این فایل پشتیبان کامل تسکی است؛ برای بازیابی، از پروفایل استفاده کن.');
  }
  if (!o || o.app !== 'tasky' || o.kind !== 'tasks' || !Array.isArray(o.tasks)) {
    throw new TaskShareError('این فایل، فایل کارهای اشتراکی تسکی نیست.');
  }
  const idMap = new Map<string, string>();
  for (const c of Array.isArray(o.categories) ? o.categories : []) {
    if (!c || typeof c.id !== 'string' || typeof c.title !== 'string') continue;
    const mine = myCats.find((m) => m.title.trim() === c.title.trim());
    idMap.set(c.id, mine ? mine.id : addCategory(c.title, typeof c.color === 'string' ? c.color : '#94A3B8').id);
    if (!mine) myCats = [...myCats, { id: idMap.get(c.id)!, title: c.title, color: c.color }];
  }
  const items: ImportedTask[] = [];
  for (const t of o.tasks) {
    if (!t || typeof t.title !== 'string' || !t.title.trim() || !isKey(t.date) || !isTime(t.time)) continue;
    let cat = typeof t.category === 'string' ? t.category : 'personal';
    if (idMap.has(cat)) cat = idMap.get(cat)!;
    else if (!myCats.some((c) => c.id === cat)) cat = 'personal';
    const rule = t.repeat && RULES.includes(t.repeat.rule) ? t.repeat.rule : 'none';
    items.push({
      title: t.title.trim().slice(0, 80),
      date: t.date,
      time: t.time,
      duration: Number.isFinite(t.duration) && t.duration > 0 && t.duration <= 1440 ? Math.round(t.duration) : 30,
      category: cat,
      alarmLead: Number.isFinite(t.alarmLead) && t.alarmLead >= -1 && t.alarmLead <= 1440 ? t.alarmLead : 10,
      ...(typeof t.note === 'string' && t.note.trim() ? { note: t.note.slice(0, 500) } : {}),
      ...(rule !== 'none' ? { repeat: { rule, ...(Number.isInteger(t.repeat?.weekday) ? { weekday: t.repeat!.weekday } : {}) } } : {}),
    });
  }
  if (!items.length) throw new TaskShareError('کاری در این فایل پیدا نشد.');
  return { from: typeof o.from === 'string' ? o.from.trim().slice(0, 30) : '', items };
}
