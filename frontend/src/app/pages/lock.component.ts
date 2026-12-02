import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { LockService } from '../core/services';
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
        <div class="muted" style="max-width: 280px; line-height: 1.8; margin-top: 8px">رمز رو فراموش کردی؟ از پروفایل → بازیابی پشتیبان می‌تونی اطلاعاتت رو برگردونی؛ بدون رمز، داده‌ها قابل خوندن نیستن.</div>
      }
    </div>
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
