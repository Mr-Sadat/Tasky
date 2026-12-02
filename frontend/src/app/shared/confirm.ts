import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  body?: string;
  ok?: string;
  cancel?: string;
  danger?: boolean;
}

/** In-app confirmation sheet (native confirm() looks foreign and is blocked in some PWA contexts). */
@Injectable({ providedIn: 'root' })
export class Confirm {
  readonly current = signal<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  ask(o: ConfirmOptions): Promise<boolean> {
    this.current()?.resolve(false);
    return new Promise((resolve) => this.current.set({ ...o, resolve }));
  }

  answer(v: boolean): void {
    const c = this.current();
    this.current.set(null);
    c?.resolve(v);
  }
}

@Component({
  selector: 'tk-confirm',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (c.current(); as q) {
      <div class="backdrop" style="z-index: 80" (click)="c.answer(false)"></div>
      <div class="sheet" style="z-index: 81" role="alertdialog" aria-modal="true" [attr.aria-label]="q.title">
        <span class="grab" aria-hidden="true"></span>
        <h2 class="h1" style="font-size: 18px">{{ q.title }}</h2>
        @if (q.body) {
          <p class="sub" style="margin: 0; line-height: 1.9; white-space: pre-line">{{ q.body }}</p>
        }
        <div class="grid-2">
          <button type="button" class="btn btn-ghost" (click)="c.answer(false)">{{ q.cancel || 'انصراف' }}</button>
          <button type="button" class="btn" [class.btn-primary]="!q.danger" [class.btn-danger-solid]="q.danger" (click)="c.answer(true)">{{ q.ok || 'تأیید' }}</button>
        </div>
      </div>
    }
  `,
})
export class ConfirmComponent {
  readonly c = inject(Confirm);
}
