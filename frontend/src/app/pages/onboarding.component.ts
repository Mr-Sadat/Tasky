import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/store.service';
import { LockService } from '../core/services';
import { AutoBackupService } from '../core/system';
import { Gender, JalaliDate } from '../core/models';
import { BirthComponent } from '../shared/birth.component';
import { PersonalLetter } from '../core/personal-letter';
import { LetterMusic } from '../core/letter-music';
import { addDays, fa, todayKey, faDigits } from '../core/jalali';
import { IconComponent, Ui } from '../shared/ui';
import { JDateComponent } from '../shared/jdate.component';
import { JavanehComponent } from '../avatars/javaneh.component';
import { MahgolComponent } from '../avatars/mahgol.component';
import { LockComponent } from './lock.component';
import { APP_VERSION } from '../core/version';

@Component({
  selector: 'tk-onboarding',
  imports: [FormsModule, IconComponent, BirthComponent, JDateComponent, JavanehComponent, MahgolComponent, LockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (settingPin()) {
      <tk-lock mode="set" [cancellable]="true" (chosen)="pinChosen($event)" (cancelled)="settingPin.set(false)" />
    }
    <div class="screen no-nav" style="min-height: 100dvh; box-sizing: border-box">
      @if (step() > 0) {
        <div class="between">
          <button class="icon-btn" type="button" aria-label="مرحله قبل" (click)="prev()"><tk-icon name="right" /></button>
          <span class="sub">مرحله {{ fa(step()) }} از {{ fa(totalSteps()) }}</span>
          <div class="row" style="gap: 5px" aria-hidden="true">
            @for (i of dots(); track i) {
              <span style="width: 18px; height: 6px; border-radius: 3px" [style.background]="i <= step() ? 'var(--accent)' : 'var(--surface-3)'"></span>
            }
          </div>
        </div>
      }

      @switch (stepName()) {
        @case ('welcome') {
          <div class="col center" style="align-items: center; margin-top: 3vh; gap: 12px">
            <tk-javaneh [stage]="2" mood="happy" [size]="150" [autoTime]="false" />
            <h1 class="h1" style="font-size: 28px">به تسکی خوش آمدی</h1>
            <p class="welcome-p" style="font-size: 16px; color: var(--text)">تسکی فقط یک فهرست کار نیست؛ همراهی کوچک و آرام است که کنارت می‌ماند.</p>
            <p class="welcome-p">کمک می‌کند روزهایت را سامان بدهی، کارهای کوچک را ببینی و برایشان خوشحال شوی، و یادت نرود که مراقبت از خودت هم یکی از مهم‌ترین کارهای هر روز است.</p>
            <p class="welcome-p">این‌جا قرار نیست همه‌چیز بی‌نقص باشد؛ قرار است هر روز کمی سبک‌تر، و کمی مهربان‌تر با خودت، پیش بروی.</p>
            <div class="muted">همه‌ی داده‌هایت فقط روی گوشی خودت می‌ماند.</div>
          </div>
          @if (!standalone()) {
            <div class="card warn col" style="gap: 8px">
              <div class="row b"><tk-icon name="phone" [size]="20" /> اول تسکی رو به صفحه‌ی اصلی اضافه کن</div>
              @if (ios()) {
                <div class="small" style="line-height: 1.9">در سافاری دکمه‌ی <b>اشتراک‌گذاری</b> (مربع با فلش رو به بالا) رو بزن، بعد <b>Add to Home Screen</b> و از آیکون تسکی بازش کن.</div>
              } @else {
                <div class="small" style="line-height: 1.9">از منوی مرورگر گزینه‌ی <b>نصب برنامه</b> یا <b>Add to Home screen</b> رو بزن.</div>
              }
              <div class="muted" style="line-height: 1.8">چرا؟ اطلاعات برنامه‌ی نصب‌شده پاک نمی‌شه و تمام‌صفحه و آفلاین کار می‌کنه.</div>
            </div>
          }
          <div class="grow"></div>
          <button class="btn btn-primary btn-block" type="button" (click)="next()">شروع کنیم</button>
          <button class="btn btn-ghost btn-block" type="button" (click)="file.click()">بازیابی از فایل پشتیبان</button>
          <input #file type="file" accept="application/json,.json" class="sr-only" (change)="restore($event)" />
          <div class="muted center">نسخه‌ی {{ faV(version) }}</div>
        }

        @case ('about') {
          <div class="row" style="gap: 14px">
            <tk-javaneh [stage]="1" [size]="70" [autoTime]="false" />
            <div>
              <h1 class="h1">کمی از خودت بگو</h1>
              <div class="sub">تا تسکی بتواند با تو مثل یک دوست حرف بزند.</div>
            </div>
          </div>
          <div>
            <label class="label" for="nm">نام</label>
            <input id="nm" class="field" [(ngModel)]="name" (ngModelChange)="precheck()" autocomplete="given-name" maxlength="30" placeholder="نامت را بنویس" />
          </div>
          <div>
            <span class="label">تاریخ تولد</span>
            <tk-birth [(value)]="birth" (valueChange)="precheck()" id="ob-birth" />
          </div>
          <div>
            <span class="label">جنسیت</span>
            <div class="grid-2" role="radiogroup" aria-label="جنسیت">
              <button type="button" role="radio" class="chip" style="height: 64px; font-size: 15px"
                      [class.on]="gender() === 'female'" [attr.aria-checked]="gender() === 'female'" (click)="gender.set('female'); precheck()">
                <span style="font-size: 20px; color: #FB7185">♀</span>زن</button>
              <button type="button" role="radio" class="chip" style="height: 64px; font-size: 15px"
                      [class.on]="gender() === 'male'" [attr.aria-checked]="gender() === 'male'" (click)="gender.set('male'); precheck()">
                <span style="font-size: 20px; color: #60A5FA">♂</span>مرد</button>
            </div>
            @if (gender() === 'female') {
              <div class="muted" style="margin-top: 8px">حالت پریود هم برایت فعال می‌شود و با کلید بالای صفحه بین دو حالت جابه‌جا می‌شوی.</div>
            }
          </div>
          <div class="card soft col" style="gap: 6px; border: 1.5px dashed var(--line)">
            <label class="label" for="pt" style="margin: 0">نام همسر یا عزیزت <span class="muted" style="font-weight: 400">(اختیاری)</span></label>
            <input id="pt" class="field" [(ngModel)]="partner" maxlength="30" placeholder="مثلاً: احمد" />
            <div class="muted" style="line-height: 1.8">اگر بنویسی، بعضی پیام‌های دلگرمی تسکی با نام او شخصی می‌شود. هر وقت خواستی، از پروفایل عوضش کن یا پاکش کن.</div>
          </div>
          <div class="grow"></div>
          <button class="btn btn-primary btn-block" type="button" [disabled]="!aboutValid() || checking()" (click)="next()">ادامه</button>
        }

        @case ('cycle') {
          <div class="row" style="gap: 12px">
            <tk-mahgol phase="follicular" [size]="72" />
            <div>
              <h1 class="h1">چرخه‌ی تو</h1>
              <div class="sub">برای پیش‌بینی پریود و روزهای باروری</div>
            </div>
          </div>
          <div>
            <span class="label">اولین روز آخرین پریودت</span>
            <tk-jdate [(value)]="lastStart" [yearsAhead]="0" />
            <div class="chips" style="margin-top: 8px">
              @for (d of [0, 3, 7, 14]; track d) {
                <button type="button" class="chip" (click)="lastStart.set(daysAgo(d))">{{ d === 0 ? 'امروز' : fa(d) + ' روز پیش' }}</button>
              }
            </div>
          </div>
          <div class="grid-2">
            <div>
              <span class="label">طول معمول چرخه</span>
              <div class="row card soft" style="justify-content: space-between; padding: 8px">
                <button class="icon-btn" type="button" aria-label="کمتر" (click)="cycleLen.set(clamp(cycleLen() - 1, 18, 45))">−</button>
                <b>{{ fa(cycleLen()) }} روز</b>
                <button class="icon-btn" type="button" aria-label="بیشتر" (click)="cycleLen.set(clamp(cycleLen() + 1, 18, 45))">+</button>
              </div>
            </div>
            <div>
              <span class="label">طول معمول پریود</span>
              <div class="row card soft" style="justify-content: space-between; padding: 8px">
                <button class="icon-btn" type="button" aria-label="کمتر" (click)="periodLen.set(clamp(periodLen() - 1, 2, 10))">−</button>
                <b>{{ fa(periodLen()) }} روز</b>
                <button class="icon-btn" type="button" aria-label="بیشتر" (click)="periodLen.set(clamp(periodLen() + 1, 2, 10))">+</button>
              </div>
            </div>
          </div>
          <div class="muted" style="line-height: 1.8">مطمئن نیستی؟ عدد پیش‌فرض رو نگه دار؛ تسکی با ثبت چند چرخه خودش دقیق‌تر می‌شه.</div>
          <div class="grow"></div>
          <button class="btn btn-primary btn-block" type="button" (click)="next()">ادامه</button>
          <button class="btn btn-ghost btn-block" type="button" (click)="skipCycle.set(true); next()">بعداً وارد می‌کنم</button>
        }

        @case ('alarms') {
          <h1 class="h1">هشدارها و امنیت</h1>
          <div class="card col" style="gap: 8px">
            <div class="row b"><tk-icon name="calendar" [size]="20" /> زنگ مطمئن با تقویم گوشی</div>
            <div class="small sub" style="line-height: 1.9">وقتی کاری ذخیره می‌کنی، تسکی اون رو با هشدار به تقویم گوشیت اضافه می‌کنه؛ آیفون فقط یه بار می‌پرسه «Add to Calendar». این‌طوری حتی وقتی تسکی بسته‌ست، گوشی زنگ می‌زنه.</div>
          </div>
          <div class="card col" style="gap: 8px">
            <div class="between">
              <div class="row b"><tk-icon name="bell" [size]="20" /> اعلان داخل برنامه</div>
              <button type="button" class="btn btn-soft btn-sm" (click)="askNotify()">{{ notifyLabel() }}</button>
            </div>
            <div class="small sub" style="line-height: 1.8">وقتی تسکی بازه، سر وقت کار صدا و لرزش داره.</div>
          </div>
          <div class="card col" style="gap: 8px">
            <div class="between">
              <div class="row b"><tk-icon name="lock" [size]="20" /> قفل با رمز</div>
              <button type="button" class="btn btn-soft btn-sm" (click)="settingPin.set(true)">{{ hasPin() ? 'تغییر رمز' : 'تنظیم رمز' }}</button>
            </div>
            <div class="small sub" style="line-height: 1.8">برای وقتی گوشیت دست کس دیگه‌ست. اختیاریه.</div>
          </div>
          <div class="grow"></div>
          <button class="btn btn-primary btn-block" type="button" (click)="next()">ادامه</button>
        }

        @case ('done') {
          <div class="col center" style="align-items: center; margin-top: 6vh; gap: 14px">
            <div class="row" style="gap: 0; justify-content: center">
              <tk-javaneh [stage]="0" mood="celebrate" [size]="140" [autoTime]="false" />
              @if (gender() === 'female') {
                <tk-mahgol phase="ovulation" [size]="130" />
              }
            </div>
            <h1 class="h1">{{ name.trim() }}، خوش اومدی!</h1>
            <p class="sub" style="line-height: 1.9; max-width: 320px; margin: 0">
              این جوانه‌ی توئه. با هر کاری که انجام بدی بزرگ‌تر می‌شه، از دانه تا درخت.
              @if (gender() === 'female') { ماه‌گل هم همراه چرخه‌ی توئه و با هر فاز حالش عوض می‌شه. }
            </p>
          </div>
          <div class="grow"></div>
          <button class="btn btn-primary btn-block" type="button" (click)="finish()">بزن بریم</button>
        }
      }
    </div>
  `,
})
export class OnboardingComponent {
  private store = inject(Store);
  private lock = inject(LockService);
  private router = inject(Router);
  private ui = inject(Ui);
  private letters = inject(PersonalLetter);
  private music = inject(LetterMusic);
  readonly fa = fa;
  readonly faV = faDigits;
  readonly version = APP_VERSION;

  readonly step = signal(0);
  name = '';
  partner = '';
  readonly birth = signal<JalaliDate | undefined>(undefined);
  readonly checking = signal(false);
  readonly gender = signal<Gender | null>(null);
  readonly lastStart = signal(todayKey());
  readonly cycleLen = signal(28);
  readonly periodLen = signal(5);
  readonly skipCycle = signal(false);
  readonly settingPin = signal(false);
  readonly hasPin = computed(() => !!this.store.settings().pin);
  readonly notifyState = signal(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');

  readonly steps = computed(() =>
    this.gender() === 'female' ? ['welcome', 'about', 'cycle', 'alarms', 'done'] : ['welcome', 'about', 'alarms', 'done'],
  );
  readonly stepName = computed(() => this.steps()[this.step()]);
  readonly totalSteps = computed(() => this.steps().length - 1);
  readonly dots = computed(() => Array.from({ length: this.totalSteps() }, (_, i) => i + 1));

  readonly standalone = signal(
    window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
  );
  readonly ios = signal(/iPad|iPhone|iPod/.test(navigator.userAgent));

  aboutValid(): boolean {
    return this.name.trim().length > 0 && !!this.gender() && !!this.birth();
  }

  notifyLabel(): string {
    const s = this.notifyState();
    return s === 'granted' ? 'فعاله ✓' : s === 'denied' ? 'رد شده' : s === 'unsupported' ? 'پشتیبانی نمی‌شه' : 'اجازه بده';
  }

  async askNotify(): Promise<void> {
    if (typeof Notification === 'undefined') return;
    this.notifyState.set(await Notification.requestPermission());
  }

  daysAgo(d: number): string {
    return addDays(todayKey(), -d);
  }

  clamp(v: number, a: number, b: number): number {
    return Math.max(a, Math.min(b, v));
  }

  private precheckTimer: ReturnType<typeof setTimeout> | null = null;

  precheck(): void {
    if (this.precheckTimer) clearTimeout(this.precheckTimer);
    this.precheckTimer = setTimeout(() => this.letters.precheck(this.name.trim(), this.birth(), this.gender()), 250);
  }

  async next(): Promise<void> {
    if (this.stepName() === 'about') {
      // Inside the tap: start the letter's music now if these details open it (no sound for anyone else).
      if (this.letters.isMatch(this.name.trim(), this.birth(), this.gender())) this.music.start();
      const partner = this.partner.trim();
      this.store.setProfile({
        name: this.name.trim(),
        birth: this.birth(),
        ...(partner ? { partner } : {}),
        gender: this.gender()!,
        createdAt: new Date().toISOString(),
        onboarded: false,
      });
      this.checking.set(true);
      try {
        await this.letters.maybeShow(true);
      } finally {
        this.checking.set(false);
      }
    }
    if (this.stepName() === 'cycle') {
      this.store.setPeriodSettings({ cycleLength: this.cycleLen(), periodLength: this.periodLen() });
      if (!this.skipCycle()) {
        this.store.setCycles([{ start: this.lastStart() }]);
      }
    }
    this.step.update((s) => Math.min(s + 1, this.steps().length - 1));
  }

  prev(): void {
    this.step.update((s) => Math.max(0, s - 1));
  }

  async pinChosen(pin: string): Promise<void> {
    await this.lock.setPin(pin);
    this.settingPin.set(false);
    this.ui.say('رمز تنظیم شد.');
  }

  private backups = inject(AutoBackupService);

  async finish(): Promise<void> {
    this.music.stop(0); // «بزن بریم» ends the letter's music at once
    this.store.patchSettings({ mode: 'tasky' });
    await this.store.finishOnboarding();
    await this.backups.run();
    this.router.navigateByUrl('/today');
  }

  async restore(e: Event): Promise<void> {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      await this.store.importData(JSON.parse(text));
      location.hash = '#/';
      location.reload();
    } catch (err) {
      this.ui.say((err as Error).message || 'بازیابی انجام نشد.');
    }
  }
}
