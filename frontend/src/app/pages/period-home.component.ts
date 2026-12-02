import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../core/store.service';
import { Quote, QuotesService } from '../core/services';
import { PHASE_INFO, Phase } from '../core/models';
import { addDays, fa, formatLong, formatShort, todayKey } from '../core/jalali';
import { computeStats, cycleNow, phaseForDay } from '../core/cycle';
import { PHASE_TIPS } from '../core/tips';
import { IconComponent, ModeSwitchComponent, Ui } from '../shared/ui';
import { JDateComponent } from '../shared/jdate.component';
import { MahgolComponent } from '../avatars/mahgol.component';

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

      @if (!now().hasData) {
        <section class="card col center" style="align-items: center; gap: 12px; padding: 20px">
          <tk-mahgol phase="follicular" moment="checkin" [size]="130" />
          <h2 class="h2">اولین روز آخرین پریودت کِی بود؟</h2>
          <div style="width: 100%"><tk-jdate [(value)]="firstStart" [yearsAhead]="0" /></div>
          <button class="btn btn-primary btn-block" type="button" (click)="store.startPeriod(firstStart()); ui.say('ثبت شد.')">ثبت</button>
        </section>
      } @else {
        <div style="position: relative; width: 272px; height: 272px; align-self: center">
          <svg width="272" height="272" viewBox="0 0 272 272" role="img" [attr.aria-label]="'روز ' + fa(now().day) + ' از چرخه‌ی حدوداً ' + fa(now().length) + ' روزه'">
            @for (s of segs(); track $index) {
              <circle cx="136" cy="136" r="112" fill="none" [attr.stroke]="s.c" stroke-width="20" [attr.stroke-dasharray]="s.dash" [attr.transform]="s.rot" />
            }
            <circle [attr.cx]="marker().x" [attr.cy]="marker().y" r="15" fill="#fff" stroke="#E11D48" stroke-width="4" />
          </svg>
          <div style="position: absolute; inset: 44px; border-radius: 50%; background: var(--surface); box-shadow: 0 10px 30px rgba(225,29,72,.12);
                      display: flex; flex-direction: column; align-items: center; justify-content: center">
            <tk-mahgol [phase]="now().phase" [size]="66" />
            <div class="sub" style="margin-top: 2px">روز</div>
            <div style="font-size: 40px; font-weight: 800; line-height: 1.1">{{ fa(now().day) }}</div>
            <div class="small b" [style.color]="info().ink">{{ info().title }}</div>
          </div>
        </div>
        <div class="row" style="justify-content: center; gap: 12px; flex-wrap: wrap; font-size: 11px; color: var(--sub)">
          @for (p of legend; track p) {
            <span class="row" style="gap: 4px"><span class="dot" [style.background]="phaseInfo[p].color"></span>{{ p === 'ovulation' ? 'باروری' : p === 'pms' ? 'PMS' : phaseInfo[p].title.replace('فاز ', '') }}</span>
          }
        </div>

        @if (now().lateBy > 0) {
          <div class="card warn small" style="line-height: 1.8">پریودت حدود <b>{{ fa(now().lateBy) }} روز</b> از زمان پیش‌بینی‌شده عقب‌تره. اگه شروع شده، ثبتش کن. تأخیرهای طولانی یا تکراری رو با پزشکت در میون بذار.</div>
        }

        <div class="grid-2">
          @if (now().inPeriod && !lastEnded()) {
            <button class="btn btn-primary" type="button" (click)="endToday()">پریود تموم شد</button>
          } @else {
            <button class="btn btn-primary" type="button" (click)="startToday()">پریود شروع شد</button>
          }
          <a routerLink="/period/calendar" class="btn btn-ghost">ویرایش روزها</a>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="muted">پریود بعدی</div>
            <div style="font-size: 16px; font-weight: 800">{{ now().lateBy > 0 ? 'هر لحظه' : now().daysToNext === 0 ? 'امروز' : 'حدود ' + fa(now().daysToNext) + ' روز دیگه' }}</div>
            <div class="muted">{{ nextRange() }}</div>
          </div>
          <div class="card">
            <div class="muted">پنجره‌ی باروری</div>
            <div style="font-size: 16px; font-weight: 800; color: #B45309">{{ fertileLabel() }}</div>
            <div class="muted">تخمک‌گذاری حدود {{ short(now().ovulation!) }}</div>
          </div>
        </div>
      }

      <a routerLink="/period/checkin" class="card row" style="background: var(--accent); color: #fff; text-decoration: none">
        <tk-icon name="smile" [size]="30" />
        <div class="grow">
          <div style="font-size: 15px; font-weight: 800">{{ loggedToday() ? 'حال امروزت ثبت شد ✓' : 'امروز چه حسی داری؟' }}</div>
          <div style="font-size: 12px; opacity: .88">{{ loggedToday() ? 'برای ویرایش بزن' : 'ثبت حال و علائم، کمتر از ۱۰ ثانیه' }}</div>
        </div>
        <tk-icon name="left" [size]="18" />
      </a>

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
      <div class="muted center" style="line-height: 1.8">پیش‌بینی‌ها بر اساس میانگین چرخه‌های خودت و تخمینی‌اند؛ جایگزین نظر پزشک یا روش پیشگیری نیستن.</div>
    </div>
  `,
})
export class PeriodHomeComponent {
  readonly store = inject(Store);
  readonly ui = inject(Ui);
  private quotes = inject(QuotesService);
  readonly fa = fa;
  readonly short = formatShort;
  readonly phaseInfo = PHASE_INFO;
  readonly legend: Phase[] = ['menstruation', 'follicular', 'ovulation', 'pms'];
  readonly firstStart = signal(todayKey());
  readonly quote = signal<Quote | null>(null);

  readonly now = computed(() => cycleNow(this.store.cycles(), this.store.periodSettings(), this.store.today()));
  readonly info = computed(() => PHASE_INFO[this.now().phase]);
  readonly dateLabel = computed(() => formatLong(this.store.today()));
  readonly loggedToday = computed(() => !!this.store.logs()[this.store.today()]);
  readonly lastEnded = computed(() => {
    const c = this.store.cycles();
    return !!c[c.length - 1]?.end;
  });

  readonly tip = computed(() => {
    const list = PHASE_TIPS[this.now().phase];
    return list[this.now().day % list.length];
  });

  readonly nextRange = computed(() => {
    const n = this.now();
    if (!n.nextStart) return '';
    const s = computeStats(this.store.cycles(), this.store.periodSettings());
    const spread = s.minCycle !== null && s.maxCycle !== null ? Math.max(1, Math.round((s.maxCycle - s.minCycle) / 2)) : 2;
    return 'بین ' + formatShort(addDays(n.nextStart, -spread)) + ' تا ' + formatShort(addDays(n.nextStart, spread));
  });

  readonly fertileLabel = computed(() => {
    const n = this.now();
    const today = this.store.today();
    if (!n.fertileStart || !n.fertileEnd) return '—';
    if (today >= n.fertileStart && today <= n.fertileEnd) return 'همین روزها';
    if (today < n.fertileStart) {
      const d = Math.round((new Date(n.fertileStart).getTime() - new Date(today).getTime()) / 86400000);
      return fa(d) + ' روز دیگه';
    }
    return 'گذشته';
  });

  readonly segs = computed(() => {
    const L = this.now().length;
    const P = this.store.cycles().length ? Math.min(10, this.store.periodSettings().periodLength) : 5;
    const C = 2 * Math.PI * 112;
    const per = C / L;
    // Group consecutive days with the same phase into ring segments (counter-clockwise for RTL).
    const out: { c: string; dash: string; rot: string }[] = [];
    let start = 1;
    for (let d = 2; d <= L + 1; d++) {
      const prev = phaseForDay(d - 1, L, P);
      if (d === L + 1 || phaseForDay(d, L, P) !== prev) {
        const len = (d - start) * per - 3;
        out.push({ c: PHASE_INFO[prev].color + (prev === 'luteal' ? '' : ''), dash: len + ' ' + (C - len), rot: 'rotate(' + (-90 - ((d - 1) * 360) / L) + ' 136 136)' });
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

  constructor() {
    effect(() => {
      if (!this.quotes.loaded()) return;
      const ph = this.now().phase;
      untracked(() => this.quote.set(this.quotes.dailyFor('period-' + ph, this.quotes.phaseCats(ph))));
    });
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
