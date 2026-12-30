import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../core/store.service';
import { BackupService, Quote, QuotesService } from '../core/services';
import { AutoBackupService } from '../core/system';
import { MOODS, PHASE_INFO, Phase } from '../core/models';
import { WEEKDAYS_SHORT, addDays, diffDays, fa, formatLong, formatShort, persianWeekday, todayKey } from '../core/jalali';
import { computeStats, cycleNow, phaseForDay } from '../core/cycle';
import { PHASE_TIPS } from '../core/tips';
import { IconComponent, ModeSwitchComponent, Ui } from '../shared/ui';
import { JDateComponent } from '../shared/jdate.component';
import { MahgolComponent } from '../avatars/mahgol.component';

/** Period Mode dashboard: a quick visual overview. Detailed history lives in Reports. */
@Component({
  selector: 'tk-period-home',
  imports: [RouterLink, IconComponent, ModeSwitchComponent, JDateComponent, MahgolComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="topbar">
        <div>
          <div style="font-size: 17px; font-weight: 800">سلام، {{ store.profile()?.name }}</div>
          <div class="sub">{{ dateLabel() }}</div>
        </div>
        <tk-mode-switch />
      </header>

      @if (backups.exportDue()) {
        <button type="button" class="card soft row small" style="border: 0; text-align: right; width: 100%" (click)="backupNow()">
          <tk-icon name="download" [size]="18" /><span class="grow">وقت پشتیبان‌گیریه؛ با یه لمس در پوشه‌ی Tasky ذخیره کن.</span><tk-icon name="left" [size]="16" />
        </button>
      }

      @if (!now().hasData) {
        <section class="card col center" style="align-items: center; gap: 12px; padding: 20px">
          <tk-mahgol phase="follicular" moment="checkin" [size]="130" />
          <h2 class="h2">اولین روز آخرین پریودت کِی بود؟</h2>
          <div style="width: 100%"><tk-jdate [(value)]="firstStart" [yearsAhead]="0" /></div>
          <button class="btn btn-primary btn-block" type="button" (click)="store.startPeriod(firstStart()); ui.say('ثبت شد.')">ثبت</button>
        </section>
      } @else {
        <!-- Ring -->
        <div style="position: relative; width: min(312px, 100%); aspect-ratio: 1; align-self: center">
          <svg width="100%" height="100%" viewBox="-20 -20 312 312" style="display: block" role="img" [attr.aria-label]="'روز ' + fa(now().day) + ' از چرخه‌ی حدوداً ' + fa(now().length) + ' روزه'">
            @for (s of segs(); track $index) {
              <circle cx="136" cy="136" r="112" fill="none" [attr.stroke]="s.c" stroke-width="20" [attr.stroke-dasharray]="s.dash" [attr.transform]="s.rot" />
            }
            <circle [attr.cx]="marker().x" [attr.cy]="marker().y" r="15" fill="var(--surface)" stroke="var(--accent)" stroke-width="4" />
            @for (label of ringDays(); track label.day) {
              <text [attr.x]="label.x" [attr.y]="label.y" text-anchor="middle" dominant-baseline="central"
                [attr.fill]="label.active ? 'var(--accent)' : 'var(--sub)'"
                [attr.font-size]="label.active ? 13 : 11" [attr.font-weight]="label.active ? 850 : 500"
                aria-hidden="true">{{ fa(label.day) }}</text>
            }
          </svg>
          <div style="position: absolute; inset: 20%; border-radius: 50%; background: var(--glass-fill); box-shadow: 0 10px 30px var(--glass-shadow);
                      display: flex; flex-direction: column; align-items: center; justify-content: center">
            <tk-mahgol [phase]="now().phase" [size]="62" />
            <div class="sub">روز</div>
            <div style="font-size: 38px; font-weight: 800; line-height: 1.1">{{ fa(now().day) }}</div>
            <div class="small b" [style.color]="info().ink">{{ info().title }}</div>
          </div>
        </div>

        @if (now().lateBy > 0) {
          <div class="card warn small" style="line-height: 1.8">پریودت حدود <b>{{ fa(now().lateBy) }} روز</b> از زمان پیش‌بینی‌شده عقب‌تره. اگه شروع شده، ثبتش کن. تأخیرهای طولانی یا تکراری رو با پزشکت در میون بذار.</div>
        }

        <!-- Key numbers -->
        <div class="grid-2">
          <div class="card">
            <div class="muted">پریود بعدی</div>
            <div style="font-size: 22px; font-weight: 800; color: var(--accent)">{{ now().lateBy > 0 ? 'هر لحظه' : now().daysToNext === 0 ? 'امروز' : fa(now().daysToNext) + ' روز دیگه' }}</div>
            <div class="muted">حدود {{ short(now().nextStart!) }} · {{ nextRange() }}</div>
          </div>
          <div class="card">
            <div class="muted">پنجره‌ی باروری</div>
            <div style="font-size: 22px; font-weight: 800; color: #B45309">{{ fertileLabel() }}</div>
            <div class="muted">{{ short(now().fertileStart!) }} تا {{ short(now().fertileEnd!) }}</div>
          </div>
        </div>
        <div class="grid-3">
          <div class="card center" style="padding: 10px 6px"><div class="muted">میانگین چرخه</div><div class="b" style="font-size: 17px">{{ fa(stats().avgCycle) }} روز</div></div>
          <div class="card center" style="padding: 10px 6px"><div class="muted">میانگین پریود</div><div class="b" style="font-size: 17px">{{ fa(stats().avgPeriod) }} روز</div></div>
          <div class="card center" style="padding: 10px 6px"><div class="muted">نظم چرخه</div><div class="b" style="font-size: 17px" [style.color]="regularity().color">{{ regularity().label }}</div></div>
        </div>

        <!-- Cycle timeline -->
        <section class="card">
          <div class="between" style="margin-bottom: 10px">
            <h2 class="h2">مسیر این چرخه</h2>
            <span class="muted">{{ short(now().start!) }} تا {{ short(addDays(now().nextStart!, -1)) }}</span>
          </div>
          <div style="position: relative; height: 22px; display: flex; border-radius: 11px; overflow: hidden; direction: rtl" role="img" [attr.aria-label]="'امروز روز ' + fa(now().day)">
            @for (b of timeline(); track $index) {
              <div [style.flex]="b.days" [style.background]="b.color"></div>
            }
          </div>
          <div style="position: relative; height: 26px">
            <div style="position: absolute; top: -30px; width: 4px; height: 30px; background: var(--text); border-radius: 2px; transform: translateX(50%)" [style.right.%]="todayPos()"></div>
            <div class="small b" style="position: absolute; top: 4px; transform: translateX(50%); white-space: nowrap" [style.right.%]="todayPos()">امروز</div>
          </div>
          <div class="row" style="justify-content: center; gap: 12px; flex-wrap: wrap; font-size: 11px; color: var(--sub)">
            @for (p of legend; track p) {
              <span class="row" style="gap: 4px"><span class="dot" [style.background]="phaseInfo[p].color"></span>{{ legendLabel[p] }}</span>
            }
          </div>
        </section>
      }

      <!-- Check-in -->
      <a routerLink="/period/checkin" class="card row" style="background: var(--accent); color: #fff; text-decoration: none">
        <tk-icon name="smile" [size]="30" />
        <div class="grow">
          <div style="font-size: 15px; font-weight: 800">{{ loggedToday() ? 'حال امروزت ثبت شد ✓' : 'امروز چه حسی داری؟' }}</div>
          <div style="font-size: 12px; opacity: .88">{{ loggedToday() ? 'برای ویرایش بزن' : 'ثبت حال و علائم، کمتر از ۱۰ ثانیه' }}</div>
        </div>
        <tk-icon name="left" [size]="18" />
      </a>

      <!-- Last 7 days -->
      <section class="card">
        <div class="between" style="margin-bottom: 10px">
          <h2 class="h2">۷ روز اخیر</h2>
          <span class="muted">{{ fa(loggedDays()) }} روز ثبت شده</span>
        </div>
        <div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; text-align: center">
          @for (d of week(); track d.key) {
            <div class="col" style="gap: 4px; align-items: center">
              <span class="muted" [style.font-weight]="d.today ? 800 : 400">{{ d.wd }}</span>
              <span style="width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center"
                    [style.background]="d.moodColor" [attr.aria-label]="d.aria">
                @if (d.mood !== null) {
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path [attr.d]="mouths[d.mood]" /><path d="M9 10h.01M15 10h.01" stroke-width="2.8" /></svg>
                } @else {
                  <span class="muted">–</span>
                }
              </span>
              <span style="height: 10px; display: flex; gap: 1px">
                @for (x of d.drops; track $index) { <span style="width: 6px; height: 9px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; background: #E11D48"></span> }
              </span>
              <span class="muted" style="font-size: 10px">{{ d.label }}</span>
            </div>
          }
        </div>
      </section>

      <!-- Symptoms of this cycle -->
      <section class="card">
        <h2 class="h2" style="margin-bottom: 8px">علائم این چرخه</h2>
        @if (cycleSymptoms().length) {
          <div class="col" style="gap: 8px">
            @for (s of cycleSymptoms(); track s.name) {
              <div class="row small">
                <span style="width: 96px">{{ s.name }}</span>
                <div class="grow progress" style="height: 10px"><span [style.width.%]="s.p" style="background: #F472B6"></span></div>
                <span class="muted" style="width: 46px; text-align: left">{{ fa(s.n) }} روز</span>
              </div>
            }
          </div>
        } @else {
          <div class="sub">هنوز علامتی در این چرخه ثبت نشده.</div>
        }
      </section>

      <!-- Recent cycle lengths -->
      @if (lengths().length) {
        <a routerLink="/period/reports" class="card" style="text-decoration: none; color: inherit; display: block">
          <div class="between" style="margin-bottom: 10px">
            <h2 class="h2">طول چرخه‌های اخیر</h2>
            <span class="small" style="color: var(--accent)">جزئیات در گزارش‌ها ‹</span>
          </div>
          <div style="height: 96px; display: flex; align-items: flex-end; gap: 10px; position: relative" role="img" aria-label="طول چرخه‌های اخیر">
            <div style="position: absolute; left: 0; right: 0; border-top: 2px dashed #F472B6; opacity: .7" [style.bottom.px]="avgLineY()"></div>
            @for (l of lengths(); track l.start) {
              <div class="col" style="flex: 1; align-items: center; gap: 4px; min-width: 0">
                <span class="muted" style="font-size: 10.5px">{{ fa(l.length) }}</span>
                <div style="width: 100%; max-width: 30px; border-radius: 8px 8px 4px 4px; background: #FBCFD9" [style.height.px]="l.h"></div>
              </div>
            }
          </div>
          <div class="muted center" style="margin-top: 6px">خط‌چین: میانگین {{ fa(stats().avgCycle) }} روز</div>
        </a>
      }

      @if (tip(); as t) {
        <section class="card" [style.background]="info().soft" [style.border]="'1px solid ' + info().color + '55'">
          <div class="small b" [style.color]="info().ink">پیشنهاد این فاز</div>
          <div style="font-size: 14.5px; font-weight: 800; margin-top: 2px">{{ t.title }}</div>
          <div class="small" style="line-height: 1.85; margin-top: 2px; color: var(--sub)">{{ t.body }}</div>
          <div class="chips" style="margin-top: 8px">
            @for (tea of t.teas; track tea) { <span class="chip" style="height: 30px; font-size: 12px">{{ tea }}</span> }
          </div>
        </section>
      }

      @if (quote(); as q) {
        <section class="card soft">
          <div class="muted">جمله‌ی امروز</div>
          <div style="font-size: 14.5px; font-weight: 700; line-height: 1.9; margin-top: 2px">«{{ q.text }}»</div>
        </section>
      }

      @if (now().hasData) {
        <div class="grid-2">
          @if (now().inPeriod && !lastEnded()) {
            <button class="btn btn-primary" type="button" (click)="endToday()">پریود تموم شد</button>
          } @else {
            <button class="btn btn-primary" type="button" (click)="startToday()">پریود شروع شد</button>
          }
          <a routerLink="/period/calendar" class="btn btn-ghost">ویرایش روزها</a>
        </div>
      }
      <div class="muted center" style="line-height: 1.8">پیش‌بینی‌ها بر اساس میانگین چرخه‌های خودت و تخمینی‌اند؛ جایگزین نظر پزشک یا روش پیشگیری نیستن.</div>
    </div>
  `,
})
export class PeriodHomeComponent {
  readonly store = inject(Store);
  readonly ui = inject(Ui);
  readonly backups = inject(AutoBackupService);
  private backup = inject(BackupService);
  private quotes = inject(QuotesService);
  readonly fa = fa;
  readonly short = formatShort;
  readonly addDays = addDays;
  readonly phaseInfo = PHASE_INFO;
  readonly legend: Phase[] = ['menstruation', 'follicular', 'ovulation', 'luteal', 'pms'];
  readonly legendLabel: Record<Phase, string> = { menstruation: 'قاعدگی', follicular: 'فولیکولار', ovulation: 'باروری', luteal: 'لوتئال', pms: 'PMS' };
  readonly mouths = ['M8 16.5q4-3 8 0', 'M8.5 15.5q3.5-1.5 7 0', 'M8.5 15h7', 'M8.5 14.5q3.5 2.5 7 0', 'M8 14q4 4 8 0'];
  readonly moodColors = ['#9F1239', '#F472B6', '#A78BFA', '#34D399', '#10B981'];
  readonly firstStart = signal(todayKey());
  readonly quote = signal<Quote | null>(null);

  readonly now = computed(() => cycleNow(this.store.cycles(), this.store.periodSettings(), this.store.today()));
  readonly stats = computed(() => computeStats(this.store.cycles(), this.store.periodSettings()));
  readonly info = computed(() => PHASE_INFO[this.now().phase]);
  readonly dateLabel = computed(() => formatLong(this.store.today()));
  readonly loggedToday = computed(() => !!this.store.logs()[this.store.today()]);
  readonly lastEnded = computed(() => {
    const c = this.store.cycles();
    return !!c[c.length - 1]?.end;
  });
  private periodLen = computed(() => Math.min(10, this.stats().avgPeriod));

  readonly tip = computed(() => {
    const list = PHASE_TIPS[this.now().phase];
    return list[this.now().day % list.length];
  });

  readonly regularity = computed(() => {
    const s = this.stats();
    if (s.minCycle === null || s.basedOn < 2) return { label: '—', color: 'var(--sub)' };
    const spread = s.maxCycle! - s.minCycle;
    return spread <= 4 ? { label: 'منظم', color: '#059669' } : spread <= 8 ? { label: 'نسبتاً منظم', color: '#B45309' } : { label: 'نامنظم', color: '#BE123C' };
  });

  readonly nextRange = computed(() => {
    const s = this.stats();
    const spread = s.minCycle !== null && s.maxCycle !== null ? Math.max(1, Math.round((s.maxCycle - s.minCycle) / 2)) : 2;
    return '±' + fa(spread) + ' روز';
  });

  readonly fertileLabel = computed(() => {
    const n = this.now();
    const today = this.store.today();
    if (!n.fertileStart || !n.fertileEnd) return '—';
    if (today >= n.fertileStart && today <= n.fertileEnd) return 'همین روزها';
    if (today < n.fertileStart) return fa(diffDays(today, n.fertileStart)) + ' روز دیگه';
    return 'گذشت';
  });

  readonly segs = computed(() => {
    const L = this.now().length;
    const P = this.periodLen();
    const C = 2 * Math.PI * 112;
    const per = C / L;
    const out: { c: string; dash: string; rot: string }[] = [];
    let start = 1;
    for (let d = 2; d <= L + 1; d++) {
      const prev = phaseForDay(d - 1, L, P);
      if (d === L + 1 || phaseForDay(d, L, P) !== prev) {
        const len = (d - start) * per - 3;
        out.push({ c: PHASE_INFO[prev].color, dash: len + ' ' + (C - len), rot: 'rotate(' + (-90 - ((d - 1) * 360) / L) + ' 136 136)' });
        start = d;
      }
    }
    return out;
  });

  readonly marker = computed(() => {
    const n = this.now();
    const day = Math.min(n.day, n.length);
    const a = ((-90 - ((day - 0.5) * 360) / n.length) * Math.PI) / 180;
    return { x: 136 + 112 * Math.cos(a), y: 136 + 112 * Math.sin(a) };
  });

  readonly ringDays = computed(() => {
    const { day: today, length } = this.now();
    return Array.from({ length }, (_, i) => {
      const day = i + 1;
      const a = -Math.PI / 2 - (day - .5) * 2 * Math.PI / length;
      return { day, active: day === today, x: 136 + 140 * Math.cos(a), y: 136 + 140 * Math.sin(a) };
    });
  });

  /** Phase blocks of the current cycle, in order (rendered right-to-left). */
  readonly timeline = computed(() => {
    const L = this.now().length;
    const P = this.periodLen();
    const blocks: { phase: Phase; days: number; color: string }[] = [];
    for (let d = 1; d <= L; d++) {
      const ph = phaseForDay(d, L, P);
      const last = blocks[blocks.length - 1];
      if (last && last.phase === ph) last.days++;
      else blocks.push({ phase: ph, days: 1, color: PHASE_INFO[ph].color });
    }
    return blocks;
  });

  readonly todayPos = computed(() => {
    const n = this.now();
    return Math.min(100, Math.max(0, ((Math.min(n.day, n.length) - 0.5) / n.length) * 100));
  });

  readonly week = computed(() => {
    const today = this.store.today();
    const logs = this.store.logs();
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDays(today, i - 6);
      const log = logs[key];
      const mood = log?.mood ?? null;
      return {
        key,
        today: key === today,
        wd: WEEKDAYS_SHORT[persianWeekday(key)],
        label: formatShort(key).split(' ')[0],
        logged: !!log,
        mood,
        moodColor: mood !== null ? this.moodColors[mood] : 'var(--surface-2)',
        drops: Array.from({ length: log?.flow ?? 0 }),
        aria: formatShort(key) + (log ? '، ' + (mood !== null ? MOODS[mood] : 'ثبت شده') : '، ثبت نشده'),
      };
    });
  });

  readonly loggedDays = computed(() => this.week().filter((w) => w.logged).length);

  readonly cycleSymptoms = computed(() => {
    const start = this.now().start;
    if (!start) return [];
    const counts = new Map<string, number>();
    for (const [k, l] of Object.entries(this.store.logs())) {
      if (k < start || k > this.store.today()) continue;
      for (const s of l.symptoms) counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    const max = Math.max(1, ...counts.values());
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, n, p: (n / max) * 100 }));
  });

  readonly lengths = computed(() => {
    const ls = [...this.stats().lengths].reverse(); // oldest -> newest, shown right-to-left
    const max = Math.max(35, ...ls.map((l) => l.length));
    return ls.map((l) => ({ ...l, h: Math.max(8, (l.length / max) * 72) }));
  });

  readonly avgLineY = computed(() => {
    const ls = this.stats().lengths;
    const max = Math.max(35, ...ls.map((l) => l.length));
    return (this.stats().avgCycle / max) * 72 + 4;
  });

  constructor() {
    effect(() => {
      if (!this.quotes.loaded()) return;
      const ph = this.now().phase;
      untracked(() => this.quote.set(this.quotes.dailyFor('period-' + ph, this.quotes.phaseCats(ph))));
    });
  }

  async backupNow(): Promise<void> {
    if (await this.backup.download()) {
      await this.backups.run(true);
      this.ui.say('پشتیبان ذخیره شد.');
    }
  }

  startToday(): void {
    this.store.startPeriod(this.store.today());
    this.ui.say(this.quotes.draw('menstruation')?.text ?? 'ثبت شد.', 4000);
  }

  endToday(): void {
    this.store.endPeriod(this.store.today());
    this.ui.say('پایان پریود ثبت شد.');
  }
}

