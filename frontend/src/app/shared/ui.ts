import { ChangeDetectionStrategy, Component, Injectable, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Store } from '../core/store.service';
import { DateKey, fa, jalaliMonthLength, keyOfJalali, persianWeekday } from '../core/jalali';
import { Task, UnscheduledTask } from '../core/models';

/** App-wide UI state: add-task sheet, toasts. */
@Injectable({ providedIn: 'root' })
export class Ui {
  readonly taskSheet = signal<{ date: DateKey; editing?: Task; scheduling?: UnscheduledTask } | null>(null);

  openAdd(date: DateKey, task?: Task): void {
    this.taskSheet.set({ date, editing: task });
  }

  openSchedule(date: DateKey, task: UnscheduledTask): void {
    this.taskSheet.set({ date, scheduling: task });
  }

  closeAdd(): void {
    this.taskSheet.set(null);
  }
  readonly toast = signal<string | null>(null);
  private t: ReturnType<typeof setTimeout> | undefined;

  say(msg: string, ms = 2600): void {
    this.toast.set(msg);
    clearTimeout(this.t);
    this.t = setTimeout(() => this.toast.set(null), ms);
  }
}

const ICONS: Record<string, string> = {
  today: 'M4 6h16M4 12h10M4 18h7',
  calendar: 'M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 10h18M8 2v4M16 2v4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  plus: 'M12 5v14M5 12h14',
  more: 'M12 5.5h.01M12 12h.01M12 18.5h.01',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
  heart: 'M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  check: 'M5 12l5 5 9-10',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4',
  close: 'M6 6l12 12M18 6L6 18',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  gift: 'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C10 4 6 4 6 7s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  cycle: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 2v4',
  drop: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
  report: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  upload: 'M12 15V3M7 8l5-5 5 5M4 21h16',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8h.01M12 11v5',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  share: 'M12 3v12M7 8l5-5 5 5M5 14v6h14v-6',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M9 2h6',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5q3.5 3 7 0M9 9.5h.01M15 9.5h.01',
  phone: 'M7 2h10v20H7zM11 18h2',
  star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z',
};

@Component({
  selector: 'tk-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    [attr.stroke-width]="stroke()" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="d()" /></svg>`,
  styles: ':host{display:inline-flex;flex:none}',
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input(22);
  readonly stroke = input(2);
  readonly d = computed(() => ICONS[this.name()] ?? '');
}

@Component({
  selector: 'tk-mode-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.isFemale()) {
      <div class="mode-switch" role="group" aria-label="تغییر حالت">
        <button type="button" [class.on]="store.mode() === 'tasky'" [attr.aria-pressed]="store.mode() === 'tasky'" (click)="go('tasky')">تسکی</button>
        <button type="button" [class.on]="store.mode() === 'period'" [attr.aria-pressed]="store.mode() === 'period'" (click)="go('period')">پریود</button>
      </div>
    }
  `,
})
export class ModeSwitchComponent {
  readonly store = inject(Store);
  private router = inject(Router);

  go(mode: 'tasky' | 'period'): void {
    if (this.store.mode() === mode) return;
    this.store.patchSettings({ mode });
    this.router.navigateByUrl(mode === 'period' ? '/period' : '/today');
  }
}

@Component({
  selector: 'tk-bottom-nav',
  imports: [RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="nav no-print" aria-label="منوی اصلی" dir="rtl">
      <span class="nav-lens" aria-hidden="true"></span>
      @if (store.mode() === 'period') {
        <a routerLink="/period" data-slot="0" routerLinkActive="on" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }"><tk-icon name="chart" [size]="21" /><span>داشبورد</span></a>
        <a routerLink="/period/calendar" data-slot="1" routerLinkActive="on" ariaCurrentWhenActive="page"><tk-icon name="calendar" [size]="21" /><span>تقویم</span></a>
        <button class="fab" type="button" aria-label="ثبت حال امروز" (click)="checkin()"><span class="fab-disc"><tk-icon name="plus" [size]="28" [stroke]="2" /></span><span>ثبت حال</span></button>
        <a routerLink="/period/reports" data-slot="3" routerLinkActive="on" ariaCurrentWhenActive="page"><tk-icon name="report" [size]="21" /><span>گزارش‌ها</span></a>
        <a routerLink="/profile" data-slot="4" routerLinkActive="on" ariaCurrentWhenActive="page"><tk-icon name="user" [size]="21" /><span>پروفایل</span></a>
      } @else {
        <a routerLink="/today" data-slot="0" routerLinkActive="on" ariaCurrentWhenActive="page"><tk-icon name="today" [size]="21" /><span>امروز</span></a>
        <a routerLink="/calendar" data-slot="1" routerLinkActive="on" ariaCurrentWhenActive="page"><tk-icon name="calendar" [size]="21" /><span>تقویم</span></a>
        <button class="fab" type="button" aria-label="افزودن کار" (click)="ui.openAdd(store.today())"><span class="fab-disc"><tk-icon name="plus" [size]="28" [stroke]="2" /></span><span>افزودن</span></button>
        <a routerLink="/dashboard" data-slot="3" routerLinkActive="on" ariaCurrentWhenActive="page"><tk-icon name="chart" [size]="21" /><span>داشبورد</span></a>
        <a routerLink="/profile" data-slot="4" routerLinkActive="on" ariaCurrentWhenActive="page"><tk-icon name="user" [size]="21" /><span>پروفایل</span></a>
      }
    </nav>
  `,
})
export class BottomNavComponent {
  readonly store = inject(Store);
  readonly ui = inject(Ui);
  private router = inject(Router);

  checkin(): void {
    this.router.navigateByUrl('/period/checkin');
  }
}

// ---------- Month grid helper ----------

export interface MonthCell {
  key: DateKey | null;
  day: number;
  label: string;
  weekday: number;
}

export function monthCells(jy: number, jm: number): MonthCell[] {
  const first = keyOfJalali(jy, jm, 1);
  const offset = persianWeekday(first);
  const cells: MonthCell[] = [];
  for (let i = 0; i < offset; i++) cells.push({ key: null, day: 0, label: '', weekday: i });
  const len = jalaliMonthLength(jy, jm);
  for (let d = 1; d <= len; d++) {
    const key = keyOfJalali(jy, jm, d);
    cells.push({ key, day: d, label: fa(d), weekday: (offset + d - 1) % 7 });
  }
  return cells;
}

