import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../core/store.service';
import { CATEGORIES } from '../core/models';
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

      <div class="grid-2">
        <div class="card"><div class="muted">نرخ انجام کارها</div><div class="h1 accent">{{ fa(rate()) }}٪</div>
          @if (delta() !== null) { <div class="muted">{{ delta()! >= 0 ? fa(delta()!) + '٪ بهتر از دوره‌ی قبل' : fa(-delta()!) + '٪ کمتر از دوره‌ی قبل' }}</div> }
        </div>
        <div class="card"><div class="muted">کارهای انجام‌شده</div><div class="h1">{{ fa(done()) }} <span class="sub">از {{ fa(planned()) }}</span></div></div>
        <div class="card"><div class="muted">روزهای پیاپی</div><div class="h1" style="color: var(--warn)">{{ fa(streak()) }} روز</div><div class="muted">بهترین: {{ fa(store.progress().bestStreak) }} روز</div></div>
        <div class="card"><div class="muted">زمان کارهای انجام‌شده</div><div class="h1" style="color: var(--accent-2)">{{ hours() }}</div></div>
      </div>

      <section class="card">
        <div class="between" style="margin-bottom: 10px">
          <h2 class="h2">کارهای هر روز</h2>
          <div class="row muted" style="gap: 10px">
            <span class="row" style="gap: 4px"><span class="dot" style="background: var(--accent); border-radius: 2px"></span>انجام شد</span>
            <span class="row" style="gap: 4px"><span class="dot" style="background: var(--surface-3); border-radius: 2px"></span>برنامه</span>
          </div>
        </div>
        <div role="img" [attr.aria-label]="'نمودار کارهای ' + (range() === 7 ? 'هفته' : '۳۰ روز')"
             style="height: 140px; display: flex; align-items: flex-end; gap: 4px; direction: rtl">
          @for (d of bars(); track d.key) {
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0">
              <div style="width: 100%; max-width: 26px; border-radius: 7px; background: var(--surface-3); display: flex; align-items: flex-end; overflow: hidden"
                   [style.height.px]="d.h">
                <div style="width: 100%; border-radius: 7px" [style.height.%]="d.p" [style.background]="d.today ? '#A3E635' : 'var(--accent)'"></div>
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
    return CATEGORIES.filter((c) => mins.has(c.id))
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
