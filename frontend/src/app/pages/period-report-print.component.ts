import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Store } from '../core/store.service';
import { FLOWS, Phase } from '../core/models';
import { addDays, fa, formatLong, formatShort, jalaliOfKey, todayKey } from '../core/jalali';
import { computeStats, cycleNow, periodLengthOf, sortCycles, symptomHeat } from '../core/cycle';
import { IconComponent } from '../shared/ui';

/** One-page, printable report for a gynecologist. "Print" on iPhone/Android saves it as PDF. */
@Component({
  selector: 'tk-period-report-print',
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="no-print row" style="position: sticky; top: 0; z-index: 5; padding: calc(env(safe-area-inset-top) + 10px) 14px 10px; background: var(--bg); gap: 8px">
      <button class="icon-btn" type="button" aria-label="بازگشت" (click)="back()"><tk-icon name="right" [size]="18" /></button>
      <span class="grow b">گزارش برای پزشک</span>
      <button class="btn btn-primary btn-sm" type="button" (click)="print()"><tk-icon name="share" [size]="17" /> PDF / چاپ</button>
    </div>

    <div class="print-page" style="padding: 12px 14px calc(env(safe-area-inset-bottom) + 24px)">
      <article style="background: #fff; color: #1f1720; border-radius: 16px; padding: 22px 18px; font-size: 12.5px; line-height: 1.8; box-shadow: 0 2px 12px rgba(0,0,0,.06)">
        <div class="between" style="border-bottom: 2px solid #E11D48; padding-bottom: 10px; align-items: flex-end">
          <div>
            <div style="font-size: 18px; font-weight: 800">گزارش چرخه‌ی قاعدگی</div>
            <div style="color: #6b5560">Menstrual Cycle Report</div>
          </div>
          <div style="text-align: left; color: #6b5560; font-size: 11.5px">تاریخ تهیه: {{ long(today) }}<br />{{ todayG }}</div>
        </div>

        <table style="width: 100%; margin-top: 12px; border-collapse: collapse">
          <tr><td style="color: #6b5560; width: 34%">نام</td><td class="b">{{ store.profile()?.name }}</td></tr>
          <tr><td style="color: #6b5560">سن</td><td class="b">{{ fa(store.profile()?.age ?? '') }} سال</td></tr>
          <tr><td style="color: #6b5560">بازه‌ی گزارش</td><td>{{ coverage() }}</td></tr>
        </table>

        <h3 style="font-size: 14px; margin: 16px 0 6px">خلاصه</h3>
        <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; text-align: center">
          <div style="border: 1px solid #f3d3dc; border-radius: 10px; padding: 8px"><div style="color: #6b5560; font-size: 11px">میانگین طول چرخه</div><b style="font-size: 16px">{{ fa(stats().avgCycle) }} روز</b></div>
          <div style="border: 1px solid #f3d3dc; border-radius: 10px; padding: 8px"><div style="color: #6b5560; font-size: 11px">کوتاه‌ترین–بلندترین</div><b style="font-size: 16px">{{ minmax() }}</b></div>
          <div style="border: 1px solid #f3d3dc; border-radius: 10px; padding: 8px"><div style="color: #6b5560; font-size: 11px">میانگین طول پریود</div><b style="font-size: 16px">{{ fa(stats().avgPeriod) }} روز</b></div>
        </div>
        <div style="margin-top: 6px; color: #6b5560">آخرین پریود: {{ lastStart() }} · پیش‌بینی بعدی: {{ nextStart() }}</div>

        <h3 style="font-size: 14px; margin: 16px 0 6px">تاریخچه‌ی چرخه‌ها</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px">
          <thead><tr style="background: #fdeef2">
            <th style="padding: 6px; text-align: right">شروع (شمسی)</th><th style="padding: 6px; text-align: right">میلادی</th>
            <th style="padding: 6px">طول چرخه</th><th style="padding: 6px">طول پریود</th><th style="padding: 6px">نکته</th>
          </tr></thead>
          <tbody>
            @for (r of rows(); track r.start) {
              <tr style="border-bottom: 1px solid #f6e3e8">
                <td style="padding: 6px">{{ r.j }}</td><td style="padding: 6px; direction: ltr; text-align: right">{{ r.start }}</td>
                <td style="padding: 6px; text-align: center">{{ r.len }}</td><td style="padding: 6px; text-align: center">{{ fa(r.period) }}</td>
                <td style="padding: 6px; text-align: center; color: #BE123C">{{ r.flag }}</td>
              </tr>
            } @empty {
              <tr><td colspan="5" style="padding: 8px; color: #6b5560">هنوز چرخه‌ای ثبت نشده.</td></tr>
            }
          </tbody>
        </table>

        <h3 style="font-size: 14px; margin: 16px 0 6px">علائم پرتکرار (تعداد روزهای ثبت‌شده در هر فاز)</h3>
        @if (heat().length) {
          <table style="width: 100%; border-collapse: collapse; font-size: 11.5px; text-align: center">
            <thead><tr style="background: #fdeef2"><th style="padding: 5px; text-align: right">علامت</th>
              @for (p of phases; track p) { <th style="padding: 5px">{{ labels[p] }}</th> }<th style="padding: 5px">کل</th></tr></thead>
            <tbody>
              @for (h of heat(); track h.symptom) {
                <tr style="border-bottom: 1px solid #f6e3e8"><td style="padding: 5px; text-align: right">{{ h.symptom }}</td>
                  @for (p of phases; track p) { <td style="padding: 5px" [style.background]="h.byPhase[p] ? 'rgba(225,29,72,' + (0.12 + 0.6 * h.byPhase[p] / h.max) + ')' : null">{{ h.byPhase[p] ? fa(h.byPhase[p]) : '–' }}</td> }
                  <td style="padding: 5px" class="b">{{ fa(h.total) }}</td></tr>
              }
            </tbody>
          </table>
          <div style="color: #6b5560; font-size: 11px">علائمی که کمتر از ۲ بار ثبت شده‌اند نمایش داده نمی‌شوند.</div>
        } @else {
          <div style="color: #6b5560">علائمی ثبت نشده است.</div>
        }

        <h3 style="font-size: 14px; margin: 16px 0 6px">داروها / روش پیشگیری</h3>
        <textarea class="field no-print" rows="2" style="background: #fff; color: #1f1720; border-color: #f3d3dc" [ngModel]="store.periodSettings().medications"
                  (ngModelChange)="setField('medications', $event)" placeholder="مثلاً قرص آهن، روش پیشگیری…"></textarea>
        <div class="print-only-text">{{ store.periodSettings().medications || '—' }}</div>

        <h3 style="font-size: 14px; margin: 16px 0 6px">بیماری‌ها یا نکات پزشکی</h3>
        <textarea class="field no-print" rows="2" style="background: #fff; color: #1f1720; border-color: #f3d3dc" [ngModel]="store.periodSettings().conditions"
                  (ngModelChange)="setField('conditions', $event)" placeholder="اختیاری"></textarea>
        <div class="print-only-text">{{ store.periodSettings().conditions || '—' }}</div>

        @if (notes().length) {
          <h3 style="font-size: 14px; margin: 16px 0 6px">یادداشت‌های اخیر</h3>
          @for (n of notes(); track n.date) {
            <div><b>{{ n.d }}:</b> {{ n.text }}</div>
          }
        }

        <div style="margin-top: 18px; padding-top: 10px; border-top: 1px solid #f3d3dc; color: #8a7480; font-size: 10.5px">
          این گزارش بر اساس اطلاعات ثبت‌شده توسط کاربر در برنامه‌ی تسکی تهیه شده و تشخیص پزشکی نیست. پیش‌بینی‌ها تخمینی‌اند.
        </div>
      </article>
    </div>
  `,
  styles: '.print-only-text{display:none} @media print{.print-only-text{display:block}}',
})
export class PeriodReportPrintComponent {
  readonly store = inject(Store);
  private router = inject(Router);
  readonly fa = fa;
  readonly long = (k: string) => formatLong(k);
  readonly today = todayKey();
  readonly todayG = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  readonly phases: Phase[] = ['menstruation', 'follicular', 'ovulation', 'luteal', 'pms'];
  readonly labels: Record<Phase, string> = { menstruation: 'قاعدگی', follicular: 'فولیکولار', ovulation: 'باروری', luteal: 'لوتئال', pms: 'PMS' };

  readonly stats = computed(() => computeStats(this.store.cycles(), this.store.periodSettings()));
  readonly now = computed(() => cycleNow(this.store.cycles(), this.store.periodSettings(), this.today));
  readonly minmax = computed(() => (this.stats().minCycle !== null ? fa(this.stats().minCycle!) + '–' + fa(this.stats().maxCycle!) + ' روز' : '—'));
  readonly lastStart = computed(() => (this.now().start ? formatShort(this.now().start!) + ' ' + fa(jalaliOfKey(this.now().start!).jy) : '—'));
  readonly nextStart = computed(() => (this.now().nextStart ? 'حدود ' + formatShort(this.now().nextStart!) : '—'));

  readonly coverage = computed(() => {
    const c = sortCycles(this.store.cycles());
    if (!c.length) return '—';
    return formatLong(c[0].start) + ' تا ' + formatLong(this.today) + ' (' + fa(Math.max(0, c.length - 1)) + ' چرخه‌ی کامل)';
  });

  readonly rows = computed(() => {
    const c = sortCycles(this.store.cycles());
    const ps = this.store.periodSettings();
    const out = c.map((x, i) => {
      const len = i < c.length - 1 ? Math.round((new Date(c[i + 1].start).getTime() - new Date(x.start).getTime()) / 86400000) : null;
      const period = periodLengthOf(x, ps.periodLength);
      const flags: string[] = [];
      if (len !== null && len < 21) flags.push('کوتاه‌تر از ۲۱ روز');
      if (len !== null && len > 35) flags.push('بلندتر از ۳۵ روز');
      if (period > 7) flags.push('پریود بیش از ۷ روز');
      const j = jalaliOfKey(x.start);
      return {
        start: x.start,
        j: fa(j.jd) + '/' + fa(j.jm) + '/' + fa(j.jy),
        len: len === null ? 'جاری' : fa(len) + ' روز',
        period,
        flag: flags.join('، '),
      };
    });
    return out.reverse();
  });

  readonly heat = computed(() =>
    symptomHeat(this.store.cycles(), this.store.logs(), this.store.periodSettings())
      .filter((h) => h.total >= 2)
      .slice(0, 8)
      .map((h) => ({ ...h, max: Math.max(1, ...Object.values(h.byPhase)) })),
  );

  readonly notes = computed(() =>
    Object.values(this.store.logs())
      .filter((l) => l.note || (l.flow ?? 0) === 3)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 6)
      .map((l) => ({ date: l.date, d: formatShort(l.date), text: [l.flow === 3 ? 'خونریزی ' + FLOWS[3] : '', l.note ?? ''].filter(Boolean).join(' · ') })),
  );

  setField(k: 'medications' | 'conditions', v: string): void {
    this.store.setPeriodSettings({ ...this.store.periodSettings(), [k]: v });
  }

  print(): void {
    window.print();
  }

  back(): void {
    this.router.navigateByUrl('/period/reports');
  }

  protected readonly addDays = addDays;
}
