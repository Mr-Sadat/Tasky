import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Store } from '../core/store.service';
import { FLOWS, MOODS, PHASE_INFO } from '../core/models';
import { DateKey, MONTHS, WEEKDAYS_SHORT, fa, formatLong, jalaliOfKey, todayKey } from '../core/jalali';
import { DayKind, cycleNow, dayKind, sortCycles } from '../core/cycle';
import { IconComponent, ModeSwitchComponent, Ui, monthCells } from '../shared/ui';

const KIND_STYLE: Record<DayKind, { bg: string; fg: string; ring?: string; label: string }> = {
  period: { bg: '#E11D48', fg: '#fff', label: 'روز پریود (ثبت‌شده)' },
  'predicted-period': { bg: 'transparent', fg: '#E11D48', ring: 'inset 0 0 0 2px #E11D48', label: 'پریود پیش‌بینی‌شده' },
  fertile: { bg: '#FEF3C7', fg: '#92400E', label: 'پنجره‌ی باروری' },
  ovulation: { bg: '#FEF3C7', fg: '#92400E', ring: 'inset 0 0 0 2.5px #F59E0B', label: 'تخمک‌گذاری (تخمینی)' },
  pms: { bg: '#EDE9FE', fg: '#5B21B6', label: 'PMS (پیش‌بینی)' },
  none: { bg: 'transparent', fg: 'var(--text)', label: '' },
};

@Component({
  selector: 'tk-period-calendar',
  imports: [IconComponent, ModeSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="topbar">
        <div>
          <h1 class="h1">{{ months[jm() - 1] }} {{ fa(jy()) }}</h1>
          <div class="sub">{{ headline() }}</div>
        </div>
        <div class="row" style="gap: 8px">
          <button class="icon-btn" type="button" aria-label="ماه قبل" (click)="shift(-1)"><tk-icon name="right" [size]="18" /></button>
          <button class="icon-btn" type="button" aria-label="ماه بعد" (click)="shift(1)"><tk-icon name="left" [size]="18" /></button>
        </div>
      </header>
      <div class="between"><button type="button" class="chip" (click)="goToday()">امروز</button><tk-mode-switch /></div>

      <section class="card" style="padding: 12px 8px; border-radius: 22px">
        <div class="cal-head">@for (w of weekdays; track $index) { <span>{{ w }}</span> }</div>
        <div class="cal-grid" style="gap: 6px 0">
          @for (c of cells(); track $index) {
            @if (c.key) {
              <button type="button" class="cal-day" style="border-radius: 50%; width: 42px; height: 42px; margin: 0 auto; outline-offset: 2px"
                      [style.background]="c.bg" [style.color]="c.fg" [style.box-shadow]="c.shadow" [style.font-weight]="c.bold ? 800 : 500"
                      [style.outline]="c.key === sel() ? '2.5px solid var(--accent)' : null"
                      [attr.aria-label]="c.aria" [attr.aria-pressed]="c.key === sel()" (click)="sel.set(c.key)">
                {{ c.label }}
                @if (c.logged) { <span class="d" style="background: currentColor; opacity: .6"></span> }
              </button>
            } @else {
              <span></span>
            }
          }
        </div>
      </section>

      <div class="grid-2 small sub" style="gap: 6px 12px; padding: 0 6px">
        @for (k of legend; track k) {
          <span class="row" style="gap: 6px">
            <span style="width: 14px; height: 14px; border-radius: 50%; flex: none; box-sizing: border-box" [style.background]="kinds[k].bg" [style.box-shadow]="kinds[k].ring || null"></span>
            {{ kinds[k].label }}
          </span>
        }
      </div>

      <section class="card col" style="gap: 10px">
        <div class="between">
          <h2 class="h2">{{ selTitle() }}</h2>
          @if (selKind() !== 'none') {
            <span class="small b" style="padding: 4px 10px; border-radius: 999px" [style.background]="kinds[selKind()].bg === 'transparent' ? 'var(--accent-soft)' : kinds[selKind()].bg" [style.color]="kinds[selKind()].fg">{{ kinds[selKind()].label }}</span>
          }
        </div>
        <div class="small" style="line-height: 1.85; color: var(--sub)">{{ selText() }}</div>
        @if (sel() <= today()) {
          <div class="grid-2">
            @if (isStart()) {
              <button class="btn btn-ghost btn-sm" type="button" (click)="removeCycle()">حذف این شروع</button>
            } @else {
              <button class="btn btn-primary btn-sm" type="button" (click)="start()">شروع پریود این روز</button>
            }
            <button class="btn btn-ghost btn-sm" type="button" [disabled]="!canEnd()" (click)="end()">پایان پریود این روز</button>
          </div>
        }
      </section>
    </div>
  `,
})
export class PeriodCalendarComponent {
  readonly store = inject(Store);
  private ui = inject(Ui);
  readonly fa = fa;
  readonly months = MONTHS;
  readonly weekdays = WEEKDAYS_SHORT;
  readonly kinds = KIND_STYLE;
  readonly legend: DayKind[] = ['period', 'predicted-period', 'fertile', 'ovulation', 'pms'];
  readonly today = computed(() => this.store.today());
  readonly sel = signal<DateKey>(todayKey());
  readonly jy = signal(jalaliOfKey(todayKey()).jy);
  readonly jm = signal(jalaliOfKey(todayKey()).jm);

  readonly now = computed(() => cycleNow(this.store.cycles(), this.store.periodSettings(), this.store.today()));
  readonly headline = computed(() => (this.now().hasData ? 'چرخه‌ی فعلی: روز ' + fa(this.now().day) + ' از حدود ' + fa(this.now().length) : 'هنوز پریودی ثبت نشده'));

  readonly cells = computed(() => {
    const cycles = this.store.cycles();
    const ps = this.store.periodSettings();
    const logs = this.store.logs();
    const today = this.store.today();
    return monthCells(this.jy(), this.jm()).map((c) => {
      if (!c.key) return { ...c, bg: '', fg: '', shadow: null as string | null, bold: false, logged: false, aria: '' };
      const k = dayKind(cycles, ps, c.key, today);
      const st = KIND_STYLE[k];
      const isToday = c.key === today;
      return {
        ...c,
        bg: st.bg,
        fg: st.fg,
        shadow: st.ring ?? (isToday ? 'inset 0 0 0 2px var(--text)' : null),
        bold: isToday || k === 'ovulation',
        logged: !!logs[c.key],
        aria: c.label + ' ' + MONTHS[this.jm() - 1] + (st.label ? '، ' + st.label : ''),
      };
    });
  });

  readonly selKind = computed(() => dayKind(this.store.cycles(), this.store.periodSettings(), this.sel(), this.store.today()));
  readonly selTitle = computed(() => formatLong(this.sel(), false));
  readonly isStart = computed(() => this.store.cycles().some((c) => c.start === this.sel()));
  readonly canEnd = computed(() => {
    const c = [...sortCycles(this.store.cycles())].reverse().find((x) => x.start <= this.sel());
    return !!c && this.sel() >= c.start;
  });

  readonly selText = computed(() => {
    const log = this.store.logs()[this.sel()];
    if (log) {
      const parts: string[] = [];
      if (log.mood !== undefined) parts.push('حال: ' + MOODS[log.mood]);
      if (log.flow) parts.push('خونریزی: ' + FLOWS[log.flow]);
      if (log.symptoms.length) parts.push('علائم: ' + log.symptoms.join('، '));
      if (log.note) parts.push('یادداشت: ' + log.note);
      return parts.join(' · ') || 'ثبت شده.';
    }
    const k = this.selKind();
    if (k === 'fertile' || k === 'ovulation') return 'احتمال بارداری در این روزها بیشتره. این پیش‌بینی تخمینیه و روش پیشگیری نیست.';
    if (k === 'pms') return 'ممکنه نفخ، تغییر خلق یا هوس شیرینی داشته باشی. دمنوش بابونه یا گل‌گاوزبان می‌تونه آرامش‌بخش باشه.';
    if (k === 'predicted-period') return 'پریود بعدی احتمالاً از این روزها شروع می‌شه.';
    if (k === 'period') return 'روز پریود. برای ثبت علائم از «ثبت حال» استفاده کن.';
    return this.sel() <= this.today() ? 'چیزی برای این روز ثبت نشده.' : PHASE_INFO.follicular.title;
  });

  start(): void {
    this.store.startPeriod(this.sel());
    this.ui.say('شروع پریود ثبت شد.');
  }

  end(): void {
    this.store.endPeriod(this.sel());
    this.ui.say('پایان پریود ثبت شد.');
  }

  removeCycle(): void {
    this.store.setCycles(this.store.cycles().filter((c) => c.start !== this.sel()));
    this.ui.say('حذف شد.');
  }

  shift(n: number): void {
    let m = this.jm() + n;
    let y = this.jy();
    if (m < 1) { m = 12; y--; }
    if (m > 12) { m = 1; y++; }
    this.jm.set(m);
    this.jy.set(y);
  }

  goToday(): void {
    const j = jalaliOfKey(todayKey());
    this.jy.set(j.jy);
    this.jm.set(j.jm);
    this.sel.set(todayKey());
  }
}
