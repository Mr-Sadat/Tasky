import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Store } from '../core/store.service';
import { OccasionsService } from '../core/services';
import { CATEGORIES, Task } from '../core/models';
import { Confirm } from '../shared/confirm';
import { DateKey, MONTHS, WEEKDAYS_SHORT, fa, formatDuration, formatLong, gregorianSpan, jalaliOfKey, todayKey } from '../core/jalali';
import { IconComponent, ModeSwitchComponent, Ui, monthCells } from '../shared/ui';

@Component({
  selector: 'tk-calendar',
  imports: [IconComponent, ModeSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="topbar">
        <div>
          <h1 class="h1">{{ months[jm() - 1] }} {{ fa(jy()) }}</h1>
          <div class="sub">{{ greg() }}</div>
        </div>
        <div class="row" style="gap: 8px">
          <button class="icon-btn" type="button" aria-label="ماه قبل" (click)="shift(-1)"><tk-icon name="right" [size]="18" /></button>
          <button class="icon-btn" type="button" aria-label="ماه بعد" (click)="shift(1)"><tk-icon name="left" [size]="18" /></button>
        </div>
      </header>
      <div class="between">
        <button type="button" class="chip" (click)="goToday()">امروز</button>
        <tk-mode-switch />
      </div>

      <div>
        <div class="cal-head">
          @for (w of weekdays; track $index) { <span [style.color]="$index === 6 ? 'var(--danger)' : null">{{ w }}</span> }
        </div>
        <div class="cal-grid">
          @for (c of cells(); track $index) {
            @if (c.key) {
              <button type="button" class="cal-day" [class.today]="c.key === today()" [class.sel]="c.key === sel()"
                      [class.holiday]="c.holiday" [attr.aria-label]="c.aria" [attr.aria-pressed]="c.key === sel()" (click)="sel.set(c.key)">
                <span>{{ c.label }}</span>
                <span class="d" [style.background]="c.key === sel() ? 'var(--accent-ink)' : c.dot"></span>
              </button>
            } @else {
              <span class="cal-day empty"></span>
            }
          }
        </div>
        <div class="row small sub" style="justify-content: center; gap: 14px; margin-top: 10px">
          <span class="row" style="gap: 4px"><span class="dot" style="background: var(--danger)"></span>تعطیل</span>
          <span class="row" style="gap: 4px"><span class="dot" style="background: #60A5FA"></span>مناسبت</span>
          <span class="row" style="gap: 4px"><span class="dot" style="background: #FBBF24"></span>شخصی</span>
          <span class="row" style="gap: 4px"><span class="dot" style="background: var(--accent)"></span>کار</span>
        </div>
      </div>

      <section class="card col" style="border-radius: 24px; gap: 10px">
        <div class="between">
          <h2 class="h2">{{ selTitle() }}</h2>
          <span class="muted">{{ fa(dayItems().length) }} مورد</span>
        </div>
        @for (it of dayItems(); track $index) {
          <div class="row" style="padding: 10px 12px; border-radius: 14px; background: var(--surface-2)">
            <span style="width: 4px; height: 34px; border-radius: 2px; flex: none" [style.background]="it.color"></span>
            <div class="grow">
              <div style="font-size: 13.5px; font-weight: 700" [style.text-decoration]="it.done ? 'line-through' : null">{{ it.title }}</div>
              <div class="muted">{{ it.sub }}{{ it.est ? ' · تاریخ تقریبی' : '' }}</div>
            </div>
            @if (it.task) {
              <button type="button" class="btn-icon" [attr.aria-label]="'ویرایش ' + it.title" (click)="ui.openAdd(it.task.date, it.task)"><tk-icon name="edit" [size]="17" /></button>
              <button type="button" class="btn-icon danger" [attr.aria-label]="'حذف ' + it.title" (click)="remove(it.task)"><tk-icon name="trash" [size]="17" /></button>
            }
          </div>
        } @empty {
          <div class="sub center" style="padding: 8px">برنامه‌ای ثبت نشده؛ یه روز آزاد!</div>
        }
        <button type="button" class="btn btn-ghost btn-block" style="border-style: dashed; color: var(--accent)" (click)="ui.openAdd(sel())">
          + افزودن کار به این روز
        </button>
      </section>
    </div>
  `,
})
export class CalendarComponent {
  readonly store = inject(Store);
  readonly occ = inject(OccasionsService);
  readonly ui = inject(Ui);
  readonly fa = fa;
  readonly months = MONTHS;
  readonly weekdays = WEEKDAYS_SHORT;
  readonly today = computed(() => this.store.today());
  readonly sel = signal<DateKey>(todayKey());
  readonly jy = signal(jalaliOfKey(todayKey()).jy);
  readonly jm = signal(jalaliOfKey(todayKey()).jm);
  readonly greg = computed(() => gregorianSpan(this.jy(), this.jm()));

  readonly cells = computed(() => {
    const tasks = this.store.tasks();
    const byDay = new Set(tasks.map((t) => t.date));
    return monthCells(this.jy(), this.jm()).map((c) => {
      if (!c.key) return { ...c, holiday: false, dot: 'transparent', aria: '' };
      const occ = this.occ.on(c.key);
      const holiday = c.weekday === 6 || occ.some((o) => o.holiday);
      const dot = occ.some((o) => o.personal) ? '#FBBF24' : occ.some((o) => o.holiday) ? 'var(--danger)' : occ.length ? '#60A5FA' : byDay.has(c.key) ? 'var(--accent)' : 'transparent';
      return { ...c, holiday, dot, aria: c.label + ' ' + this.months[this.jm() - 1] + (occ.length ? '، ' + occ[0].title : '') };
    });
  });

  readonly selTitle = computed(() => formatLong(this.sel(), false));

  readonly dayItems = computed(() => {
    const items: { title: string; sub: string; color: string; done?: boolean; task?: Task; est?: boolean }[] = [];
    for (const o of this.occ.on(this.sel())) {
      items.push({
        title: o.title,
        sub: o.personal ? 'مناسبت شخصی' : o.holiday ? 'تعطیل رسمی' : 'مناسبت',
        color: o.personal ? '#FBBF24' : o.holiday ? 'var(--danger)' : '#60A5FA',
        est: o.estimated,
      });
    }
    for (const t of this.store.tasksOn(this.sel())) {
      items.push({
        title: t.title,
        sub: fa(t.time) + ' · ' + formatDuration(t.duration) + (t.done ? ' · انجام شد' : ''),
        color: CATEGORIES.find((c) => c.id === t.category)?.color ?? '#94A3B8',
        done: t.done,
        task: t,
      });
    }
    return items;
  });

  private confirm = inject(Confirm);

  async remove(t: Task): Promise<void> {
    if (!(await this.confirm.ask({ title: 'حذف «' + t.title + '»؟', ok: 'حذف', danger: true }))) return;
    this.store.deleteTask(t.id);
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
