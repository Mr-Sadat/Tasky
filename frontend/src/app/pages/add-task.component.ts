import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/store.service';
import { CalendarExport } from '../core/services';
import { CATEGORY_COLORS, CategoryId, RepeatRule, Task, UnscheduledTask } from '../core/models';
import { DateKey, addDays, fa, formatLong, nowHHMM, persianWeekday, todayKey, WEEKDAYS } from '../core/jalali';
import { parseQuick } from '../core/logic';
import { IconComponent, Ui } from '../shared/ui';
import { JDateComponent } from '../shared/jdate.component';
import { IcsEvent } from '../core/ics';
import { Confirm } from '../shared/confirm';

@Component({
  selector: 'tk-add-task',
  imports: [FormsModule, IconComponent, JDateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop" (click)="close()"></div>
    <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="heading()">
      <span class="grab" aria-hidden="true"></span>
      <div class="between">
        <h2 class="h1" style="font-size: 18px">{{ scheduling() ? heading() : (task() ? 'ویرایش کار' : 'کار جدید') }}</h2>
        <button class="icon-btn" type="button" aria-label="بستن" [disabled]="saving()" (click)="close()"><tk-icon name="close" [size]="18" /></button>
      </div>

      <div>
        <label class="sr-only" for="tt">عنوان کار</label>
        <input id="tt" class="field" style="font-weight: 700; font-size: 16px; border-color: var(--accent)" placeholder="چی کار داری؟"
               [ngModel]="title()" (ngModelChange)="onTitle($event)" maxlength="80" autocomplete="off" />
        @if (!task() && !scheduling()) {
          <div class="muted" style="margin-top: 6px">نکته: بنویس «جلسه فردا ساعت ۱۰ به مدت ۱ ساعت» تا خودکار پر بشه</div>
        }
      </div>

      <div>
        <p class="label">کِی؟</p>
        <div class="chips">
          <button type="button" class="chip" [class.on]="!picking() && date() === today" (click)="setDay(0)">امروز</button>
          <button type="button" class="chip" [class.on]="!picking() && date() === plus(1)" (click)="setDay(1)">فردا</button>
          <button type="button" class="chip" [class.on]="!picking() && date() === plus(2)" (click)="setDay(2)">پس‌فردا</button>
          <button type="button" class="chip" [class.on]="picking() || isOther()" (click)="picking.set(true)">
            <tk-icon name="calendar" [size]="15" /> {{ isOther() && !picking() ? short() : 'تقویم' }}
          </button>
        </div>
        @if (picking()) {
          <div style="margin-top: 10px"><tk-jdate [(value)]="date" [yearsBack]="0" /></div>
        }
        <div class="muted" style="margin-top: 6px">{{ long() }}</div>
      </div>

      <div class="grid-2">
        <div>
          <p class="label">ساعت شروع</p>
          <div class="row" style="gap: 6px; direction: ltr">
            <label class="sr-only" for="hh">ساعت</label>
            <select id="hh" class="field" [ngModel]="hh()" (ngModelChange)="hh.set($event)">
              @for (h of hours; track h) { <option [value]="h">{{ fa(h) }}</option> }
            </select>
            <b>:</b>
            <label class="sr-only" for="mm">دقیقه</label>
            <select id="mm" class="field" [ngModel]="mm()" (ngModelChange)="mm.set($event)">
              @for (m of minutes; track m) { <option [value]="m">{{ fa(m) }}</option> }
            </select>
          </div>
        </div>
        <div>
          <p class="label">مدت</p>
          <div class="dur-grid">
            @for (d of durations; track d.v) {
              <button type="button" class="chip" style="padding: 0 6px" [class.on]="duration() === d.v" (click)="duration.set(d.v)">{{ d.t }}</button>
            }
          </div>
        </div>
      </div>
      @if (!isPreset()) {
        <div class="row">
          <label class="label" for="cd" style="margin: 0">مدت دلخواه (دقیقه)</label>
          <select id="cd" class="field grow" [ngModel]="duration()" (ngModelChange)="duration.set(+$event)">
            @for (m of customDurations; track m) { <option [value]="m">{{ fa(m) }}</option> }
          </select>
        </div>
      }
      <div>
        <button type="button" class="chip" style="margin-bottom: 8px" (click)="duration.set(isPreset() ? 45 : 30)">{{ isPreset() ? 'مدت دلخواه…' : 'مدت آماده' }}</button>
      </div>

      <div>
        <p class="label">دسته</p>
        <div class="chips">
          @for (c of cats(); track c.id) {
            <button type="button" class="chip" [class.on]="category() === c.id" (click)="category.set(c.id)">
              <span class="dot" [style.background]="c.color"></span>{{ c.title }}
            </button>
          }
          <button type="button" class="chip" aria-label="دسته‌ی دلخواه" [class.on]="newCat() !== null" (click)="openNewCat()"><tk-icon name="edit" [size]="15" /></button>
        </div>
        @if (newCat(); as nc) {
          <div class="card soft col" style="gap: 10px; margin-top: 10px">
            <label class="label" for="nc" style="margin: 0">دسته‌ی تازه</label>
            <input id="nc" class="field" maxlength="20" placeholder="مثلاً: ورزش، خرید، پروژه" [ngModel]="nc.title" (ngModelChange)="newCat.set({ title: $event, color: nc.color })" />
            <div class="chips" role="radiogroup" aria-label="رنگ دسته">
              @for (col of catColors; track col) {
                <button type="button" role="radio" class="color-dot" [attr.aria-checked]="nc.color === col" [attr.aria-label]="'رنگ ' + ($index + 1)"
                        [style.background]="col" [class.on]="nc.color === col" (click)="newCat.set({ title: nc.title, color: col })"></button>
              }
            </div>
            <div class="row" style="gap: 8px">
              <button type="button" class="btn btn-primary btn-sm grow" [disabled]="!nc.title.trim()" (click)="saveNewCat(nc)">افزودن دسته</button>
              <button type="button" class="btn btn-ghost btn-sm" (click)="newCat.set(null)">انصراف</button>
            </div>
            @if (customCats().length) {
              <div class="muted">دسته‌های خودت (برای حذف، روی × بزن):</div>
              <div class="chips">
                @for (c of customCats(); track c.id) {
                  <button type="button" class="chip" [attr.aria-label]="'حذف دسته‌ی ' + c.title" (click)="removeCat(c.id, c.title)">
                    <span class="dot" [style.background]="c.color"></span>{{ c.title }} ×
                  </button>
                }
              </div>
            }
          </div>
        }
      </div>

      <div class="list" style="background: var(--surface-2)">
        <div class="list-row">
          <tk-icon name="bell" [size]="20" />
          <label class="grow" for="al">هشدار</label>
          <select id="al" class="field" style="width: auto; height: 38px" [ngModel]="alarm()" (ngModelChange)="alarm.set(+$event)">
            @for (a of alarms; track a.v) { <option [value]="a.v">{{ a.t }}</option> }
          </select>
        </div>
        @if (!task() && !scheduling()) {
          <div class="list-row">
            <tk-icon name="repeat" [size]="20" />
            <label class="grow" for="rp">تکرار</label>
            <select id="rp" class="field" style="width: auto; height: 38px" [ngModel]="repeat()" (ngModelChange)="repeat.set($event)">
              <option value="none">بدون تکرار</option>
              <option value="daily">هر روز</option>
              <option value="weekdays">شنبه تا چهارشنبه</option>
              <option value="weekly">هر هفته، {{ weekdayName() }}</option>
            </select>
          </div>
        }
        @if (!scheduling()) {
          <div class="list-row">
            <tk-icon name="calendar" [size]="20" />
            <div class="grow">
              <div>افزودن به تقویم گوشی</div>
              <div class="muted">زنگ مطمئن حتی وقتی تسکی بسته‌ست</div>
            </div>
            <button type="button" class="switch" role="switch" [class.on]="toCalendar()" [attr.aria-checked]="toCalendar()"
                    aria-label="افزودن به تقویم گوشی" (click)="toCalendar.set(!toCalendar())"></button>
          </div>
        }
      </div>

      <button class="btn btn-primary btn-block" type="button" [disabled]="!title().trim() || saving()" (click)="save()">
        {{ scheduling() ? 'انتقال به برنامه' : (task() ? 'ذخیره تغییرات' : 'ذخیره کار') }}
      </button>
    </div>
  `,
})
export class AddTaskComponent implements OnInit {
  readonly date = signal<DateKey>(todayKey());
  readonly initialDate = input.required<DateKey>({ alias: 'date' });
  readonly task = input<Task | null>(null);
  readonly scheduling = input<UnscheduledTask | null>(null);
  readonly closed = output<void>();
  readonly saving = signal(false);
  readonly heading = computed(() => this.scheduling() ? 'مشخص کردن زمان' : this.task() ? 'ویرایش کار' : 'افزودن کار جدید');

  private store = inject(Store);
  private cal = inject(CalendarExport);
  private ui = inject(Ui);
  private confirm = inject(Confirm);
  readonly fa = fa;
  readonly cats = computed(() => this.store.categories());
  readonly customCats = computed(() => this.store.settings().customCats ?? []);
  readonly catColors = CATEGORY_COLORS;
  readonly newCat = signal<{ title: string; color: string } | null>(null);
  readonly today = todayKey();
  readonly hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  readonly minutes = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
  readonly durations = [
    { v: 5, t: '۵ د' },
    { v: 10, t: '۱۰ د' },
    { v: 15, t: '۱۵ د' },
    { v: 30, t: '۳۰ د' },
    { v: 60, t: '۱ ساعت' },
    { v: 120, t: '۲ ساعت' },
  ];
  readonly customDurations = [20, 25, 40, 45, 50, 75, 90, 150, 180, 240, 300, 360, 480];
  readonly alarms = [
    { v: -1, t: 'بدون هشدار' },
    { v: 0, t: 'سر وقت' },
    { v: 5, t: '۵ دقیقه قبل' },
    { v: 10, t: '۱۰ دقیقه قبل' },
    { v: 15, t: '۱۵ دقیقه قبل' },
    { v: 30, t: '۳۰ دقیقه قبل' },
    { v: 60, t: '۱ ساعت قبل' },
  ];

  readonly title = signal('');
  readonly hh = signal('09');
  readonly mm = signal('00');
  readonly duration = signal(30);
  readonly category = signal<CategoryId>('personal');
  readonly alarm = signal(10);
  readonly repeat = signal<RepeatRule>('none');
  readonly toCalendar = signal(true);
  readonly picking = signal(false);

  readonly isPreset = computed(() => this.durations.some((d) => d.v === this.duration()));
  readonly isOther = computed(() => ![this.today, this.plus(1), this.plus(2)].includes(this.date()));
  readonly long = computed(() => formatLong(this.date()));
  readonly short = computed(() => formatLong(this.date(), false));
  readonly weekdayName = computed(() => WEEKDAYS[persianWeekday(this.date())]);

  ngOnInit(): void {
    const t = this.task();
    const s = this.store.settings();
    this.date.set(t?.date ?? this.initialDate());
    if (t) {
      this.title.set(t.title);
      [this.hh, this.mm].forEach((sig, i) => sig.set(t.time.split(':')[i]));
      this.duration.set(t.duration);
      this.category.set(t.category);
      this.alarm.set(t.alarmLead);
      this.toCalendar.set(false);
    } else {
      this.title.set(this.scheduling()?.title ?? '');
      // Default start: next round half hour.
      const [h, m] = nowHHMM().split(':').map(Number);
      const next = h * 60 + m + 30 - ((h * 60 + m) % 30);
      const nh = Math.min(23, Math.floor(next / 60));
      this.hh.set(String(nh).padStart(2, '0'));
      this.mm.set(next >= 24 * 60 ? '30' : String(next % 60).padStart(2, '0'));
      this.alarm.set(s.defaultAlarmLead);
      this.toCalendar.set(s.addToCalendarDefault);
    }
  }

  plus(n: number): DateKey {
    return addDays(this.today, n);
  }

  setDay(n: number): void {
    this.picking.set(false);
    this.date.set(this.plus(n));
  }

  onTitle(v: string): void {
    this.title.set(v);
    if (this.task() || this.scheduling()) return;
    const p = parseQuick(v);
    if (p.dayOffset !== undefined) this.date.set(this.plus(p.dayOffset));
    if (p.time) {
      const [h, m] = p.time.split(':');
      this.hh.set(h);
      this.mm.set(String(Math.round(+m / 5) * 5 % 60).padStart(2, '0'));
    }
    if (p.duration) this.duration.set(p.duration);
  }

  openNewCat(): void {
    this.newCat.set(this.newCat() ? null : { title: '', color: CATEGORY_COLORS[this.customCats().length % CATEGORY_COLORS.length] });
  }

  saveNewCat(nc: { title: string; color: string }): void {
    if (!nc.title.trim()) return;
    if (this.cats().some((c) => c.title === nc.title.trim())) {
      this.ui.say('این دسته از قبل هست.');
      return;
    }
    const c = this.store.addCategory(nc.title, nc.color);
    this.category.set(c.id);
    this.newCat.set(null);
  }

  async removeCat(id: string, title: string): Promise<void> {
    const ok = await this.confirm.ask({ title: 'حذف دسته‌ی «' + title + '»؟', body: 'کارهایی که این دسته را دارند می‌مانند و «بدون دسته» نشان داده می‌شوند.', ok: 'حذف', danger: true });
    if (!ok) return;
    this.store.deleteCategory(id);
    if (this.category() === id) this.category.set('personal');
  }

  close(): void {
    if (!this.saving()) this.closed.emit();
  }

  save(): void {
    const raw = this.title().trim();
    if (!raw || this.saving()) return;
    const source = this.scheduling();
    const parsed = this.task() || source ? { title: raw } : parseQuick(raw);
    const title = parsed.title || raw;
    const time = this.hh() + ':' + this.mm();
    const base = { title, date: this.date(), time, duration: this.duration(), category: this.category(), alarmLead: this.alarm() };
    if (source) {
      void this.schedule(source.id, base);
      return;
    }
    const events: IcsEvent[] = [];
    const t = this.task();
    if (t) {
      const moved = t.date !== base.date || t.time !== base.time || t.duration !== base.duration || t.title !== base.title;
      this.store.updateTask(t.id, moved ? { ...base, calAddedAt: undefined } : base);
      if (this.toCalendar()) {
        events.push(this.cal.taskEvent({ ...t, ...base }));
        this.store.markInCalendar({ ...t, ...base });
      }
      this.ui.say('تغییرات ذخیره شد.');
    } else if (this.repeat() === 'none') {
      const made = this.store.addTask(base);
      if (this.toCalendar()) {
        events.push(this.cal.taskEvent(made));
        this.store.markInCalendar(made);
      }
      this.ui.say(this.toCalendar() ? 'ذخیره شد. «Add to Calendar» رو بزن تا هشدار تنظیم بشه.' : 'کار ذخیره شد.');
    } else {
      const made = this.store.addSeries({ ...base, startDate: this.date(), rule: this.repeat(), weekday: persianWeekday(this.date()) });
      if (this.toCalendar() && made[0]) {
        const rr = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=SA,SU,MO,TU,WE', weekly: 'FREQ=WEEKLY', none: '' }[this.repeat()];
        events.push({ ...this.cal.taskEvent(made[0]), uid: 'series-' + made[0].seriesId, rrule: rr });
        this.store.markInCalendar(made[0]);
      }
      this.ui.say('کار تکراری ذخیره شد.');
    }
    // Synchronous, still inside the tap: iOS then shows its "Add to Calendar" sheet.
    if (events.length) this.cal.open(events, 'tasky-' + title.slice(0, 20));
    this.closed.emit();
  }

  private async schedule(id: string, plan: Omit<Task, 'id' | 'done' | 'createdAt'>): Promise<void> {
    this.saving.set(true);
    try {
      if (await this.store.scheduleTask(id, plan)) {
        this.ui.say('کار به برنامه‌ی ' + formatLong(plan.date, false) + ' منتقل شد.');
      } else {
        this.ui.say('این کار دیگر در فهرست بدون زمان‌بندی نیست.');
      }
      this.closed.emit();
    } catch {
      this.ui.say('زمان کار ذخیره نشد. دوباره تلاش کن.');
    } finally {
      this.saving.set(false);
    }
  }
}
