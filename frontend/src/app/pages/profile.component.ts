import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/store.service';
import { BackupService, CalendarExport, LockService, OccasionsService, Quote, QuotesService } from '../core/services';
import { MONTHS, fa, formatLong, formatShort, jalaliOfKey, todayKey } from '../core/jalali';
import { OccasionKind, PersonalOccasion, uid } from '../core/models';
import { STAGES, nextOccurrence, stageOf } from '../core/logic';
import { cycleNow } from '../core/cycle';
import { IconComponent, ModeSwitchComponent, Ui } from '../shared/ui';
import { JavanehComponent } from '../avatars/javaneh.component';
import { MahgolComponent } from '../avatars/mahgol.component';
import { LockComponent } from './lock.component';
import { PHASE_INFO } from '../core/models';

@Component({
  selector: 'tk-profile',
  imports: [FormsModule, IconComponent, ModeSwitchComponent, JavanehComponent, MahgolComponent, LockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (settingPin()) {
      <tk-lock mode="set" [cancellable]="true" (chosen)="pinChosen($event)" (cancelled)="settingPin.set(false)" />
    }
    <div class="screen">
      <header class="topbar">
        <h1 class="h1">پروفایل</h1>
        <tk-mode-switch />
      </header>

      @if (store.mode() === 'period') {
        <section class="card row" style="gap: 14px; background: var(--hero); color: #fff">
          <tk-mahgol [phase]="phase()" [size]="104" />
          <div class="grow">
            <div style="font-size: 12px; opacity: .85">ماه‌گلِ {{ store.profile()?.name }}</div>
            <div style="font-size: 19px; font-weight: 800">{{ phaseTitle() }}</div>
            <div style="font-size: 12px; opacity: .85; margin-top: 4px; line-height: 1.7">ماه‌گل با هر فاز چرخه‌ات حالش عوض می‌شه.</div>
          </div>
        </section>
      } @else {
        <section class="card row" style="gap: 14px; background: linear-gradient(160deg, var(--accent-soft), var(--surface) 75%)">
          <tk-javaneh [stage]="stage().index" [mood]="stage().index >= 2 ? 'happy' : 'idle'" [size]="108" />
          <div class="grow">
            <div class="small accent">مرحله {{ fa(stage().index + 1) }} از ۵</div>
            <div style="font-size: 19px; font-weight: 800">{{ stage().title }}</div>
            <div class="muted" style="margin: 4px 0 8px">
              @if (stage().next !== null) { {{ fa(stage().next! - store.progress().totalDone) }} کار دیگه تا «{{ nextTitle() }}» } @else { به بالاترین مرحله رسیدی! }
            </div>
            <div class="progress"><span [style.width.%]="stage().progress * 100" style="background: #A3E635"></span></div>
          </div>
        </section>
        <div class="between" style="padding: 0 4px" aria-label="مراحل رشد جوانه">
          @for (s of stages; track s.title; let i = $index) {
            <div class="col" style="align-items: center; gap: 4px; font-size: 10.5px"
                 [style.color]="i === stage().index ? 'var(--accent-text)' : i < stage().index ? 'var(--sub)' : 'var(--muted)'">
              <span style="width: 42px; height: 42px; border-radius: 50%; display: flex; align-items: center; justify-content: center; overflow: hidden"
                    [style.background]="i === stage().index ? 'var(--accent-soft)' : 'var(--surface)'"
                    [style.border]="i > stage().index ? '1.5px dashed var(--line)' : '0'">
                @if (i <= stage().index) { <tk-javaneh [stage]="i" [size]="40" [autoTime]="false" /> }
              </span>
              {{ s.title }}
            </div>
          }
        </div>
      }

      @if (quote(); as q) {
        <section class="card">
          <div class="muted">جمله‌ی امروز</div>
          <div style="font-size: 15px; font-weight: 700; line-height: 1.9; margin-top: 2px">«{{ q.text }}»</div>
          <button type="button" class="btn btn-soft btn-sm" style="margin-top: 8px" (click)="nextQuote()">یه جمله‌ی دیگه</button>
        </section>
      }

      <section class="list">
        <div class="list-head between">مناسبت‌های شخصی <button type="button" class="btn btn-sm" style="color: var(--accent); background: none; padding: 0 4px" (click)="newOccasion()">+ افزودن</button></div>
        @for (o of occasionList(); track o.o.id) {
          <button type="button" class="list-row" (click)="editOccasion(o.o)">
            <span class="dot" [style.background]="o.o.kind === 'birthday' ? '#FBBF24' : o.o.kind === 'anniversary' ? '#FB7185' : '#60A5FA'"></span>
            <span class="grow">{{ o.o.title }}</span>
            <span class="muted">{{ fa(o.o.jd) }} {{ months[o.o.jm - 1] }} · {{ o.days === 0 ? 'امروز' : fa(o.days) + ' روز دیگه' }}</span>
          </button>
        } @empty {
          <div class="list-row muted">تولد، سالگرد یا هر روز مهمی رو اضافه کن تا چند روز قبل یادت بندازم.</div>
        }
      </section>

      @if (store.isFemale()) {
        <section class="list">
          <div class="list-head">چرخه</div>
          <div class="list-row">
            <span class="grow">طول معمول چرخه</span>
            <button class="icon-btn" style="width: 34px; height: 34px" type="button" aria-label="کمتر" (click)="adjust('cycleLength', -1)">−</button>
            <b style="min-width: 48px; text-align: center">{{ fa(store.periodSettings().cycleLength) }} روز</b>
            <button class="icon-btn" style="width: 34px; height: 34px" type="button" aria-label="بیشتر" (click)="adjust('cycleLength', 1)">+</button>
          </div>
          <div class="list-row">
            <span class="grow">طول معمول پریود</span>
            <button class="icon-btn" style="width: 34px; height: 34px" type="button" aria-label="کمتر" (click)="adjust('periodLength', -1)">−</button>
            <b style="min-width: 48px; text-align: center">{{ fa(store.periodSettings().periodLength) }} روز</b>
            <button class="icon-btn" style="width: 34px; height: 34px" type="button" aria-label="بیشتر" (click)="adjust('periodLength', 1)">+</button>
          </div>
          <div class="list-row muted">میانگین واقعی از ۶ چرخه‌ی اخیر حساب می‌شه؛ این اعداد فقط برای شروع هستن.</div>
        </section>
      }

      <section class="list">
        <div class="list-head">هشدارها</div>
        <div class="list-row">
          <label class="grow" for="dal">هشدار پیش‌فرض</label>
          <select id="dal" class="field" style="width: auto; height: 38px" [ngModel]="store.settings().defaultAlarmLead" (ngModelChange)="store.patchSettings({ defaultAlarmLead: +$event })">
            <option [value]="-1">بدون هشدار</option><option [value]="0">سر وقت</option><option [value]="5">۵ دقیقه قبل</option>
            <option [value]="10">۱۰ دقیقه قبل</option><option [value]="15">۱۵ دقیقه قبل</option><option [value]="30">۳۰ دقیقه قبل</option>
          </select>
        </div>
        <div class="list-row">
          <div class="grow">افزودن خودکار به تقویم گوشی<div class="muted">هنگام ذخیره‌ی هر کار</div></div>
          <button type="button" class="switch" role="switch" aria-label="افزودن خودکار به تقویم گوشی" [class.on]="store.settings().addToCalendarDefault"
                  [attr.aria-checked]="store.settings().addToCalendarDefault" (click)="store.patchSettings({ addToCalendarDefault: !store.settings().addToCalendarDefault })"></button>
        </div>
        <div class="list-row">
          <div class="grow">زنگ داخل برنامه<div class="muted">وقتی تسکی بازه</div></div>
          <button type="button" class="switch" role="switch" aria-label="زنگ داخل برنامه" [class.on]="store.settings().notifyInApp"
                  [attr.aria-checked]="store.settings().notifyInApp" (click)="store.patchSettings({ notifyInApp: !store.settings().notifyInApp })"></button>
        </div>
      </section>

      <section class="list">
        <div class="list-head">امنیت</div>
        <button type="button" class="list-row" (click)="settingPin.set(true)"><tk-icon name="lock" [size]="20" /><span class="grow">{{ store.settings().pin ? 'تغییر رمز' : 'تنظیم رمز ۴ رقمی' }}</span></button>
        @if (store.settings().pin) {
          <div class="list-row">
            <label class="grow" for="la">قفل بعد از خروج</label>
            <select id="la" class="field" style="width: auto; height: 38px" [ngModel]="store.settings().lockAfterSec" (ngModelChange)="store.patchSettings({ lockAfterSec: +$event })">
              <option [value]="0">فوراً</option><option [value]="60">۱ دقیقه</option><option [value]="300">۵ دقیقه</option>
            </select>
          </div>
          <button type="button" class="list-row" style="color: var(--danger)" (click)="removePin()"><tk-icon name="trash" [size]="20" />حذف رمز</button>
        }
      </section>

      <section class="list">
        <div class="list-head between">داده‌ها و پشتیبان
          <span class="muted" [style.color]="store.persisted() ? '#65A30D' : null">{{ store.persisted() ? 'ذخیره‌سازی دائمی فعال' : 'ذخیره‌سازی عادی' }}</span>
        </div>
        <div class="grid-2" style="padding: 4px 14px 12px">
          <button type="button" class="btn btn-primary btn-sm" (click)="backup.download()"><tk-icon name="download" [size]="17" />پشتیبان‌گیری</button>
          <button type="button" class="btn btn-ghost btn-sm" (click)="file.click()"><tk-icon name="upload" [size]="17" />بازیابی JSON</button>
          <input #file type="file" accept="application/json,.json" class="sr-only" (change)="restore($event)" />
        </div>
        <div class="list-row muted">{{ lastBackup() }}</div>
        <button type="button" class="list-row" style="color: var(--danger)" (click)="wipe()"><tk-icon name="trash" [size]="20" />پاک کردن همه‌ی اطلاعات</button>
      </section>

      <div class="muted center" style="line-height: 1.9; padding: 4px 10px">
        تسکی · همه‌ی اطلاعات فقط روی همین گوشی ذخیره می‌شه.<br />
        مناسبت‌های رسمی: time.ir · فونت: وزیرمتن
      </div>
    </div>

    @if (occ(); as o) {
      <div class="backdrop" (click)="occ.set(null)"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="مناسبت شخصی">
        <span class="grab" aria-hidden="true"></span>
        <h2 class="h1" style="font-size: 18px">{{ isNewOcc() ? 'مناسبت جدید' : 'ویرایش مناسبت' }}</h2>
        <div>
          <label class="label" for="ot">عنوان</label>
          <input id="ot" class="field" [(ngModel)]="o.title" placeholder="مثلاً تولد مامان" maxlength="50" />
        </div>
        <div class="chips">
          @for (k of kinds; track k.v) {
            <button type="button" class="chip" [class.on]="o.kind === k.v" (click)="o.kind = k.v; touch()">{{ k.t }}</button>
          }
        </div>
        <div class="grid-2">
          <div>
            <label class="label" for="od">روز</label>
            <select id="od" class="field" [(ngModel)]="o.jd">
              @for (d of days31; track d) { <option [ngValue]="d">{{ fa(d) }}</option> }
            </select>
          </div>
          <div>
            <label class="label" for="om">ماه</label>
            <select id="om" class="field" [(ngModel)]="o.jm">
              @for (m of months; track $index) { <option [ngValue]="$index + 1">{{ m }}</option> }
            </select>
          </div>
        </div>
        <div>
          <label class="label" for="oy">سال (اختیاری، برای نمایش سن یا چندمین سالگرد)</label>
          <input id="oy" class="field" inputmode="numeric" [(ngModel)]="o.year" placeholder="مثلاً ۱۳۴۵" />
        </div>
        <div>
          <p class="label">یادآوری قبل از روز</p>
          <div class="chips">
            @for (d of [14, 7, 3, 1]; track d) {
              <button type="button" class="chip" [class.on]="o.remindDays.includes(d)" (click)="toggleRemind(o, d)">{{ fa(d) }} روز قبل</button>
            }
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-block" [disabled]="!o.title.trim()" (click)="saveOccasion(o, false)">ذخیره</button>
        <button type="button" class="btn btn-ghost btn-block" [disabled]="!o.title.trim()" (click)="saveOccasion(o, true)">
          <tk-icon name="calendar" [size]="18" /> ذخیره و افزودن به تقویم گوشی
        </button>
        @if (!isNewOcc()) {
          <button type="button" class="btn btn-danger btn-block" (click)="deleteOccasion(o)">حذف</button>
        }
      </div>
    }
  `,
})
export class ProfileComponent {
  readonly store = inject(Store);
  readonly backup = inject(BackupService);
  private lock = inject(LockService);
  private quotes = inject(QuotesService);
  private occs = inject(OccasionsService);
  private cal = inject(CalendarExport);
  private ui = inject(Ui);
  readonly fa = fa;
  readonly months = MONTHS;
  readonly stages = STAGES;
  readonly days31 = Array.from({ length: 31 }, (_, i) => i + 1);
  readonly kinds: { v: OccasionKind; t: string }[] = [
    { v: 'birthday', t: 'تولد' },
    { v: 'anniversary', t: 'سالگرد' },
    { v: 'other', t: 'سایر' },
  ];

  readonly settingPin = signal(false);
  readonly occ = signal<PersonalOccasion | null>(null);
  readonly isNewOcc = signal(false);
  readonly quote = signal<Quote | null>(null);
  private tick = signal(0);

  readonly stage = computed(() => stageOf(this.store.progress().totalDone));
  readonly nextTitle = computed(() => STAGES[this.stage().index + 1]?.title ?? '');
  readonly phase = computed(() => cycleNow(this.store.cycles(), this.store.periodSettings(), this.store.today()).phase);
  readonly phaseTitle = computed(() => PHASE_INFO[this.phase()].title);

  readonly occasionList = computed(() => {
    const today = this.store.today();
    return this.store
      .occasions()
      .map((o) => ({ o, days: nextOccurrence(o, today).days }))
      .sort((a, b) => a.days - b.days);
  });

  readonly lastBackup = computed(() => {
    const at = this.store.settings().lastBackupAt;
    if (!at) return 'هنوز پشتیبانی نگرفتی. قبل از به‌روزرسانی یا تعویض گوشی حتماً پشتیبان بگیر.';
    const d = new Date(at);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return 'آخرین پشتیبان: ' + formatLong(key);
  });

  constructor() {
    effect(() => {
      if (!this.quotes.loaded()) return;
      const mode = this.store.mode();
      untracked(() =>
        this.quote.set(this.quotes.dailyFor('profile-' + mode, mode === 'period' ? this.quotes.phaseCats(this.phase()) : this.quotes.taskyCats())),
      );
    });
  }

  nextQuote(): void {
    const cats = this.store.mode() === 'period' ? this.quotes.phaseCats(this.phase()) : this.quotes.taskyCats();
    this.quote.set(this.quotes.draw(cats[Math.floor(Math.random() * cats.length)]));
  }

  adjust(k: 'cycleLength' | 'periodLength', d: number): void {
    const p = { ...this.store.periodSettings() };
    p[k] = k === 'cycleLength' ? Math.max(18, Math.min(45, p[k] + d)) : Math.max(2, Math.min(10, p[k] + d));
    this.store.setPeriodSettings(p);
  }

  async pinChosen(pin: string): Promise<void> {
    await this.lock.setPin(pin);
    this.settingPin.set(false);
    this.ui.say('رمز تنظیم شد.');
  }

  removePin(): void {
    if (confirm('رمز حذف بشه؟')) {
      this.lock.clearPin();
      this.ui.say('رمز حذف شد.');
    }
  }

  async restore(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (!confirm('اطلاعات فعلی با محتوای فایل پشتیبان جایگزین می‌شه. ادامه می‌دی؟')) return;
    try {
      await this.backup.restore(f);
    } catch (err) {
      this.ui.say((err as Error).message || 'بازیابی انجام نشد.');
    }
  }

  async wipe(): Promise<void> {
    if (!confirm('همه‌ی کارها، مناسبت‌ها و اطلاعات چرخه برای همیشه پاک می‌شه و قابل برگشت نیست. مطمئنی؟')) return;
    await this.store.wipe();
    location.hash = '#/welcome';
    location.reload();
  }

  // ---- occasions ----
  newOccasion(): void {
    const j = jalaliOfKey(todayKey());
    this.isNewOcc.set(true);
    this.occ.set({ id: uid(), title: '', kind: 'birthday', jm: j.jm, jd: j.jd, remindDays: [7, 1] });
  }

  editOccasion(o: PersonalOccasion): void {
    this.isNewOcc.set(false);
    this.occ.set({ ...o, remindDays: [...o.remindDays] });
  }

  touch(): void {
    this.tick.update((x) => x + 1);
    this.occ.update((o) => (o ? { ...o } : o));
  }

  toggleRemind(o: PersonalOccasion, d: number): void {
    o.remindDays = o.remindDays.includes(d) ? o.remindDays.filter((x) => x !== d) : [...o.remindDays, d].sort((a, b) => b - a);
    this.touch();
  }

  saveOccasion(o: PersonalOccasion, toPhone: boolean): void {
    const yearNum = o.year ? +String(o.year).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0)) : undefined;
    const clean: PersonalOccasion = { ...o, title: o.title.trim(), jm: +o.jm, jd: +o.jd, year: yearNum && yearNum > 1200 ? yearNum : undefined };
    this.store.saveOccasion(clean);
    if (toPhone) this.cal.open(this.cal.occasionEvents(clean, todayKey()), 'tasky-' + clean.title.slice(0, 20));
    this.occ.set(null);
    const next = nextOccurrence(clean, todayKey());
    this.ui.say(clean.title + ' · ' + formatShort(next.date) + ' ذخیره شد.');
    void this.occs;
  }

  deleteOccasion(o: PersonalOccasion): void {
    this.store.deleteOccasion(o.id);
    this.occ.set(null);
    this.ui.say('حذف شد.');
  }
}
