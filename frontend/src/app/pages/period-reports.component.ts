import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../core/store.service';
import { PHASE_INFO, Phase } from '../core/models';
import { MONTHS, fa, jalaliOfKey } from '../core/jalali';
import { computeStats, cycleNow, symptomHeat } from '../core/cycle';
import { IconComponent, ModeSwitchComponent } from '../shared/ui';

@Component({
  selector: 'tk-period-reports',
  imports: [RouterLink, IconComponent, ModeSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="topbar">
        <div><h1 class="h1">گزارش‌ها</h1><div class="sub">بر اساس {{ fa(stats().basedOn) }} چرخه‌ی کامل اخیر</div></div>
        <tk-mode-switch />
      </header>

      <div class="grid-3">
        <div class="card"><div class="muted">میانگین چرخه</div><div class="b" style="font-size: 18px">{{ fa(stats().avgCycle) }} روز</div></div>
        <div class="card"><div class="muted">بازه</div><div class="b" style="font-size: 18px">{{ range() }}</div></div>
        <div class="card"><div class="muted">میانگین پریود</div><div class="b" style="font-size: 18px">{{ fa(stats().avgPeriod) }} روز</div></div>
      </div>

      <section class="card">
        <div class="between" style="margin-bottom: 10px">
          <h2 class="h2">مقایسه‌ی چرخه‌ها</h2>
          <div class="row muted" style="gap: 10px">
            <span class="row" style="gap: 4px"><span class="dot" style="background: #E11D48; border-radius: 2px"></span>پریود</span>
            <span class="row" style="gap: 4px"><span class="dot" style="background: #FBCFD9; border-radius: 2px"></span>کل چرخه</span>
          </div>
        </div>
        @if (bars().length) {
          <div class="col" style="gap: 8px" role="img" aria-label="طول چرخه‌های اخیر">
            @for (b of bars(); track b.start) {
              <div class="row small" style="gap: 8px">
                <span style="width: 46px; color: var(--sub)">{{ b.month }}</span>
                <div class="grow" style="height: 16px">
                  <div style="height: 16px; border-radius: 8px; overflow: hidden; display: flex"
                       [style.width.%]="b.w" [style.background]="b.current ? 'repeating-linear-gradient(-45deg,#FBCFD9 0 6px,#FDE7EC 6px 12px)' : '#FBCFD9'">
                    <div style="height: 16px; background: #E11D48; border-radius: 8px" [style.width.%]="b.p"></div>
                  </div>
                </div>
                <span style="width: 50px; text-align: left" [style.font-weight]="b.current ? 800 : 500" [style.color]="b.current ? 'var(--accent)' : 'var(--sub)'">
                  {{ b.current ? 'روز ' + fa(b.len) : fa(b.len) + ' روز' }}
                </span>
              </div>
            }
          </div>
        } @else {
          <div class="sub">بعد از ثبت دو پریود، مقایسه‌ی چرخه‌ها اینجا نمایش داده می‌شه.</div>
        }
      </section>

      <section class="card">
        <h2 class="h2" style="margin-bottom: 8px">علائم پرتکرار در هر فاز</h2>
        @if (heat().length) {
          <div style="display: grid; grid-template-columns: 84px repeat(5, minmax(0, 1fr)); gap: 4px; font-size: 10px; color: var(--sub); text-align: center">
            <span></span>
            @for (p of phases; track p) { <span>{{ short[p] }}</span> }
            @for (h of heat(); track h.symptom) {
              <span style="text-align: right; font-size: 11.5px; color: var(--text); padding: 4px 0">{{ h.symptom }}</span>
              @for (p of phases; track p) {
                <span style="height: 22px; border-radius: 6px" [style.background]="shade(h.byPhase[p], h.max)" [attr.title]="fa(h.byPhase[p]) + ' بار'"></span>
              }
            }
          </div>
          <div class="muted" style="margin-top: 8px">پررنگ‌تر یعنی تکرار بیشتر.</div>
        } @else {
          <div class="sub">با ثبت روزانه‌ی حال و علائم، الگوهای تو اینجا دیده می‌شه.</div>
        }
      </section>

      <a routerLink="/period/report" class="card col" style="background: var(--hero); color: #fff; text-decoration: none; gap: 10px">
        <div class="row">
          <tk-icon name="report" [size]="28" />
          <div class="grow">
            <div style="font-size: 15px; font-weight: 800">گزارش برای پزشک زنان</div>
            <div style="font-size: 11.5px; opacity: .9">تاریخچه‌ی چرخه، آمار، نمودار علائم، داروها و یادداشت‌ها</div>
          </div>
        </div>
        <span class="btn btn-sm" style="background: #fff; color: #9F1239">ساخت PDF و اشتراک‌گذاری</span>
      </a>
    </div>
  `,
})
export class PeriodReportsComponent {
  readonly store = inject(Store);
  readonly fa = fa;
  readonly phases: Phase[] = ['menstruation', 'follicular', 'ovulation', 'luteal', 'pms'];
  readonly short: Record<Phase, string> = { menstruation: 'قاعدگی', follicular: 'فولیکولار', ovulation: 'باروری', luteal: 'لوتئال', pms: 'PMS' };

  readonly stats = computed(() => computeStats(this.store.cycles(), this.store.periodSettings()));
  readonly range = computed(() => {
    const s = this.stats();
    return s.minCycle !== null ? fa(s.minCycle) + '–' + fa(s.maxCycle!) : '—';
  });

  readonly bars = computed(() => {
    const s = this.stats();
    const now = cycleNow(this.store.cycles(), this.store.periodSettings(), this.store.today());
    const rows = s.lengths.map((l) => ({ start: l.start, len: l.length, period: l.period, current: false }));
    if (now.hasData && now.start) rows.unshift({ start: now.start, len: now.day, period: Math.min(now.day, s.avgPeriod), current: true });
    const max = Math.max(35, ...rows.map((r) => r.len));
    return rows.map((r) => ({
      ...r,
      month: MONTHS[jalaliOfKey(r.start).jm - 1],
      w: (r.len / max) * 100,
      p: Math.min(100, (r.period / r.len) * 100),
    }));
  });

  readonly heat = computed(() =>
    symptomHeat(this.store.cycles(), this.store.logs(), this.store.periodSettings())
      .slice(0, 6)
      .map((h) => ({ ...h, max: Math.max(...Object.values(h.byPhase)) })),
  );

  shade(v: number, max: number): string {
    if (!v) return '#FFF1F4';
    const r = v / Math.max(1, max);
    return r > 0.75 ? '#BE123C' : r > 0.4 ? '#F472B6' : '#FBCFD9';
  }

  protected readonly info = PHASE_INFO;
}
