import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '../core/store.service';
import { BackupService, CalendarExport, LockService, Quote, QuotesService } from '../core/services';
import { AutoBackupService } from '../core/system';
import { MONTHS, fa, formatLong, formatShort, jalaliOfKey, todayKey, faDigits } from '../core/jalali';
import { OccasionKind, PHASE_INFO, PersonalOccasion, uid } from '../core/models';
import { STAGES, Snapshot, ageOf, nextOccurrence, stageOf } from '../core/logic';
import { cycleNow } from '../core/cycle';
import { APP_VERSION, buildLabel } from '../core/version';
import { IconComponent, ModeSwitchComponent, Ui } from '../shared/ui';
import { Confirm } from '../shared/confirm';
import { JavanehComponent } from '../avatars/javaneh.component';
import { MahgolComponent } from '../avatars/mahgol.component';
import { LockComponent } from './lock.component';
import { BirthComponent } from '../shared/birth.component';
import { FileSaver } from '../core/files';
import { PersonalLetter } from '../core/personal-letter';
import { JalaliDate } from '../core/models';

/** Profile: shared structure; Tasky-only and Period-only sections switch with the mode. */
@Component({
  selector: 'tk-profile',
  imports: [FormsModule, RouterLink, IconComponent, BirthComponent, ModeSwitchComponent, JavanehComponent, MahgolComponent, LockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (settingPin()) {
      <tk-lock mode="set" [cancellable]="true" (chosen)="pinChosen($event)" (cancelled)="settingPin.set(false)" />
    }
    <div class="screen">
      <header class="topbar">
        <div>
          <h1 class="h1">پروفایل</h1>
          <div class="muted">{{ store.profile()?.name }} · نسخه‌ی {{ faV(version) }}</div>
        </div>
        <tk-mode-switch />
      </header>

      @if (isPeriod()) {
        <!-- ===== Period Mode ===== -->
        <section class="card row" style="gap: 14px; background: var(--hero); color: #fff">
          <tk-mahgol [phase]="phase()" [size]="104" />
          <div class="grow">
            <div style="font-size: 12px; opacity: .85">ماه‌گلِ {{ store.profile()?.name }}</div>
            <div style="font-size: 19px; font-weight: 800">{{ phaseTitle() }}</div>
            <div style="font-size: 12px; opacity: .85; margin-top: 4px; line-height: 1.7">ماه‌گل با هر فاز چرخه‌ات حالش عوض می‌شه.</div>
          </div>
        </section>
      } @else {
        <!-- ===== Tasky Mode ===== -->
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
        </section>
      }

      @if (isPeriod()) {
        <section class="list">
          <div class="list-head">تنظیمات چرخه</div>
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
          <a class="list-row" routerLink="/period/report" style="text-decoration: none; color: inherit"><tk-icon name="report" [size]="20" /><span class="grow">گزارش برای پزشک (PDF)</span><tk-icon name="left" [size]="16" /></a>
        </section>
      } @else {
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

        <section class="list">
          <div class="list-head">هشدار کارها</div>
          <div class="list-row">
            <label class="grow" for="dal">هشدار پیش‌فرض</label>
            <select id="dal" class="field" style="width: auto; height: 40px" [ngModel]="store.settings().defaultAlarmLead" (ngModelChange)="store.patchSettings({ defaultAlarmLead: +$event })">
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
      }

      <!-- ===== Shared ===== -->
      <a routerLink="/help" class="card row" style="text-decoration: none; color: inherit; gap: 12px">
        <tk-icon name="help" [size]="22" style="color: var(--accent)" />
        <span class="grow"><b>راهنما و درباره‌ی تسکی</b><div class="muted">پشتیبان، رشد جوانه، نکته‌ها، حریم خصوصی</div></span>
        <tk-icon name="left" [size]="16" />
      </a>
      <section class="list">
        <div class="list-head">اطلاعات من</div>
        <button type="button" class="list-row" (click)="editMe()">
          <tk-icon name="user" [size]="20" />
          <span class="grow">{{ store.profile()?.name }}
            <div class="muted">{{ meLine() }}</div>
          </span>
          <tk-icon name="left" [size]="16" />
        </button>
        @if (letter.content(); as l) {
          <button type="button" class="list-row" (click)="letter.reread()">
            <tk-icon name="heart" [size]="20" style="color: #b23a55" />
            <span class="grow">{{ l.label }}</span>
            <tk-icon name="left" [size]="16" />
          </button>
        }
      </section>

      <section class="list">
        <div class="list-head">امنیت</div>
        <button type="button" class="list-row" (click)="settingPin.set(true)"><tk-icon name="lock" [size]="20" /><span class="grow">{{ store.settings().pin ? 'تغییر رمز' : 'تنظیم رمز ۴ رقمی' }}</span></button>
        @if (store.settings().pin) {
          <div class="list-row">
            <label class="grow" for="la">قفل بعد از خروج</label>
            <select id="la" class="field" style="width: auto; height: 40px" [ngModel]="store.settings().lockAfterSec" (ngModelChange)="store.patchSettings({ lockAfterSec: +$event })">
              <option [value]="0">فوراً</option><option [value]="60">۱ دقیقه</option><option [value]="300">۵ دقیقه</option>
            </select>
          </div>
          <button type="button" class="list-row" style="color: var(--danger)" (click)="removePin()"><tk-icon name="trash" [size]="20" />حذف رمز</button>
        }
      </section>

      <section class="list">
        <div class="list-head between">پشتیبان‌گیری
          <span class="muted" [style.color]="store.persisted() ? '#65A30D' : null">{{ store.persisted() ? 'ذخیره‌سازی دائمی فعال' : 'ذخیره‌سازی عادی' }}</span>
        </div>
        @if (backups.failed()) {
          <div class="list-row" style="color: var(--danger)"><tk-icon name="info" [size]="18" />آخرین پشتیبان خودکار انجام نشد. یه پشتیبان دستی بگیر.</div>
        }
        <div class="list-row">
          <label class="grow" for="ab">پشتیبان خودکار</label>
          <select id="ab" class="field" style="width: auto; height: 40px" [ngModel]="store.settings().autoBackupDays" (ngModelChange)="setAuto(+$event)">
            <option [value]="0">خاموش</option><option [value]="1">هر روز</option><option [value]="3">هر ۳ روز</option><option [value]="7">هر ۷ روز</option>
          </select>
        </div>
        <div class="list-row muted" style="line-height: 1.8; display: block">{{ lastBackup() }}</div>
        @if (files.canPickFolder) {
          <div class="list-row">
            <tk-icon name="folder" [size]="18" />
            <span class="grow small">{{ folderLabel() }}</span>
            @if (folderLabel() !== noFolder) {
              <button type="button" class="btn btn-soft btn-sm" style="height: 34px" (click)="changeFolder()">تغییر پوشه</button>
            }
          </div>
        } @else if (store.settings().folderGuideDismissed) {
          <button type="button" class="list-row small" (click)="store.patchSettings({ folderGuideDismissed: false })"><tk-icon name="folder" [size]="18" />نمایش دوباره‌ی راهنمای پوشه‌ی Tasky</button>
        }
        <div class="grid-2" style="padding: 4px 14px 12px">
          <button type="button" class="btn btn-primary btn-sm" (click)="backupNow()"><tk-icon name="download" [size]="17" />ذخیره در پوشه‌ی Tasky</button>
          <button type="button" class="btn btn-ghost btn-sm" (click)="file.click()"><tk-icon name="upload" [size]="17" />بازیابی از فایل</button>
          <input #file type="file" accept="application/json,.json" class="sr-only" (change)="restore($event)" />
        </div>
        <details class="list-row" style="display: block">
          <summary class="small" style="cursor: pointer">پشتیبان‌گیری در آیفون چطور کار می‌کنه؟</summary>
          <div class="muted" style="line-height: 1.9; margin-top: 6px">
            برنامه‌های وب در آیفون اجازه ندارن بدون لمس تو فایلی روی گوشی بسازن. برای همین تسکی دو کار می‌کنه:
            ۱) طبق زمان‌بندی، یه نسخه‌ی پشتیبان داخلی می‌سازه (۵ نسخه‌ی آخر، فقط وقتی اطلاعات تغییر کرده باشه)؛
            ۲) وقتش که برسه یادآوری می‌کنه تا با یه لمس فایل رو ذخیره کنی. در صفحه‌ی اشتراک‌گذاری «Save to Files» رو بزن و پوشه‌ی <b>Tasky</b> رو انتخاب کن (یه بار بسازیش، آیفون یادش می‌مونه).
            نسخه‌های داخلی با پاک شدن برنامه از بین می‌رن؛ فایل ذخیره‌شده در Files می‌مونه.
          </div>
        </details>
        @if (backups.list().length) {
          <div class="list-head small" style="padding-top: 4px">نسخه‌های داخلی</div>
          @for (s of backups.list(); track s.at) {
            <div class="list-row">
              <tk-icon name="download" [size]="18" />
              <span class="grow small">{{ snapLabel(s) }}</span>
              <button type="button" class="btn btn-soft btn-sm" style="height: 34px" (click)="restoreSnapshot(s)">بازیابی</button>
            </div>
          }
        }
        <button type="button" class="list-row" style="color: var(--danger)" (click)="wipe()"><tk-icon name="trash" [size]="20" />پاک کردن همه‌ی اطلاعات</button>
      </section>

      <div class="muted center" style="line-height: 1.9; padding: 4px 10px">
        تسکی · نسخه‌ی {{ faV(version) }} ({{ build }})<br />
        همه‌ی اطلاعات فقط روی همین گوشی ذخیره می‌شه.<br />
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
    @if (me(); as m) {
      <div class="backdrop" (click)="me.set(null)"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="اطلاعات من">
        <span class="grab" aria-hidden="true"></span>
        <h2 class="h1" style="font-size: 18px">اطلاعات من</h2>
        <div>
          <label class="label" for="me-n">نام</label>
          <input id="me-n" class="field" [(ngModel)]="m.name" maxlength="30" />
        </div>
        <div>
          <span class="label">تاریخ تولد</span>
          <tk-birth [(value)]="meBirth" id="me-birth" />
        </div>
        <div>
          <label class="label" for="me-p">نام همسر یا عزیزت (اختیاری)</label>
          <input id="me-p" class="field" [(ngModel)]="m.partner" maxlength="30" placeholder="مثلاً: احمد" />
          <div class="muted" style="margin-top: 6px; line-height: 1.8">بعضی پیام‌های دلگرمی حالت پریود با این نام شخصی می‌شود. خالی بگذاری، پیام‌های عمومی را می‌بینی.</div>
        </div>
        <button type="button" class="btn btn-primary btn-block" [disabled]="!m.name.trim() || savingMe()" (click)="saveMe(m)">ذخیره</button>
      </div>
    }
  `,
})
export class ProfileComponent {
  readonly store = inject(Store);
  readonly backup = inject(BackupService);
  readonly backups = inject(AutoBackupService);
  private lock = inject(LockService);
  private quotes = inject(QuotesService);
  private cal = inject(CalendarExport);
  private ui = inject(Ui);
  private confirm = inject(Confirm);
  readonly fa = fa;
  readonly faV = faDigits;
  readonly months = MONTHS;
  readonly stages = STAGES;
  readonly version = APP_VERSION;
  readonly build = buildLabel();
  readonly days31 = Array.from({ length: 31 }, (_, i) => i + 1);
  readonly kinds: { v: OccasionKind; t: string }[] = [
    { v: 'birthday', t: 'تولد' },
    { v: 'anniversary', t: 'سالگرد' },
    { v: 'other', t: 'سایر' },
  ];

  readonly settingPin = signal(false);
  readonly letter = inject(PersonalLetter);
  readonly files = inject(FileSaver);
  readonly noFolder = 'پوشه‌ی ذخیره هنوز انتخاب نشده؛ با اولین پشتیبان انتخابش می‌کنی.';
  readonly folderLabel = signal(this.noFolder);
  readonly me = signal<{ name: string; partner: string } | null>(null);
  readonly meBirth = signal<JalaliDate | undefined>(undefined);
  readonly savingMe = signal(false);
  readonly meLine = computed(() => {
    const p = this.store.profile();
    if (!p) return '';
    const parts: string[] = [];
    if (p.birth) parts.push('متولد ' + fa(p.birth.jd) + ' ' + MONTHS[p.birth.jm - 1] + ' ' + fa(p.birth.jy));
    else parts.push('تاریخ تولد را وارد کن');
    const a = ageOf(p, jalaliOfKey(this.store.today()));
    if (a !== null) parts.push(fa(a) + ' سال');
    if (p.partner) parts.push('عزیزت: ' + p.partner);
    return parts.join(' · ');
  });
  readonly occ = signal<PersonalOccasion | null>(null);
  readonly isNewOcc = signal(false);
  readonly quote = signal<Quote | null>(null);

  readonly isPeriod = computed(() => this.store.mode() === 'period');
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
    const s = this.store.settings();
    const parts: string[] = [];
    parts.push(s.lastBackupAt ? 'آخرین فایل پشتیبان: ' + this.dateOf(s.lastBackupAt) : 'هنوز فایل پشتیبانی ذخیره نکردی.');
    if (s.lastSnapshotAt) parts.push('آخرین پشتیبان داخلی: ' + this.dateOf(s.lastSnapshotAt));
    return parts.join(' · ');
  });

  constructor() {
    if (this.files.canPickFolder) this.loadFolder();
    effect(() => {
      if (!this.quotes.loaded()) return;
      this.store.today();
      const period = this.isPeriod();
      const ph = this.phase();
      untracked(() =>
        this.quote.set(this.quotes.dailyFor(period ? 'period-' + ph : 'tasky', period ? this.quotes.phaseCats(ph) : this.quotes.taskyCats())),
      );
    });
  }

  private dateOf(iso: string): string {
    const d = new Date(iso);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return formatLong(key, false) + '، ساعت ' + fa(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
  }

  snapLabel(s: Snapshot): string {
    return this.dateOf(s.at) + ' · نسخه‌ی ' + faDigits(s.version);
  }

  private async loadFolder(): Promise<void> {
    const n = await this.files.folderName('backup');
    this.folderLabel.set(n ? 'پشتیبان‌ها مستقیم در پوشه‌ی «\u2068' + n + '\u2069» ذخیره می‌شوند.' : this.noFolder);
  }

  async changeFolder(): Promise<void> {
    await this.files.forgetFolder('backup');
    await this.loadFolder();
    this.ui.say('دفعه‌ی بعد که پشتیبان بگیری، پوشه را دوباره انتخاب می‌کنی.');
  }

  editMe(): void {
    const p = this.store.profile();
    if (!p) return;
    this.meBirth.set(p.birth);
    this.me.set({ name: p.name, partner: p.partner ?? '' });
  }

  async saveMe(m: { name: string; partner: string }): Promise<void> {
    const p = this.store.profile();
    if (!p) return;
    const partner = m.partner.trim();
    const next = { ...p, name: m.name.trim(), birth: this.meBirth() ?? p.birth };
    if (partner) next.partner = partner;
    else delete next.partner;
    if (next.birth) delete next.age;
    this.store.setProfile(next);
    if ((p.partner ?? '') !== partner || p.name !== next.name) this.quotes.resetPeriodQuotes();
    this.savingMe.set(true);
    try {
      this.me.set(null);
      if (!(await this.letter.maybeShow())) this.ui.say('ذخیره شد.');
    } finally {
      this.savingMe.set(false);
    }
  }

  adjust(k: 'cycleLength' | 'periodLength', d: number): void {
    const p = { ...this.store.periodSettings() };
    p[k] = k === 'cycleLength' ? Math.max(18, Math.min(45, p[k] + d)) : Math.max(2, Math.min(10, p[k] + d));
    this.store.setPeriodSettings(p);
  }

  setAuto(days: number): void {
    this.store.patchSettings({ autoBackupDays: days });
    if (days > 0) this.backups.run(true);
  }

  async backupNow(): Promise<void> {
    const ok = await this.backup.download();
    if (ok) {
      if (this.files.canPickFolder) this.loadFolder();
      await this.backups.run(true);
      this.ui.say(this.backup.lastResult() === 'folder' ? 'پشتیبان در پوشه‌ی Tasky ذخیره شد.' : 'پشتیبان ذخیره شد.');
    }
  }

  async pinChosen(pin: string): Promise<void> {
    await this.lock.setPin(pin);
    this.settingPin.set(false);
    this.ui.say('رمز تنظیم شد.');
  }

  async removePin(): Promise<void> {
    if (await this.confirm.ask({ title: 'رمز حذف بشه؟', body: 'بعد از حذف، تسکی بدون رمز باز می‌شه.', ok: 'حذف رمز', danger: true })) {
      this.lock.clearPin();
      this.ui.say('رمز حذف شد.');
    }
  }

  async restore(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (!(await this.confirm.ask({ title: 'بازیابی پشتیبان', body: 'اطلاعات فعلی با محتوای فایل پشتیبان جایگزین می‌شه.', ok: 'بازیابی' }))) return;
    try {
      await this.backup.restore(f);
    } catch (err) {
      this.ui.say((err as Error).message || 'بازیابی انجام نشد.');
    }
  }

  async restoreSnapshot(s: Snapshot): Promise<void> {
    if (!(await this.confirm.ask({ title: 'بازیابی نسخه‌ی داخلی', body: 'اطلاعات فعلی با نسخه‌ی ' + this.dateOf(s.at) + ' جایگزین می‌شه.', ok: 'بازیابی' }))) return;
    await this.backups.restore(s);
  }

  async wipe(): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'پاک کردن همه‌ی اطلاعات',
      body: 'همه‌ی کارها، مناسبت‌ها و اطلاعات چرخه برای همیشه پاک می‌شه و قابل برگشت نیست. اگه پشتیبان نداری، اول پشتیبان بگیر.',
      ok: 'پاک کردن',
      danger: true,
    });
    if (!ok) return;
    await this.store.wipe();
    location.hash = '#/welcome';
    location.reload();
  }

  // ---- personal occasions ----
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
    this.ui.say(clean.title + ' · ' + formatShort(nextOccurrence(clean, todayKey()).date) + ' ذخیره شد.');
  }

  async deleteOccasion(o: PersonalOccasion): Promise<void> {
    if (!(await this.confirm.ask({ title: 'حذف «' + o.title + '»؟', ok: 'حذف', danger: true }))) return;
    this.store.deleteOccasion(o.id);
    this.occ.set(null);
    this.ui.say('حذف شد.');
  }
}
