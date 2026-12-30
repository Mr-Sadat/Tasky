import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../core/store.service';
import { MONTHS, WEEKDAYS_SHORT, addDays, fa, formatShort, persianWeekday } from '../core/jalali';
import { liveStreak } from '../core/logic';
import { IconComponent, ModeSwitchComponent } from '../shared/ui';

@Component({
  selector: 'tk-dashboard',
  imports: [RouterLink, IconComponent, ModeSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="topbar">
        <h1 class="h1">داشبورد</h1>
        <div class="row" style="gap: 8px">
          <a class="icon-btn" routerLink="/share" aria-label="اشتراک پیشرفت من"><tk-icon name="share" /></a>
          <tk-mode-switch />
        </div>
      </header>
      <div class="seg" role="tablist">
        <button type="button" role="tab" [class.on]="range() === 7" [attr.aria-selected]="range() === 7" (click)="range.set(7)">این هفته</button>
        <button type="button" role="tab" [class.on]="range() === 30" [attr.aria-selected]="range() === 30" (click)="range.set(30)">۳۰ روز</button>
      </div>

      <div class="grid-2 dashboard-metrics">
        <div class="card metric-card metric-rate"><div class="muted">نرخ انجام کارها</div><div class="metric-gauge" [style.--rate]="rate() + '%'"><strong>{{ fa(rate()) }}٪</strong></div>
          @if (delta() !== null) { <div class="muted">{{ delta()! >= 0 ? fa(delta()!) + '٪ بهتر از دوره‌ی قبل' : fa(-delta()!) + '٪ کمتر از دوره‌ی قبل' }}</div> }
        </div>
        <div class="card metric-card metric-done"><div class="muted">کارهای انجام‌شده</div><div class="metric-value">{{ fa(done()) }} <span class="sub">از {{ fa(planned()) }}</span></div><div class="metric-bars" aria-hidden="true">@for (d of bars(); track d.key) { <span [style.height.%]="d.p * d.h / 120"></span> }</div></div>
        <div class="card metric-card metric-streak"><div class="muted">روزهای پیاپی</div><div class="metric-value">{{ fa(streak()) }} روز</div><div class="metric-meter" aria-hidden="true"><span [style.width.%]="streakProgress()"></span></div><div class="muted">بهترین: {{ fa(store.progress().bestStreak) }} روز</div></div>
        <div class="card metric-card metric-time"><div class="muted">زمان کارهای انجام‌شده</div><div class="metric-value">{{ hours() }}</div><div class="metric-area" aria-hidden="true"><span [style.clip-path]="durationChart()"></span></div></div>
      </div>

      <section class="card">
        <div class="between" style="margin-bottom: 10px">
          <h2 class="h2">کارهای هر روز</h2>
          <div class="row muted" style="gap: 10px">
            <span class="row" style="gap: 4px"><span class="dot" style="background: var(--accent); border-radius: 2px"></span>انجام شد</span>
            <span class="row" style="gap: 4px"><span class="dot" style="background: var(--chart-track); border-radius: 2px"></span>برنامه</span>
          </div>
        </div>
        <div role="img" [attr.aria-label]="'نمودار کارهای ' + (range() === 7 ? 'هفته' : '۳۰ روز')"
             style="height: 140px; display: flex; align-items: flex-end; gap: 4px; direction: rtl">
          @for (d of bars(); track d.key) {
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0">
              <div style="width: 100%; max-width: 26px; border-radius: 7px; background: var(--chart-track); display: flex; align-items: flex-end; overflow: hidden"
                   [style.height.px]="d.h">
                <div style="width: 100%; border-radius: 7px" [style.height.%]="d.p" style="background: linear-gradient(180deg, var(--accent), var(--accent-deep))"></div>
              </div>
              @if (range() === 7) { <span class="muted" [style.font-weight]="d.today ? 800 : 400">{{ d.label }}</span> }
            </div>
          }
        </div>
        @if (range() === 30) { <div class="muted center" style="margin-top: 6px">{{ rangeLabel() }}</div> }
      </section>

      <section class="card col" style="gap: 10px">
        <h2 class="h2">زمان بر اساس دسته</h2>
        @for (c of cats(); track c.id) {
          <div class="row small">
            <span style="width: 52px">{{ c.title }}</span>
            <div class="grow progress" style="height: 10px"><span [style.width.%]="c.p" [style.background]="c.color"></span></div>
            <span class="muted" style="width: 64px; text-align: left">{{ c.label }}</span>
          </div>
        } @empty {
          <div class="sub">هنوز کاری انجام نشده.</div>
        }
      </section>

      @if (history().length) {
        <section class="list">
          <div class="list-head">ماه‌های گذشته</div>
          @for (h of history(); track h.key) {
            <div class="list-row"><span class="grow">{{ h.title }}</span><span class="muted">{{ fa(h.done) }} از {{ fa(h.planned) }} · {{ fa(h.rate) }}٪</span></div>
          }
        </section>
      }

      <div class="card soft row small sub" style="line-height: 1.8">
        <tk-icon name="info" [size]="18" />
        جزئیات کارها ۳۰ روز نگه داشته می‌شه؛ خلاصه‌ی هر ماه برای نمودارها باقی می‌مونه.
      </div>
    </div>
  `,
  styles: `
.dashboard-metrics {
  --chart-bright: var(--accent);
  --chart-secondary: var(--accent-2);
  --chart-soft: color-mix(in srgb, var(--accent) 50%, var(--accent-2));
  --chart-deep: var(--accent-deep);
}

.metric-card {
  --card-tint: color-mix(in srgb, var(--metric-color) 12%, var(--glass-fill));
  display: flex;
  flex-direction: column;
  align-items: start;
  gap: 7px;
  min-height: 142px;
  overflow: hidden;
}
.metric-card h2 { margin: 0; font-weight: 700; color: var(--sub); }
.metric-value { font-size: clamp(17px, 5vw, 23px); font-weight: 850; }
.metric-rate { --metric-color: var(--chart-bright); }
.metric-done { --metric-color: var(--chart-secondary); }
.metric-streak { --metric-color: var(--chart-soft); }
.metric-time { --metric-color: var(--chart-deep); }

.metric-gauge {
  position: relative;
  display: grid;
  place-items: center;
  width: 68px;
  aspect-ratio: 1;
  color: var(--text);
  font-size: 20px;
}
.metric-gauge::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: conic-gradient(var(--accent-2) 0, var(--metric-color) var(--rate), var(--glass-edge) var(--rate));
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px));
}
.metric-bars, .metric-area {
  width: 100%;
  height: 40px;
  margin-top: auto;
  border-bottom: 1px solid var(--glass-edge);
  background: repeating-linear-gradient(to top, transparent 0 12px, var(--glass-shine) 12px 13px);
}
.metric-bars { display: flex; gap: 3px; align-items: end; }
.metric-bars span {
  flex: 1;
  height: var(--bar-height);
  border-radius: 4px 4px 0 0;
  background: linear-gradient(var(--metric-color), color-mix(in srgb, var(--metric-color) 35%, transparent));
}
.metric-area span {
  display: block;
  height: 100%;
  background: linear-gradient(color-mix(in srgb, var(--metric-color) 90%, white), color-mix(in srgb, var(--metric-color) 16%, transparent));
}
.metric-meter {
  width: 100%;
  height: 5px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--glass-edge);
}
.metric-streak .metric-meter { margin-top: auto; }
.metric-meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--metric-color, var(--accent));
}
.daily-heading { flex-wrap: wrap; margin-bottom: 12px; }
.chart-legend { gap: 9px; }
.chart-legend span { display: inline-flex; align-items: center; gap: 4px; }
.chart-legend i { width: 8px; height: 8px; border-radius: 3px; }
.legend-done, .daily-done { background: var(--accent); }
.legend-planned, .daily-planned { background: var(--chart-track); }
.daily-chart {
  position: relative;
  height: 138px;
  display: flex;
  gap: clamp(2px, 1vw, 5px);
  margin: 0;
  padding: 0;
  list-style: none;
}
.daily-chart::before {
  content: '';
  pointer-events: none;
  position: absolute;
  inset: 0;
  border-bottom: 1px solid var(--glass-edge);
  background: repeating-linear-gradient(to top, transparent 0 32px, var(--glass-shine) 32px 33px);
}
.daily-chart.show-day-labels { height: 156px; }
.daily-chart.show-day-labels::before { bottom: 18px; }
.daily-column { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; }
.daily-track { position: relative; flex: 1; width: min(100%, 30px); }
.daily-track span { position: absolute; inset: auto 0 0; border-radius: 5px 5px 1px 1px; transition: height .25s ease; }
.day-label { height: 18px; line-height: 18px; }
.current-day .day-label { color: var(--accent-text); font-weight: 800; }
.month-stat { display: grid; gap: 4px; min-width: 86px; }
@media (prefers-reduced-motion: reduce) { .daily-track span { transition: none; } }


  `,
})
export class DashboardComponent {
  readonly store = inject(Store);
  readonly fa = fa;
  readonly range = signal<7 | 30>(7);

  private days = computed(() => {
    const today = this.store.today();
    if (this.range() === 7) {
      const start = addDays(today, -persianWeekday(today)); // Saturday of this week
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    return Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
  });

  private inRange = computed(() => {
    const set = new Set(this.days());
    return this.store.tasks().filter((t) => set.has(t.date));
  });

  readonly planned = computed(() => this.inRange().filter((t) => t.date <= this.store.today()).length);
  readonly done = computed(() => this.inRange().filter((t) => t.done).length);
  readonly rate = computed(() => (this.planned() ? Math.round((this.done() / this.planned()) * 100) : 0));
  readonly streak = computed(() => liveStreak(this.store.progress(), this.store.today()));

  // Presentation-only indicators, calculated from the existing local data.
  readonly streakProgress = computed(() =>
    Math.min(100, (this.streak() / Math.max(1, this.store.progress().bestStreak)) * 100),
  );
  readonly durationChart = computed(() => {
    const days = this.days();
    const mins = days.map(key => this.inRange().filter(t => t.date === key && t.done).reduce((sum, t) => sum + t.duration, 0));
    const max = Math.max(1, ...mins);
    const points = mins.map((m, i) => (100 * i / Math.max(1, mins.length - 1)) + '% ' + (100 - 90 * m / max) + '%');
    return 'polygon(0 100%, ' + points.join(', ') + ', 100% 100%)';
  });

  readonly delta = computed(() => {
    const n = this.range();
    const first = this.days()[0];
    const prevDays = new Set(Array.from({ length: n }, (_, i) => addDays(first, i - n)));
    const prev = this.store.tasks().filter((t) => prevDays.has(t.date));
    if (!prev.length || !this.planned()) return null;
    return this.rate() - Math.round((prev.filter((t) => t.done).length / prev.length) * 100);
  });

  readonly hours = computed(() => {
    const min = this.inRange().filter((t) => t.done).reduce((a, t) => a + t.duration, 0);
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h ? fa(h) + ' ساعت' + (m ? ' و ' + fa(m) + ' د' : '') : fa(m) + ' دقیقه';
  });

  readonly bars = computed(() => {
    const today = this.store.today();
    const counts = this.days().map((k) => {
      const ts = this.store.tasks().filter((t) => t.date === k);
      return { k, total: ts.length, done: ts.filter((t) => t.done).length };
    });
    const max = Math.max(4, ...counts.map((c) => c.total));
    return counts.map((c) => ({
      key: c.k,
      label: WEEKDAYS_SHORT[persianWeekday(c.k)],
      h: Math.max(6, (c.total / max) * 120),
      p: c.total ? (c.done / c.total) * 100 : 0,
      today: c.k === today,
    }));
  });

  readonly rangeLabel = computed(() => formatShort(this.days()[0]) + ' تا ' + formatShort(this.days()[this.days().length - 1]));

  readonly cats = computed(() => {
    const mins = new Map<string, number>();
    for (const t of this.inRange()) if (t.done) mins.set(t.category, (mins.get(t.category) ?? 0) + t.duration);
    const max = Math.max(1, ...mins.values());
    return this.store.categories().filter((c) => mins.has(c.id))
      .map((c) => {
        const m = mins.get(c.id)!;
        return { ...c, p: (m / max) * 100, m, label: m >= 60 ? fa(Math.round((m / 60) * 10) / 10) + ' ساعت' : fa(m) + ' د' };
      })
      .sort((a, b) => b.m - a.m);
  });

  readonly history = computed(() =>
    [...this.store.summaries()].reverse().slice(0, 6).map((s) => {
      const [y, m] = s.key.split('-').map(Number);
      return { key: s.key, title: MONTHS[m - 1] + ' ' + fa(y), done: s.done, planned: s.planned, rate: s.planned ? Math.round((s.done / s.planned) * 100) : 0 };
    }),
  );
}

