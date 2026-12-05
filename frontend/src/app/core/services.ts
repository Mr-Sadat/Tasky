import { FileSaver, SaveResult } from './files';
import { partnerChance, partnerLinesFor, renderPartnerLine } from './partner';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Store } from './store.service';
import { dbAll, dbSet } from './db';
import { DateKey, addDays, dateAt, formatLong, jalaliOfKey, persianWeekday, todayKey } from './jalali';
import { IcsEvent, buildIcs } from './ics';
import { PersonalOccasion, Phase, Task } from './models';
import { drawFromBag, nextOccurrence } from './logic';

// =====================================================================
// Official occasions (from data/occasions/<year>.json, cached offline)
// =====================================================================

export interface DayOccasion {
  title: string;
  holiday: boolean;
  personal?: PersonalOccasion;
  estimated?: boolean;
}

interface OccasionFile {
  year: number;
  days: Record<string, [string, number, number?][]>;
}

@Injectable({ providedIn: 'root' })
export class OccasionsService {
  private store = inject(Store);
  private files = signal<Record<number, OccasionFile>>({});

  async load(): Promise<void> {
    const cached = await dbAll();
    const files: Record<number, OccasionFile> = {};
    for (const [k, v] of Object.entries(cached)) if (k.startsWith('occ:')) files[+k.slice(4)] = v as OccasionFile;
    this.files.set(files);
    const jy = jalaliOfKey(todayKey()).jy;
    for (const y of [jy, jy + 1]) {
      try {
        const res = await fetch('data/occasions/' + y + '.json', { cache: 'no-cache' });
        if (!res.ok) continue;
        const f = (await res.json()) as OccasionFile;
        this.files.update((x) => ({ ...x, [y]: f }));
        dbSet('occ:' + y, f);
      } catch {
        /* offline: keep cached copy */
      }
    }
  }

  /** Official + personal occasions for a day; personal first. */
  on(date: DateKey): DayOccasion[] {
    const j = jalaliOfKey(date);
    const out: DayOccasion[] = [];
    for (const o of this.store.occasions()) {
      if (o.jm === j.jm && o.jd === j.jd) out.push({ title: o.title, holiday: false, personal: o });
    }
    const f = this.files()[j.jy];
    const key = (j.jm < 10 ? '0' : '') + j.jm + '-' + (j.jd < 10 ? '0' : '') + j.jd;
    for (const [title, h, est] of f?.days[key] ?? []) out.push({ title, holiday: !!h, estimated: !!est });
    // Chaharshanbe Suri: the evening of the last Tuesday of Esfand (computed, the dataset has no weekdays).
    if (j.jm === 12 && persianWeekday(date) === 3 && jalaliOfKey(addDays(date, 7)).jm === 1) {
      out.push({ title: 'چهارشنبه‌سوری (شب)', holiday: false });
    }
    return out;
  }

  isHoliday(date: DateKey): boolean {
    return persianWeekday(date) === 6 || this.on(date).some((o) => o.holiday);
  }

  hasData(jy: number): boolean {
    return !!this.files()[jy];
  }

  /** Personal occasions that are coming up and inside their reminder window. */
  readonly upcoming = computed(() => {
    const today = this.store.today();
    return this.store
      .occasions()
      .map((o) => ({ o, ...nextOccurrence(o, today) }))
      .filter((x) => x.days === 0 || x.o.remindDays.some((d) => x.days <= d))
      .sort((a, b) => a.days - b.days);
  });
}

// =====================================================================
// Motivational quotes
// =====================================================================

interface QuoteFile {
  categories: { id: string; title: string; mode: string }[];
  quotes: { id: string; cat: string; text: string; author?: string }[];
}

export interface Quote {
  text: string;
  author?: string;
  cat: string;
}

@Injectable({ providedIn: 'root' })
export class QuotesService {
  private store = inject(Store);
  private file = signal<QuoteFile | null>(null);
  private daily = signal<Record<string, Quote>>({});

  async load(): Promise<void> {
    const stored = await dbAll();
    // Restore today's picks before a page can draw from the cached catalog.
    const daily = stored['quotes:daily'] as Record<string, Quote> | undefined;
    if (daily) this.daily.set(daily);
    const cached = stored['quotes:file'] as QuoteFile | undefined;
    if (cached) this.file.set(cached);
    try {
      const res = await fetch('data/quotes.json', { cache: 'no-cache' });
      if (res.ok) {
        const f = (await res.json()) as QuoteFile;
        this.file.set(f);
        dbSet('quotes:file', f);
      }
    } catch {
      /* offline */
    }
  }

  /** Draws the next unseen quote of a category. */
  draw(cat: string): Quote | null {
    const f = this.file();
    if (!f) return null;
    const list = f.quotes.filter((q) => q.cat === cat);
    const { id, bag } = drawFromBag(this.store.bags()[cat], list.map((q) => q.id));
    if (!id) return null;
    this.store.setBag(cat, bag);
    const q = list.find((x) => x.id === id)!;
    return { text: q.text, author: q.author, cat };
  }

  /** One quote per slot per day (stable through the day, new tomorrow). */
  dailyFor(slot: string, cats: string[]): Quote | null {
    const key = this.store.today() + '|' + slot;
    const have = this.daily()[key];
    if (have) return have;
    if (!this.file()) return null;
    const q = this.partnerFor(slot) ?? this.draw(cats[Math.floor(Math.random() * cats.length)]);
    if (q) {
      const today = this.store.today();
      const kept: Record<string, Quote> = {};
      for (const [k, v] of Object.entries(this.daily())) if (k.startsWith(today)) kept[k] = v;
      kept[key] = q;
      this.daily.set(kept);
      dbSet('quotes:daily', kept);
    }
    return q;
  }

  readonly loaded = computed(() => !!this.file());

  /** In Period Mode, sometimes a line with the partner's name (only when one was entered). */
  private partnerFor(slot: string): Quote | null {
    const p = this.store.profile();
    if (!slot.startsWith('period-') || !p?.partner?.trim()) return null;
    const phase = slot.slice(7) as Phase;
    if (Math.random() >= partnerChance(phase)) return null;
    const lines = partnerLinesFor(phase);
    const cat = 'partner-' + phase;
    const { id, bag } = drawFromBag(this.store.bags()[cat], lines.map((l) => l.id));
    if (!id) return null;
    this.store.setBag(cat, bag);
    return { text: renderPartnerLine(lines.find((l) => l.id === id)!.text, p.partner, p.name), cat: 'partner' };
  }

  /** Refresh personalized picks after the names change, keeping the Tasky quote. */
  resetPeriodQuotes(): void {
    const tasky = this.store.today() + '|tasky';
    const quote = this.daily()[tasky];
    const kept = quote ? { [tasky]: quote } : {};
    this.daily.set(kept);
    dbSet('quotes:daily', kept);
  }

  taskyCats(): string[] {
    const g = this.store.profile()?.gender === 'male' ? 'tasky_men' : 'tasky_women';
    const h = new Date().getHours();
    const time = h < 11 ? 'morning' : h >= 20 ? 'evening_review' : 'focus';
    return [g, g, time, 'proverbs'];
  }

  phaseCats(phase: Phase): string[] {
    return [phase, phase, phase === 'ovulation' ? 'ovulation' : phase];
  }
}

// =====================================================================
// Add to phone calendar (.ics) — the phone's own Calendar rings the alarm
// =====================================================================

@Injectable({ providedIn: 'root' })
export class CalendarExport {
  taskEvent(t: Task): IcsEvent {
    const alarms = t.alarmLead < 0 ? [] : t.alarmLead === 0 ? [0] : [t.alarmLead, 0];
    return {
      uid: 'task-' + t.id,
      title: t.title,
      date: t.date,
      time: t.time,
      duration: t.duration,
      description: 'تسکی · ' + formatLong(t.date),
      alarms,
    };
  }

  occasionEvents(o: PersonalOccasion, today: DateKey): IcsEvent[] {
    // The next 3 yearly occurrences (Jalali dates drift against the Gregorian calendar).
    const out: IcsEvent[] = [];
    let from = today;
    for (let i = 0; i < 3; i++) {
      const n = nextOccurrence(o, from);
      out.push({
        uid: 'occ-' + o.id + '-' + n.date,
        title: o.title,
        date: n.date,
        description: 'یادآوری تسکی',
        alarms: [...new Set([0, ...o.remindDays])],
        allDayAlarmHour: '09:00',
      });
      from = addDays(n.date, 1);
    }
    return out;
  }

  /** Must be called synchronously inside a tap handler so iOS accepts the download. */
  open(events: IcsEvent[], name = 'tasky'): void {
    if (!events.length) return;
    const ics = buildIcs(events);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name + '.ics';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

// =====================================================================
// In-app alarm while Tasky is open
// =====================================================================

export interface ActiveAlarm {
  task: Task;
  kind: 'lead' | 'start';
}

@Injectable({ providedIn: 'root' })
export class AlarmService {
  private store = inject(Store);
  readonly active = signal<ActiveAlarm | null>(null);
  private fired = new Set<string>();
  private audio: AudioContext | null = null;

  start(): void {
    setInterval(() => this.check(), 15000);
    setTimeout(() => this.check(), 3000);
    // Unlock audio on the first tap (iOS requires a gesture).
    const unlock = () => {
      try {
        this.audio ??= new AudioContext();
        this.audio.resume();
      } catch {
        /* no audio */
      }
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
  }

  private check(): void {
    if (!this.store.settings().notifyInApp || this.active()) return;
    const now = Date.now();
    const today = todayKey();
    for (const t of this.store.tasksOn(today)) {
      if (t.done || t.alarmLead < 0) continue;
      const start = dateAt(t.date, t.time).getTime();
      const marks: [string, number, 'lead' | 'start'][] = [['start', start, 'start']];
      if (t.alarmLead > 0) marks.push(['lead', start - t.alarmLead * 60000, 'lead']);
      for (const [tag, at, kind] of marks) {
        const key = t.id + tag + t.date + t.time;
        if (this.fired.has(key)) continue;
        if (now >= at && now - at < 5 * 60000) {
          this.fired.add(key);
          this.ring({ task: t, kind });
          return;
        }
        if (now - at >= 5 * 60000) this.fired.add(key);
      }
    }
  }

  ring(a: ActiveAlarm): void {
    this.active.set(a);
    try {
      navigator.vibrate?.([300, 150, 300, 150, 600]);
    } catch {
      /* ignore */
    }
    this.beep();
    if ('Notification' in window && Notification.permission === 'granted') {
      navigator.serviceWorker?.getRegistration().then((r) =>
        r?.showNotification(a.task.title, {
          body: a.kind === 'lead' ? 'تا ' + a.task.alarmLead + ' دقیقه دیگه شروع می‌شه' : 'الان وقتشه!',
          icon: 'icons/icon-192.png',
          tag: a.task.id,
        }),
      );
    }
  }

  private beep(): void {
    try {
      this.audio ??= new AudioContext();
      const ctx = this.audio;
      [0, 0.45, 0.9].forEach((t0) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + t0);
        g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t0 + 0.35);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + t0);
        o.stop(ctx.currentTime + t0 + 0.4);
      });
    } catch {
      /* no audio */
    }
  }

  dismiss(): void {
    this.active.set(null);
  }
}

// =====================================================================
// PIN lock
// =====================================================================

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

@Injectable({ providedIn: 'root' })
export class LockService {
  private store = inject(Store);
  readonly locked = signal(false);
  private hiddenAt = 0;

  start(): void {
    if (this.store.settings().pin) this.locked.set(true);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.hiddenAt = Date.now();
      else if (
        this.store.settings().pin &&
        this.hiddenAt &&
        Date.now() - this.hiddenAt > this.store.settings().lockAfterSec * 1000
      ) {
        this.locked.set(true);
      }
    });
  }

  async setPin(pin: string): Promise<void> {
    const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
    this.store.patchSettings({ pin: { salt, hash: await sha256(salt + pin) } });
  }

  clearPin(): void {
    this.store.patchSettings({ pin: undefined });
    this.locked.set(false);
  }

  async verify(pin: string): Promise<boolean> {
    const p = this.store.settings().pin;
    if (!p) return true;
    const ok = (await sha256(p.salt + pin)) === p.hash;
    if (ok) this.locked.set(false);
    return ok;
  }
}

// =====================================================================
// Files: JSON backup download / import, print
// =====================================================================

@Injectable({ providedIn: 'root' })
export class BackupService {
  private store = inject(Store);
  private files = inject(FileSaver);

  fileName(): string {
    const j = jalaliOfKey(todayKey());
    const p = (n: number) => (n < 10 ? '0' : '') + n;
    return 'Tasky-backup-' + j.jy + '-' + p(j.jm) + '-' + p(j.jd) + '.json';
  }

  /**
   * Saves a backup file. On phones this opens the share sheet ("Save to Files" -> folder "Tasky").
   * Returns true when the file was handed over (shared or downloaded), false if the user cancelled.
   */
  async download(): Promise<boolean> {
    const hash = this.store.dataHash();
    const blob = new Blob([JSON.stringify(this.store.exportData(), null, 1)], { type: 'application/json' });
    const name = this.fileName();
    const file = new File([blob], name, { type: 'application/json' });
    const done = () => {
      this.store.patchSettings({ lastBackupAt: new Date().toISOString(), lastExportHash: hash, backupFailedAt: undefined });
      return true;
    };
    const r = await this.files.save(file, 'backup');
    if (r === 'cancelled') return false;
    this.lastResult.set(r);
    return done();
  }

  /** Where the last backup went (for the toast). */
  readonly lastResult = signal<SaveResult | null>(null);

  /** Auto backups on phones that allow folder access: write quietly into the "Tasky" folder. */
  async saveQuietly(): Promise<boolean> {
    const hash = this.store.dataHash();
    const file = new File([JSON.stringify(this.store.exportData(), null, 1)], this.fileName(), { type: 'application/json' });
    if (!(await this.files.saveQuietly(file, 'backup'))) return false;
    this.store.patchSettings({ lastBackupAt: new Date().toISOString(), lastExportHash: hash, backupFailedAt: undefined });
    return true;
  }

  async restore(file: File): Promise<void> {
    const text = await file.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error('فایل JSON معتبر نیست.');
    }
    await this.store.importData(json);
    location.hash = '#/';
    location.reload();
  }
}
