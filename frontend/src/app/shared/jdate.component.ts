import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { DateKey, MONTHS, fa, jalaliMonthLength, jalaliOfKey, keyOfJalali, todayKey } from '../core/jalali';

/** Jalali date picker made of three native selects (best on phones: native wheel pickers). */
@Component({
  selector: 'tk-jdate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row" style="gap: 8px">
      <label class="sr-only" [attr.for]="id() + '-d'">روز</label>
      <select class="field" style="flex: 1" [id]="id() + '-d'" [value]="j().jd" (change)="set('jd', $event)">
        @for (d of days(); track d) {
          <option [value]="d" [selected]="d === j().jd">{{ fa(d) }}</option>
        }
      </select>
      <label class="sr-only" [attr.for]="id() + '-m'">ماه</label>
      <select class="field" style="flex: 1.6" [id]="id() + '-m'" (change)="set('jm', $event)">
        @for (m of months; track $index) {
          <option [value]="$index + 1" [selected]="$index + 1 === j().jm">{{ m }}</option>
        }
      </select>
      @if (withYear()) {
        <label class="sr-only" [attr.for]="id() + '-y'">سال</label>
        <select class="field" style="flex: 1.2" [id]="id() + '-y'" (change)="set('jy', $event)">
          @for (y of years(); track y) {
            <option [value]="y" [selected]="y === j().jy">{{ fa(y) }}</option>
          }
        </select>
      }
    </div>
  `,
})
export class JDateComponent {
  readonly value = model<DateKey>(todayKey());
  readonly withYear = input(true);
  readonly yearsBack = input(1);
  readonly yearsAhead = input(2);
  readonly id = input('jd' + Math.random().toString(36).slice(2, 7));
  readonly fa = fa;
  readonly months = MONTHS;

  readonly j = computed(() => jalaliOfKey(this.value()));
  readonly days = computed(() => {
    const n = jalaliMonthLength(this.j().jy, this.j().jm);
    return Array.from({ length: n }, (_, i) => i + 1);
  });
  readonly years = computed(() => {
    const now = jalaliOfKey(todayKey()).jy;
    const out: number[] = [];
    for (let y = now - this.yearsBack(); y <= now + this.yearsAhead(); y++) out.push(y);
    return out;
  });

  set(part: 'jy' | 'jm' | 'jd', e: Event): void {
    const v = +(e.target as HTMLSelectElement).value;
    const cur = { ...this.j(), [part]: v };
    cur.jd = Math.min(cur.jd, jalaliMonthLength(cur.jy, cur.jm));
    this.value.set(keyOfJalali(cur.jy, cur.jm, cur.jd));
  }
}
