import { Injectable, computed, signal } from '@angular/core';
import { dbAll, dbClear, dbSet, dbSetMany, requestPersistence } from './db';
import { APP_VERSION } from './version';
import { DateKey, addDays, todayKey } from './jalali';
import {
  CATEGORIES, Category, Cycle, DEFAULT_SETTINGS, DayLog, MonthSummary, PeriodSettings, PersonalOccasion, Profile, Progress,
  Series, Settings, Task, UNKNOWN_CATEGORY, UnscheduledTask, uid,
} from './models';
import type { ImportedTask } from './task-share';
import { Bag, Snapshot, hashString, materializeSeries, purgeTasks, stableStringify, touchStreak } from './logic';
import { applyRetention, sortCycles } from './cycle';

export const SCHEMA_VERSION = 2;

type Keys =
  | 'profile' | 'settings' | 'tasks' | 'unscheduledTasks' | 'series' | 'occasions' | 'progress' | 'summaries'
  | 'cycles' | 'logs' | 'periodSettings' | 'bags';

/** Single source of truth. Every mutation goes through a method here and is persisted to IndexedDB. */
@Injectable({ providedIn: 'root' })
export class Store {
  readonly ready = signal(false);
  readonly persisted = signal(false);
  /** Ticks every minute so time-based views refresh. */
  readonly now = signal(new Date());
  readonly today = computed(() => {
    const d = this.now();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  });

  readonly profile = signal<Profile | null>(null);
  readonly settings = signal<Settings>({ ...DEFAULT_SETTINGS });
  readonly tasks = signal<Task[]>([]);
  readonly unscheduledTasks = signal<UnscheduledTask[]>([]);
  readonly series = signal<Series[]>([]);
  readonly occasions = signal<PersonalOccasion[]>([]);
  readonly progress = signal<Progress>({ totalDone: 0, streak: 0, bestStreak: 0 });
  readonly summaries = signal<MonthSummary[]>([]);
  readonly cycles = signal<Cycle[]>([]);
  readonly logs = signal<Record<string, DayLog>>({});
  readonly periodSettings = signal<PeriodSettings>({ cycleLength: 28, periodLength: 5 });
  readonly bags = signal<Record<string, Bag>>({});

  readonly isFemale = computed(() => this.profile()?.gender === 'female');
  readonly mode = computed(() => (this.isFemale() ? this.settings().mode : 'tasky'));

  async init(): Promise<void> {
    const all = await dbAll();
    const get = <T>(k: Keys, d: T): T => (all[k] as T) ?? d;
    this.profile.set(get<Profile | null>('profile', null));
    this.settings.set({ ...DEFAULT_SETTINGS, ...get<Partial<Settings>>('settings', {}) });
    this.tasks.set(get('tasks', []));
    this.unscheduledTasks.set(get('unscheduledTasks', []));
    this.series.set(get('series', []));
    this.occasions.set(get('occasions', []));
    this.progress.set(get('progress', { totalDone: 0, streak: 0, bestStreak: 0 }));
    this.summaries.set(get('summaries', []));
    this.cycles.set(get('cycles', []));
    this.logs.set(get('logs', {}));
    this.periodSettings.set(get('periodSettings', { cycleLength: 28, periodLength: 5 }));
    this.bags.set(get('bags', {}));
    this.housekeeping();
    this.ready.set(true);
    const refreshTime = () => {
      const before = this.today();
      this.now.set(new Date());
      if (this.today() !== before) this.housekeeping();
    };
    setInterval(refreshTime, 30000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshTime();
    });
    if (this.profile()?.onboarded) this.persisted.set(await requestPersistence());
  }

  /** Daily: purge old tasks, keep 6 cycles, create upcoming repeat instances. */
  housekeeping(): void {
    const today = todayKey();
    const p = purgeTasks(this.tasks(), this.summaries(), today);
    const extra = materializeSeries(this.series(), p.tasks, today, 14);
    if (p.removed || extra.length) {
      this.tasks.set([...p.tasks, ...extra]);
      this.save('tasks');
    }
    if (p.removed) {
      this.summaries.set(p.summaries);
      this.save('summaries');
    }
    const r = applyRetention(this.cycles(), this.logs());
    if (r.cycles.length !== this.cycles().length || Object.keys(r.logs).length !== Object.keys(this.logs()).length) {
      this.cycles.set(r.cycles);
      this.logs.set(r.logs);
      this.save('cycles');
      this.save('logs');
    }
  }

  save(k: Keys): void {
    const map: Record<Keys, () => unknown> = {
      profile: this.profile, settings: this.settings, tasks: this.tasks, series: this.series,
      unscheduledTasks: this.unscheduledTasks,
      occasions: this.occasions, progress: this.progress, summaries: this.summaries, cycles: this.cycles,
      logs: this.logs, periodSettings: this.periodSettings, bags: this.bags,
    };
    dbSet(k, map[k]()).catch((e) => console.error('save failed', k, e));
  }

  // ---------- profile & settings ----------

  setProfile(p: Profile): void {
    this.profile.set(p);
    this.save('profile');
  }

  patchSettings(patch: Partial<Settings>): void {
    this.settings.update((s) => ({ ...s, ...patch }));
    this.save('settings');
  }

  async finishOnboarding(): Promise<void> {
    const p = this.profile();
    if (p) this.setProfile({ ...p, onboarded: true });
    this.persisted.set(await requestPersistence());
  }

  // ---------- tasks ----------

  /** Built-in + custom categories. */
  readonly categories = computed<Category[]>(() => [...CATEGORIES, ...(this.settings().customCats ?? [])]);

  catOf(id: string): Category {
    return this.categories().find((c) => c.id === id) ?? UNKNOWN_CATEGORY;
  }

  addCategory(title: string, color: string): Category {
    const c: Category = { id: 'c-' + uid(), title: title.trim().slice(0, 20), color };
    this.patchSettings({ customCats: [...(this.settings().customCats ?? []), c] });
    return c;
  }

  deleteCategory(id: string): void {
    this.patchSettings({ customCats: (this.settings().customCats ?? []).filter((c) => c.id !== id) });
  }

  /** Bell state: already sent to the phone calendar (task itself or its repeating series). */
  inCalendar(t: Task): boolean {
    return !!t.calAddedAt || (!!t.seriesId && !!this.series().find((s) => s.id === t.seriesId)?.calAddedAt);
  }

  markInCalendar(t: Task): void {
    const at = new Date().toISOString();
    if (t.seriesId) {
      this.series.update((x) => x.map((s) => (s.id === t.seriesId ? { ...s, calAddedAt: at } : s)));
      this.save('series');
    } else this.updateTask(t.id, { calAddedAt: at });
  }

  /** Adds tasks shared by someone else (new ids, not done), plus repeating ones as new series. */
  importTasks(items: ImportedTask[], from: string): number {
    let n = 0;
    for (const it of items) {
      const exists = this.tasks().some((t) => t.title === it.title && t.date === it.date && t.time === it.time);
      if (exists) continue;
      const base = { title: it.title, date: it.date, time: it.time, duration: it.duration, category: it.category, alarmLead: it.alarmLead, ...(it.note ? { note: it.note } : {}) };
      if (it.repeat && it.repeat.rule !== 'none') {
        const made = this.addSeries({ ...base, startDate: it.date, rule: it.repeat.rule, weekday: it.repeat.weekday });
        if (from) {
          const ids = new Set(made.map((m) => m.id));
          this.tasks.update((ts) => ts.map((t) => (ids.has(t.id) ? { ...t, from } : t)));
          this.save('tasks');
        }
      } else {
        const t = this.addTask(base);
        if (from) this.updateTask(t.id, { from });
      }
      n++;
    }
    return n;
  }

  tasksOn(date: DateKey): Task[] {
    return this.tasks()
      .filter((t) => t.date === date)
      .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
  }

  addTask(t: Omit<Task, 'id' | 'createdAt' | 'done'>): Task {
    const task: Task = { ...t, id: uid(), done: false, createdAt: new Date().toISOString() };
    this.tasks.update((ts) => [...ts, task]);
    this.save('tasks');
    return task;
  }

  addUnscheduledTask(title: string): void {
    const text = title.trim().slice(0, 80);
    if (!text) return;
    this.unscheduledTasks.update((tasks) => [...tasks, { id: uid(), title: text, done: false }]);
    this.save('unscheduledTasks');
  }

  setUnscheduledTaskDone(id: string, done: boolean): void {
    this.unscheduledTasks.update((tasks) => tasks.map((task) => (task.id === id ? { ...task, done } : task)));
    this.save('unscheduledTasks');
  }

  deleteUnscheduledTask(id: string): void {
    this.unscheduledTasks.update((tasks) => tasks.filter((task) => task.id !== id));
    this.save('unscheduledTasks');
  }

  async scheduleTask(id: string, plan: Omit<Task, 'id' | 'done' | 'createdAt'>): Promise<boolean> {
    const source = this.unscheduledTasks().find((task) => task.id === id);
    if (!source) return false;
    const task: Task = { ...plan, id, done: source.done, createdAt: new Date().toISOString() };
    const tasks = [...this.tasks(), task];
    const unscheduledTasks = this.unscheduledTasks().filter((item) => item.id !== id);
    const progress = this.progress();
    const nextProgress = source.done ? { ...progress, totalDone: progress.totalDone + 1 } : null;
    await dbSetMany({ tasks, unscheduledTasks, ...(nextProgress ? { progress: nextProgress } : {}) });
    this.tasks.set(tasks);
    this.unscheduledTasks.set(unscheduledTasks);
    if (nextProgress) this.progress.set(nextProgress);
    return true;
  }

  addSeries(s: Omit<Series, 'id' | 'active'>): Task[] {
    const series: Series = { ...s, id: uid(), active: true };
    this.series.update((x) => [...x, series]);
    this.save('series');
    const made = materializeSeries([series], this.tasks(), s.startDate, 14);
    this.tasks.update((ts) => [...ts, ...made]);
    this.save('tasks');
    return made;
  }

  stopSeries(seriesId: string): void {
    const today = todayKey();
    this.series.update((x) => x.map((s) => (s.id === seriesId ? { ...s, active: false } : s)));
    this.tasks.update((ts) => ts.filter((t) => !(t.seriesId === seriesId && !t.done && t.date >= today)));
    this.save('series');
    this.save('tasks');
  }

  updateTask(id: string, patch: Partial<Task>): void {
    this.tasks.update((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    this.save('tasks');
  }

  deleteTask(id: string): void {
    this.tasks.update((ts) => ts.filter((t) => t.id !== id));
    this.save('tasks');
  }

  /** Returns true when the task became done. */
  toggleDone(id: string): boolean {
    const t = this.tasks().find((x) => x.id === id);
    if (!t) return false;
    const done = !t.done;
    this.updateTask(id, { done, doneAt: done ? new Date().toISOString() : undefined });
    this.progress.update((p) => {
      const next = { ...p, totalDone: Math.max(0, p.totalDone + (done ? 1 : -1)) };
      return done ? touchStreak(next, todayKey()) : next;
    });
    this.save('progress');
    return done;
  }

  moveToTomorrow(id: string): void {
    const t = this.tasks().find((x) => x.id === id);
    if (t) this.updateTask(id, { date: addDays(t.date < todayKey() ? todayKey() : t.date, 1), seriesId: undefined });
  }

  // ---------- personal occasions ----------

  saveOccasion(o: PersonalOccasion): void {
    this.occasions.update((xs) => (xs.some((x) => x.id === o.id) ? xs.map((x) => (x.id === o.id ? o : x)) : [...xs, o]));
    this.save('occasions');
  }

  deleteOccasion(id: string): void {
    this.occasions.update((xs) => xs.filter((x) => x.id !== id));
    this.save('occasions');
  }

  // ---------- period ----------

  setPeriodSettings(p: PeriodSettings): void {
    this.periodSettings.set(p);
    this.save('periodSettings');
  }

  startPeriod(date: DateKey): void {
    const cycles = sortCycles(this.cycles()).filter((c) => c.start !== date);
    // Close the previous open cycle if needed.
    const prev = cycles[cycles.length - 1];
    if (prev && !prev.end && prev.start < date) {
      const fallbackEnd = addDays(prev.start, this.periodSettings().periodLength - 1);
      prev.end = fallbackEnd < date ? fallbackEnd : addDays(date, -1);
    }
    this.cycles.set(sortCycles([...cycles, { start: date }]));
    this.retainAndSaveCycles();
  }

  endPeriod(date: DateKey): void {
    const cycles = sortCycles(this.cycles());
    const c = [...cycles].reverse().find((x) => x.start <= date);
    if (!c) return;
    this.cycles.set(cycles.map((x) => (x === c ? { ...x, end: date } : x)));
    this.retainAndSaveCycles();
  }

  setCycles(cycles: Cycle[]): void {
    this.cycles.set(sortCycles(cycles));
    this.retainAndSaveCycles();
  }

  private retainAndSaveCycles(): void {
    const r = applyRetention(this.cycles(), this.logs());
    this.cycles.set(r.cycles);
    this.logs.set(r.logs);
    this.save('cycles');
    this.save('logs');
  }

  saveLog(log: DayLog): void {
    this.logs.update((l) => ({ ...l, [log.date]: log }));
    this.save('logs');
  }

  // ---------- quotes ----------

  setBag(cat: string, bag: Bag): void {
    this.bags.update((b) => ({ ...b, [cat]: bag }));
    this.save('bags');
  }

  // ---------- backup ----------

  /** Everything needed to restore the app. Never contains the PIN. */
  backupData(): Record<string, unknown> {
    return {
      profile: this.profile(), settings: { ...this.settings(), pin: undefined }, tasks: this.tasks(),
      unscheduledTasks: this.unscheduledTasks(),
      series: this.series(), occasions: this.occasions(), progress: this.progress(), summaries: this.summaries(),
      cycles: this.cycles(), logs: this.logs(), periodSettings: this.periodSettings(), bags: this.bags(),
    };
  }

  /** Hash of the user's data, ignoring backup bookkeeping and quote rotation, to detect real changes. */
  dataHash(): string {
    const d = this.backupData();
    const s = { ...(d['settings'] as Record<string, unknown>) };
    for (const k of ['lastBackupAt', 'lastSnapshotAt', 'lastSnapshotHash', 'lastExportHash', 'backupFailedAt']) delete s[k];
    return hashString(stableStringify({ ...d, settings: s, bags: undefined }));
  }

  exportData(): object {
    return { app: 'tasky', schema: SCHEMA_VERSION, version: APP_VERSION, exportedAt: new Date().toISOString(), data: this.backupData() };
  }

  async importData(json: unknown): Promise<void> {
    const o = json as { app?: string; schema?: number; data?: Record<string, unknown> };
    if (!o || o.app !== 'tasky' || !o.data || typeof o.data !== 'object') throw new Error('این فایل پشتیبان تسکی نیست.');
    if ((o.schema ?? 0) > SCHEMA_VERSION) throw new Error('این پشتیبان با نسخه‌ی جدیدتری از تسکی ساخته شده.');
    const keepPin = this.settings().pin; // a PIN set on THIS device stays; a PIN inside a backup never comes back
    const snapshots = (await dbAll())['snapshots'];
    await dbClear();
    for (const [k, v] of Object.entries(o.data)) {
      if (k === 'settings') continue;
      await dbSet(k, v);
    }
    const settings = { ...((o.data['settings'] as object) ?? {}), pin: keepPin };
    await dbSet('settings', settings);
    if (snapshots) await dbSet('snapshots', snapshots);
  }

  // ---------- automatic snapshots (kept inside the app) ----------

  async snapshots(): Promise<Snapshot[]> {
    return ((await dbAll())['snapshots'] as Snapshot[]) ?? [];
  }

  async saveSnapshots(list: Snapshot[]): Promise<void> {
    await dbSet('snapshots', list);
  }

  async wipe(): Promise<void> {
    await dbClear();
  }
}
