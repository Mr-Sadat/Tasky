import { yourWord } from '../core/logic';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Store } from '../core/store.service';
import { BackupService, CalendarExport, OccasionsService, Quote, QuotesService } from '../core/services';
import { AutoBackupService } from '../core/system';
import { Confirm } from '../shared/confirm';
import { Task } from '../core/models';
import { dateAt, diffDays, fa, formatDuration, formatLong, formatShort, minutesOf } from '../core/jalali';
import { liveStreak, stageOf } from '../core/logic';
import { IconComponent, ModeSwitchComponent, Ui } from '../shared/ui';
import { JavanehComponent, JavanehMood } from '../avatars/javaneh.component';

@Component({
  selector: 'tk-today',
  imports: [RouterLink, IconComponent, ModeSwitchComponent, JavanehComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="topbar">
        <a routerLink="/profile" class="row" style="text-decoration: none; color: inherit" aria-label="پروفایل">
          <tk-javaneh [stage]="stage().index" [mood]="mood()" [size]="46" />
          <div>
            <div style="font-size: 17px; font-weight: 800">{{ greeting() }}، {{ store.profile()?.name }}</div>
            <div class="sub">{{ dateLabel() }}</div>
          </div>
        </a>
        <div class="row" style="gap: 6px">
          <a class="icon-btn" routerLink="/share-tasks" aria-label="فرستادن و دریافت کارها"><tk-icon name="send" [size]="19" /></a>
          <tk-mode-switch />
        </div>
      </header>

      <section class="card hero row" style="gap: 16px">
        <svg width="68" height="68" viewBox="0 0 68 68" role="img" [attr.aria-label]="fa(pct()) + ' درصد انجام شده'">
          <circle cx="34" cy="34" r="28" stroke="rgba(255,255,255,.2)" stroke-width="8" fill="none" />
          <circle cx="34" cy="34" r="28" stroke="#A3E635" stroke-width="8" fill="none" stroke-linecap="round"
                  [attr.stroke-dasharray]="ring()" transform="rotate(-90 34 34)" style="transition: stroke-dasharray .5s" />
          <text x="34" y="39" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" font-family="Vazirmatn">{{ fa(pct()) }}٪</text>
        </svg>
        <div class="grow">
          @if (tasks().length) {
            <div style="font-size: 16px; font-weight: 800">{{ fa(doneCount()) }} از {{ fa(tasks().length) }} کار امروز انجام شد</div>
          } @else {
            <div style="font-size: 16px; font-weight: 800">امروز هنوز کاری ثبت نکردی</div>
          }
          <div style="font-size: 12.5px; opacity: .85; margin-top: 3px">{{ heroLine() }}</div>
          @if (tasks().length) {
            <a routerLink="/share" class="hero-share"><tk-icon name="share" [size]="14" /> اشتراک پیشرفت من</a>
          }
        </div>
      </section>

      @for (u of occ.upcoming(); track u.o.id) {
        <div class="card warn row">
          <tk-icon name="gift" [size]="22" style="color: var(--warn)" />
          <div class="grow small">
            @if (u.days === 0) { <b>امروز</b> {{ u.o.title }} است! }
            @else { <b>{{ fa(u.days) }} روز</b> تا {{ u.o.title }} — {{ short(u.date) }} }
            @if (u.years) { <span class="muted"> ({{ fa(u.years) }} سالگی)</span> }
          </div>
        </div>
      }
      @if (todayOcc().length) {
        <div class="row small sub" style="gap: 6px; flex-wrap: wrap">
          <tk-icon name="star" [size]="15" />
          @for (o of todayOcc(); track o.title) {
            <span [style.color]="o.holiday ? 'var(--danger)' : null">{{ o.title }}</span>
            @if (!$last) { <span>·</span> }
          }
        </div>
      }
      @if (backups.exportDue()) {
        <button type="button" class="card soft row small" style="border: 0; text-align: right; width: 100%; color: inherit" (click)="backupNow()">
          <tk-icon name="download" [size]="18" /><span class="grow">وقت پشتیبان‌گیریه؛ با یه لمس در پوشه‌ی Tasky ذخیره کن.</span><tk-icon name="left" [size]="16" />
        </button>
      }
      @if (backups.failed()) {
        <a routerLink="/profile" class="card warn row small" style="text-decoration: none; color: inherit">
          <tk-icon name="info" [size]="18" /><span class="grow">پشتیبان خودکار انجام نشد. برای بررسی بزن.</span>
        </a>
      }

      @if (missed().length) {
        <div class="card soft between small">
          <span>{{ fa(missed().length) }} کار عقب افتاده؛ اشکالی نداره!</span>
          <button class="btn btn-soft btn-sm" style="background: var(--surface-3)" type="button" (click)="moveMissed()">همه به فردا</button>
        </div>
      }

      <div class="between" style="margin-top: 4px">
        <h2 class="h2">برنامه امروز</h2>
        <span class="muted">بکش به چپ: فردا · به راست: انجام شد</span>
      </div>

      @if (!tasks().length) {
        <div class="card col center" style="align-items: center; padding: 22px">
          <tk-javaneh [stage]="stage().index" mood="encourage" [size]="96" />
          <div class="sub" style="line-height: 1.8">با دکمه‌ی + اولین کار امروزت رو اضافه کن.</div>
        </div>
      }

      <div class="col" style="gap: 9px">
        @for (item of timeline(); track item.key) {
          @if (item.now) {
            <div class="row" style="gap: 8px" aria-label="اکنون">
              <div style="width: 42px; font-size: 12px; color: var(--danger); font-weight: 800">{{ fa(item.label ?? "") }}</div>
              <div class="grow" style="height: 2px; background: var(--danger); border-radius: 2px; position: relative">
                <span style="position: absolute; right: -4px; top: -4px; width: 10px; height: 10px; border-radius: 50%; background: var(--danger)"></span>
              </div>
            </div>
          } @else {
            <div class="row" style="gap: 10px; align-items: stretch">
              <div style="width: 42px; font-size: 12px; padding-top: 13px" [style.color]="item.task!.done ? 'var(--muted)' : 'var(--sub)'">{{ fa(item.task!.time) }}</div>
              <div class="grow row" role="group" [attr.aria-label]="item.task!.title"
                   style="gap: 10px; padding: 10px 12px; border-radius: 14px; background: var(--surface); touch-action: pan-y; transition: transform .15s, opacity .2s"
                   [style.opacity]="item.task!.done ? .6 : 1"
                   [style.border-right]="item.task!.done ? '0' : '4px solid ' + color(item.task!)"
                   [style.transform]="dragId() === item.task!.id ? 'translateX(' + dragX() + 'px)' : null"
                   (pointerdown)="down($event, item.task!)" (pointermove)="move($event)" (pointerup)="up(item.task!)" (pointercancel)="cancel()">
                <button type="button" class="row" [attr.aria-label]="item.task!.done ? 'برگرداندن' : 'انجام شد'" (click)="toggle(item.task!)"
                        style="width: 26px; height: 26px; border-radius: 50%; justify-content: center; flex: none; padding: 0"
                        [style.background]="item.task!.done ? 'var(--accent)' : 'transparent'"
                        [style.border]="item.task!.done ? '0' : '2px solid ' + color(item.task!)">
                  @if (item.task!.done) { <tk-icon name="check" [size]="13" [stroke]="4" style="color: var(--accent-ink)" /> }
                </button>
                <button type="button" class="grow" style="background: none; border: 0; text-align: right; padding: 0" (click)="menu.set(item.task!)">
                  <div style="font-size: 14px; font-weight: 700" [style.text-decoration]="item.task!.done ? 'line-through' : null">{{ item.task!.title }}</div>
                  <div class="muted">{{ dur(item.task!.duration) }} · {{ catTitle(item.task!) }}{{ item.task!.seriesId ? ' · تکراری' : '' }}</div>
                </button>
                @if (!item.task!.done) {
                  @if (store.inCalendar(item.task!)) {
                    <button type="button" class="btn-icon bell-off" [attr.aria-label]="'در تقویم گوشی است: ' + item.task!.title" (click)="calendarAgain(item.task!)">
                      <tk-icon name="bell" [size]="17" /><span class="bell-tick" aria-hidden="true">✓</span>
                    </button>
                  } @else {
                    <button type="button" class="btn-icon" [style.color]="color(item.task!)" [attr.aria-label]="'افزودن به تقویم گوشی: ' + item.task!.title" (click)="toPhone(item.task!)">
                      <tk-icon name="bell" [size]="17" />
                    </button>
                  }
                }
                <button type="button" class="btn-icon" [attr.aria-label]="'گزینه‌های ' + item.task!.title" (click)="menu.set(item.task!)"><tk-icon name="more" [size]="20" [stroke]="3.2" /></button>
              </div>
            </div>
          }
        }
      </div>

      @if (quote(); as q) {
        <div class="card soft" style="margin-top: 6px">
          <div class="muted">جمله‌ی امروز</div>
          <div style="font-size: 14.5px; font-weight: 700; line-height: 1.9; margin-top: 2px">«{{ q.text }}»</div>
        </div>
      }

      <section class="card col" aria-labelledby="unscheduled-heading">
        <h2 class="h2" id="unscheduled-heading">کارهای بدون زمان‌بندی</h2>
        <form class="row" (submit)="$event.preventDefault(); addUnscheduled(title)">
          <input #title class="field grow" type="text" maxlength="80" required
                 aria-label="عنوان کار بدون زمان‌بندی" placeholder="چه کاری می‌خوای انجام بدی؟" />
          <button type="submit" class="btn btn-primary btn-sm">افزودن</button>
        </form>
        @for (t of store.unscheduledTasks(); track t.id) {
          <div class="row">
            <label class="row grow" style="min-height: 44px">
              <input #done type="checkbox" style="width: 20px; height: 20px; flex: none; accent-color: var(--accent)"
                     [checked]="t.done" (change)="store.setUnscheduledTaskDone(t.id, done.checked)" />
              <span style="overflow-wrap: anywhere" [class.sub]="t.done" [style.text-decoration]="t.done ? 'line-through' : null">{{ t.title }}</span>
            </label>
            <button type="button" class="btn-icon" [attr.aria-label]="'مشخص کردن زمان برای ' + t.title"
                    title="مشخص کردن زمان" (click)="ui.openSchedule(store.today(), t)">
              <tk-icon name="timer" [size]="18" />
            </button>
            <button type="button" class="btn-icon danger" [attr.aria-label]="'حذف ' + t.title" (click)="removeUnscheduled(t.id, t.title)">
              <tk-icon name="trash" [size]="18" />
            </button>
          </div>
        } @empty {
          <div class="sub small">هنوز کاری در این فهرست نداری.</div>
        }
      </section>
    </div>

    @if (menu(); as t) {
      <div class="backdrop" (click)="menu.set(null)"></div>
      <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="t.title">
        <span class="grab" aria-hidden="true"></span>
        <div>
          <div class="h2" style="font-size: 17px">{{ t.title }}</div>
          <div class="sub">{{ long(t.date) }} · ساعت {{ fa(t.time) }} · {{ dur(t.duration) }}</div>
        </div>
        <div class="list" style="background: var(--surface-2)">
          <button class="list-row" type="button" (click)="toggle(t); menu.set(null)"><tk-icon name="check" [size]="20" />{{ t.done ? 'برگرداندن به انجام‌نشده' : 'انجام شد' }}</button>
          <button class="list-row" type="button" (click)="edit(t)"><tk-icon name="edit" [size]="20" />ویرایش</button>
          <button class="list-row" type="button" (click)="tomorrow(t)"><tk-icon name="left" [size]="20" />انتقال به فردا</button>
          <button class="list-row" type="button" (click)="shareOne(t)"><tk-icon name="send" [size]="20" />فرستادن این کار برای کسی</button>
          @if (t.seriesId) {
            <button class="list-row" type="button" (click)="stopSeries(t)"><tk-icon name="repeat" [size]="20" />توقف تکرار این کار</button>
          }
          <button class="list-row" type="button" style="color: var(--danger)" (click)="remove(t)"><tk-icon name="trash" [size]="20" />حذف</button>
        </div>
        <div class="muted" style="line-height: 1.8">اگه این کار رو قبلاً به تقویم گوشی اضافه کردی، تغییر یا حذفش رو اونجا هم انجام بده.</div>
      </div>
    }
  `,
})
export class TodayComponent {
  readonly store = inject(Store);
  readonly occ = inject(OccasionsService);
  private quotes = inject(QuotesService);
  private cal = inject(CalendarExport);
  protected readonly ui = inject(Ui);
  private confirm = inject(Confirm);
  private backup = inject(BackupService);
  readonly backups = inject(AutoBackupService);
  readonly fa = fa;
  readonly dur = formatDuration;
  readonly short = formatShort;
  readonly long = (k: string) => formatLong(k, false);

  readonly menu = signal<Task | null>(null);
  private router = inject(Router);

  /** Bell (inactive = already in the calendar): offer to add it again, e.g. after deleting the event there. */
  async calendarAgain(t: Task): Promise<void> {
    const ok = await this.confirm.ask({ title: 'این کار در تقویم گوشی هست', body: 'اگه رویدادش رو از تقویم پاک کردی، می‌تونی دوباره اضافه‌اش کنی.', ok: 'دوباره اضافه کن', cancel: 'باشه' });
    if (ok) this.cal.open([this.cal.taskEvent(t)], 'tasky-' + t.title.slice(0, 20));
  }

  shareOne(t: Task): void {
    this.menu.set(null);
    this.router.navigate(['/share-tasks'], { queryParams: { id: t.id } });
  }
  readonly celebrate = signal(false);
  readonly quote = signal<Quote | null>(null);
  readonly dragId = signal<string | null>(null);
  readonly dragX = signal(0);
  private startX = 0;
  private startY = 0;

  readonly tasks = computed(() => this.store.tasksOn(this.store.today()));
  readonly doneCount = computed(() => this.tasks().filter((t) => t.done).length);
  readonly pct = computed(() => (this.tasks().length ? Math.round((this.doneCount() / this.tasks().length) * 100) : 0));
  readonly ring = computed(() => {
    const c = 2 * Math.PI * 28;
    return (c * this.pct()) / 100 + ' ' + c;
  });
  readonly stage = computed(() => stageOf(this.store.progress().totalDone));
  readonly streak = computed(() => liveStreak(this.store.progress(), this.store.today()));
  readonly mood = computed<JavanehMood>(() => (this.celebrate() ? 'celebrate' : this.pct() === 100 && this.tasks().length ? 'happy' : 'idle'));
  readonly dateLabel = computed(() => formatLong(this.store.today()));
  readonly todayOcc = computed(() => this.occ.on(this.store.today()).filter((o) => !o.personal).slice(0, 3));

  readonly greeting = computed(() => {
    const h = this.store.now().getHours();
    return h < 5 ? 'شب بخیر' : h < 12 ? 'صبح بخیر' : h < 17 ? 'سلام' : h < 21 ? 'عصر بخیر' : 'شب بخیر';
  });

  readonly heroLine = computed(() => {
    const s = this.streak();
    const st = this.stage();
    if (s >= 2) return fa(s) + ' روز پیاپی فعال بودی — ' + yourWord(st.title) + ' داره بزرگ می‌شه!';
    if (st.next !== null) return fa(st.next - this.store.progress().totalDone) + ' کار دیگه تا مرحله‌ی بعد جوانه';
    return 'جوانه‌ات یه درخت کامل شده!';
  });

  readonly missed = computed(() => {
    const now = this.store.now().getTime();
    return this.tasks().filter((t) => !t.done && dateAt(t.date, t.time).getTime() + t.duration * 60000 < now);
  });

  readonly timeline = computed(() => {
    const now = this.store.now();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const label = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const items: { key: string; now?: boolean; label?: string; task?: Task }[] = [];
    let placed = false;
    for (const t of this.tasks()) {
      if (!placed && minutesOf(t.time) > nowMin) {
        items.push({ key: 'now', now: true, label });
        placed = true;
      }
      items.push({ key: t.id, task: t });
    }
    if (!placed && this.tasks().length) items.push({ key: 'now', now: true, label });
    return items;
  });

  constructor() {
    effect(() => {
      if (!this.quotes.loaded()) return;
      this.store.today();
      untracked(() => this.quote.set(this.quotes.dailyFor('tasky', this.quotes.taskyCats())));
    });
  }

  addUnscheduled(input: HTMLInputElement): void {
    this.store.addUnscheduledTask(input.value);
    input.value = '';
  }

  async removeUnscheduled(id: string, title: string): Promise<void> {
    if (await this.confirm.ask({ title: 'حذف «' + title + '»؟', ok: 'حذف', danger: true })) {
      this.store.deleteUnscheduledTask(id);
    }
  }

  color(t: Task): string {
    return this.store.catOf(t.category).color;
  }

  catTitle(t: Task): string {
    return this.store.catOf(t.category).title;
  }

  toggle(t: Task): void {
    const done = this.store.toggleDone(t.id);
    if (done) {
      this.celebrate.set(true);
      setTimeout(() => this.celebrate.set(false), 2200);
      navigator.vibrate?.(30);
      const q = this.quotes.draw('task_done');
      this.ui.say(q?.text ?? 'آفرین!');
    }
  }

  tomorrow(t: Task): void {
    this.store.moveToTomorrow(t.id);
    this.menu.set(null);
    this.ui.say('به فردا منتقل شد.');
  }

  moveMissed(): void {
    for (const t of this.missed()) this.store.moveToTomorrow(t.id);
    const q = this.quotes.draw('replan');
    this.ui.say(q?.text ?? 'منتقل شد.');
  }

  edit(t: Task): void {
    this.menu.set(null);
    this.ui.openAdd(t.date, t);
  }

  /** Bell (active): send this task to the phone's calendar; the bell then turns inactive. */
  toPhone(t: Task): void {
    this.store.markInCalendar(t);
    this.cal.open([this.cal.taskEvent(t)], 'tasky-' + t.title.slice(0, 20));
    this.menu.set(null);
  }

  stopSeries(t: Task): void {
    if (t.seriesId) this.store.stopSeries(t.seriesId);
    this.menu.set(null);
    this.ui.say('تکرار متوقف شد.');
  }

  async remove(t: Task): Promise<void> {
    this.menu.set(null);
    const ok = await this.confirm.ask({
      title: 'حذف «' + t.title + '»؟',
      body: t.seriesId ? 'فقط همین مورد حذف می‌شه. برای توقف کامل تکرار، از منوی کار «توقف تکرار» رو بزن.' : undefined,
      ok: 'حذف',
      danger: true,
    });
    if (!ok) return;
    this.store.deleteTask(t.id);
    this.ui.say('حذف شد.');
  }

  async backupNow(): Promise<void> {
    if (await this.backup.download()) {
      await this.backups.run(true);
      this.ui.say('پشتیبان ذخیره شد.');
    }
  }

  // ---- swipe gestures ----
  down(e: PointerEvent, t: Task): void {
    if ((e.target as HTMLElement).closest('button') && e.pointerType === 'mouse') return;
    this.dragId.set(t.id);
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.dragX.set(0);
  }

  move(e: PointerEvent): void {
    if (!this.dragId()) return;
    const dx = e.clientX - this.startX;
    if (Math.abs(e.clientY - this.startY) > 30 && Math.abs(dx) < 20) return this.cancel();
    this.dragX.set(Math.max(-110, Math.min(110, dx)));
  }

  up(t: Task): void {
    const dx = this.dragX();
    this.cancel();
    if (dx <= -80) this.tomorrow(t);
    else if (dx >= 80 && !t.done) this.toggle(t);
  }

  cancel(): void {
    this.dragId.set(null);
    this.dragX.set(0);
  }

  protected readonly diffDays = diffDays;
}
