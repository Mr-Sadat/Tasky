import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { BackupService, LockService } from '../core/services';
import { Store } from '../core/store.service';
import { IconComponent } from '../shared/ui';
import { JavanehComponent } from '../avatars/javaneh.component';
import { fa } from '../core/jalali';

/** PIN keypad. In "verify" mode it unlocks the app; in "set" mode it emits the chosen PIN. */
@Component({
  selector: 'tk-lock',
  imports: [IconComponent, JavanehComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay" style="gap: 14px">
      <tk-javaneh [stage]="1" [mood]="error() ? 'encourage' : 'idle'" [size]="96" [autoTime]="false" />
      <div class="h2">{{ title() }}</div>
      <div class="row" style="gap: 14px; direction: ltr; margin: 6px 0" aria-live="polite" [attr.aria-label]="'تعداد رقم وارد شده ' + fa(pin().length)">
        @for (i of [0, 1, 2, 3]; track i) {
          <span style="width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--accent)"
                [style.background]="pin().length > i ? 'var(--accent)' : 'transparent'"></span>
        }
      </div>
      <div class="sub" style="min-height: 20px; color: var(--danger)">{{ error() }}</div>
      <div style="display: grid; grid-template-columns: repeat(3, 72px); gap: 14px; direction: ltr">
        @for (k of keys; track k) {
          <button type="button" class="icon-btn" style="width: 72px; height: 72px; border-radius: 50%; font-size: 26px; font-weight: 700"
                  [attr.aria-label]="k" (click)="press(k)">{{ fa(k) }}</button>
        }
        @if (cancellable()) {
          <button type="button" class="icon-btn" style="width: 72px; height: 72px; border-radius: 50%; font-size: 13px" (click)="cancelled.emit()">انصراف</button>
        } @else {
          <span></span>
        }
        <button type="button" class="icon-btn" style="width: 72px; height: 72px; border-radius: 50%; font-size: 26px; font-weight: 700" aria-label="0" (click)="press('0')">{{ fa(0) }}</button>
        <button type="button" class="icon-btn" style="width: 72px; height: 72px; border-radius: 50%" aria-label="پاک کردن" (click)="back()"><tk-icon name="left" /></button>
      </div>
      @if (mode() === 'verify') {
        <button type="button" class="btn btn-sm" style="background: none; color: var(--accent); margin-top: 6px" (click)="forgot.set(1)">رمز رو فراموش کردی؟</button>
      }
    </div>

    @if (forgot()) {
      <div class="overlay" style="z-index: 65; text-align: right; align-items: stretch; justify-content: flex-start; padding-top: calc(env(safe-area-inset-top) + 28px); overflow-y: auto">
        <div class="between">
          <h2 class="h1" style="font-size: 20px">فراموشی رمز</h2>
          <button class="icon-btn" type="button" aria-label="بستن" (click)="forgot.set(0)"><tk-icon name="close" [size]="18" /></button>
        </div>
        <div class="card warn small" style="line-height: 2">
          رمز تسکی قابل بازیابی نیست. تنها راه، <b>بازنشانی برنامه</b> است که همه‌ی اطلاعات روی این گوشی رو پاک می‌کنه.
          برای اینکه چیزی از دست نره، اول باید یه فایل پشتیبان بسازی. این فایل <b>رمز قبلی رو نگه نمی‌داره</b>؛ بعد از بازیابی می‌تونی رمز جدید بذاری.
        </div>
        <div class="card col" style="gap: 10px">
          <div class="row b"><span class="dot" [style.background]="forgot() >= 2 ? '#65A30D' : 'var(--accent)'"></span> مرحله‌ی ۱: ساخت پشتیبان</div>
          <div class="muted" style="line-height: 1.8">در صفحه‌ی اشتراک‌گذاری «Save to Files» رو بزن و پوشه‌ی Tasky رو انتخاب کن.</div>
          <button type="button" class="btn btn-primary btn-block" (click)="forgotBackup()">
            <tk-icon name="download" [size]="18" /> {{ forgot() >= 2 ? 'پشتیبان ساخته شد ✓ (دوباره)' : 'ساخت فایل پشتیبان' }}
          </button>
        </div>
        <div class="card col" style="gap: 10px" [style.opacity]="forgot() >= 2 ? 1 : .5">
          <div class="row b"><span class="dot" style="background: var(--danger)"></span> مرحله‌ی ۲: بازنشانی تسکی</div>
          <div class="muted" style="line-height: 1.8">بعد از بازنشانی، در صفحه‌ی شروع «بازیابی از فایل پشتیبان» رو بزن و همون فایل رو انتخاب کن. همه‌ی اطلاعاتت برمی‌گرده، بدون رمز قبلی.</div>
          <label class="row small" style="gap: 8px">
            <input type="checkbox" [checked]="sure()" (change)="sure.set(!sure())" [disabled]="forgot() < 2" style="width: 20px; height: 20px; accent-color: var(--danger)" />
            فایل پشتیبان رو ذخیره کردم و می‌خوام بازنشانی کنم.
          </label>
          <button type="button" class="btn btn-danger-solid btn-block" [disabled]="forgot() < 2 || !sure()" (click)="reset()">بازنشانی و شروع دوباره</button>
        </div>
      </div>
    }
  `,
})
export class LockComponent {
  readonly mode = input<'verify' | 'set'>('verify');
  readonly cancellable = input(false);
  readonly chosen = output<string>();
  readonly cancelled = output<void>();

  private lock = inject(LockService);
  readonly store = inject(Store);
  readonly fa = fa;
  readonly keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  readonly pin = signal('');
  readonly first = signal<string | null>(null);
  readonly error = signal('');
  /** 0 = closed, 1 = warning/backup step, 2 = backup done (reset allowed). */
  readonly forgot = signal(0);
  readonly sure = signal(false);
  private backup = inject(BackupService);

  async forgotBackup(): Promise<void> {
    if (await this.backup.download()) this.forgot.set(2);
  }

  async reset(): Promise<void> {
    if (this.forgot() < 2 || !this.sure()) return;
    await this.store.wipe();
    location.hash = '#/welcome';
    location.reload();
  }

  title(): string {
    if (this.mode() === 'verify') return 'رمز تسکی رو وارد کن';
    return this.first() ? 'رمز رو دوباره وارد کن' : 'یه رمز ۴ رقمی انتخاب کن';
  }

  press(k: string): void {
    if (this.pin().length >= 4) return;
    this.error.set('');
    this.pin.update((p) => p + k);
    if (this.pin().length === 4) setTimeout(() => this.submit(), 120);
  }

  back(): void {
    this.pin.update((p) => p.slice(0, -1));
  }

  private async submit(): Promise<void> {
    const p = this.pin();
    if (this.mode() === 'verify') {
      if (!(await this.lock.verify(p))) {
        this.error.set('رمز درست نیست');
        navigator.vibrate?.(200);
        this.pin.set('');
      }
      return;
    }
    if (!this.first()) {
      this.first.set(p);
      this.pin.set('');
      return;
    }
    if (this.first() === p) {
      this.chosen.emit(p);
    } else {
      this.error.set('دو رمز یکی نبودن، دوباره امتحان کن');
      this.first.set(null);
      this.pin.set('');
    }
  }
}
