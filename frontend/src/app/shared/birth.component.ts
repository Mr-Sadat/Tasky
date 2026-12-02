import { ChangeDetectionStrategy, Component, computed, effect, input, model, signal } from '@angular/core';
import { MONTHS, fa, jalaliMonthLength, jalaliOfKey, todayKey } from '../core/jalali';
import { JalaliDate } from '../core/models';

/** Date of birth: three native selects (روز | ماه | سال), Jalali, empty until chosen. */
@Component({
  selector: 'tk-birth',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="birth-row">
      <select class="field" [id]="id() + '-d'" aria-label="روز تولد" (change)="pick('d', $event)" [class.placeholder]="!d()">
        <option value="" [selected]="!d()" disabled>روز</option>
        @for (x of days(); track x) {
          <option [value]="x" [selected]="x === d()">{{ fa(x) }}</option>
        }
      </select>
      <select class="field" [id]="id() + '-m'" aria-label="ماه تولد" (change)="pick('m', $event)" [class.placeholder]="!m()">
        <option value="" [selected]="!m()" disabled>ماه</option>
        @for (x of months; track $index) {
          <option [value]="$index + 1" [selected]="$index + 1 === m()">{{ x }}</option>
        }
      </select>
      <select class="field" [id]="id() + '-y'" aria-label="سال تولد" (change)="pick('y', $event)" [class.placeholder]="!y()">
        <option value="" [selected]="!y()" disabled>سال</option>
        @for (x of years; track x) {
          <option [value]="x" [selected]="x === y()">{{ fa(x) }}</option>
        }
      </select>
    </div>
  `,
  styles: `
    .birth-row { display: grid; grid-template-columns: 0.9fr 1.3fr 1.1fr; gap: 8px; }
    .birth-row .field { padding-inline: 10px; }
    .placeholder { color: var(--muted); }
  `,
})
export class BirthComponent {
  readonly value = model<JalaliDate | undefined>(undefined);
  readonly id = input('bd');
  readonly fa = fa;
  readonly months = MONTHS;
  readonly years = (() => {
    const now = jalaliOfKey(todayKey()).jy;
    return Array.from({ length: 96 }, (_, i) => now - 5 - i);
  })();

  readonly d = signal(0);
  readonly m = signal(0);
  readonly y = signal(0);
  readonly days = computed(() => Array.from({ length: this.m() ? jalaliMonthLength(this.y() || 1403, this.m()) : 31 }, (_, i) => i + 1));

  constructor() {
    effect(() => {
      const v = this.value();
      if (v && (v.jd !== this.d() || v.jm !== this.m() || v.jy !== this.y())) {
        this.d.set(v.jd);
        this.m.set(v.jm);
        this.y.set(v.jy);
      }
    });
  }

  pick(part: 'd' | 'm' | 'y', e: Event): void {
    const v = +(e.target as HTMLSelectElement).value;
    this[part].set(v);
    if (this.d() && this.m() && this.y()) {
      const jd = Math.min(this.d(), jalaliMonthLength(this.y(), this.m()));
      this.d.set(jd);
      this.value.set({ jy: this.y(), jm: this.m(), jd });
    } else {
      this.value.set(undefined);
    }
  }
}
