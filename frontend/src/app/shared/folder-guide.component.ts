import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FOLDER_NAMES, FolderGuide } from '../core/files';
import { Store } from '../core/store.service';
import { IconComponent } from './ui';

/** One-time explanation of the "Tasky" / "Tasky Reports" folders, shown right before the first save. */
@Component({
  selector: 'tk-folder-guide',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (guide.open(); as g) {
      <div class="backdrop" (click)="guide.answer(false)"></div>
      <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="title()">
        <span class="grab" aria-hidden="true"></span>
        <div class="row" style="gap: 10px">
          <tk-icon name="folder" [size]="24" style="color: var(--accent)" />
          <h2 class="h1" style="font-size: 18px; margin: 0">{{ title() }}</h2>
        </div>
        @if (g.picker) {
          <p class="sub" style="margin: 0; line-height: 2">در پنجره‌ی بعد، جایی مثل <b>Documents</b> یا <b>Download</b> را انتخاب کن. تسکی پوشه‌ی <b dir="ltr">{{ folder() }}</b> را همان‌جا می‌سازد و از این به بعد {{ what() }} را مستقیم در آن ذخیره می‌کند.</p>
          <p class="muted" style="margin: 0; line-height: 1.9">اگر خودت پوشه‌ای به نام <span dir="ltr">{{ folder() }}</span> ساخته‌ای، همان را انتخاب کن.</p>
        } @else {
          <p class="sub" style="margin: 0; line-height: 2">آیفون به برنامه‌های وب اجازه نمی‌دهد خودشان پوشه بسازند. فقط یک بار این کار را بکن؛ دفعه‌های بعد آیفون معمولاً همان پوشه را پیشنهاد می‌کند.</p>
          <ol style="margin: 0; padding: 0 20px 0 0; display: flex; flex-direction: column; gap: 8px; font-size: 14px; line-height: 1.9">
            <li>در برگه‌ی اشتراک‌گذاری، <b>«ذخیره در فایل‌ها»</b> (Save to Files) را بزن.</li>
            <li>بخش <b>«روی آیفون من»</b> را باز کن و با آیکن پوشه‌ی بالای صفحه، پوشه‌ای به نام <b dir="ltr">{{ folder() }}</b> بساز.</li>
            <li>داخل همان پوشه برو و <b>«ذخیره»</b> را بزن.</li>
          </ol>
          <div class="card soft small" style="line-height: 1.9">
            @if (g.kind === 'backup') { برای گزارش‌های PDF هم پوشه‌ی <b dir="ltr">Tasky Reports</b> را بساز. }
            @else { فایل‌های پشتیبان را در پوشه‌ی جداگانه‌ی <b dir="ltr">Tasky</b> نگه دار. }
          </div>
        }
        <button type="button" class="btn btn-primary btn-block" (click)="go()">{{ g.picker ? 'انتخاب پوشه' : 'فهمیدم، ذخیره کن' }}</button>
        @if (!g.picker) {
          <label class="row small" style="justify-content: center; gap: 8px; color: var(--sub)">
            <input type="checkbox" [checked]="dontShow()" (change)="dontShow.set(!dontShow())" /> دیگر نشان نده
          </label>
        }
      </div>
    }
  `,
})
export class FolderGuideComponent {
  readonly guide = inject(FolderGuide);
  private store = inject(Store);
  readonly dontShow = signal(false);
  readonly folder = computed(() => FOLDER_NAMES[this.guide.open()?.kind ?? 'backup']);
  readonly what = computed(() => (this.guide.open()?.kind === 'report' ? 'گزارش‌های PDF' : 'پشتیبان‌ها'));
  readonly title = computed(() => (this.guide.open()?.kind === 'report' ? 'گزارش‌ها در پوشه‌ی «\u2068Tasky Reports\u2069»' : 'پشتیبان‌ها در پوشه‌ی «\u2068Tasky\u2069»'));

  go(): void {
    if (this.dontShow()) this.store.patchSettings({ folderGuideDismissed: true });
    this.guide.answer(true);
  }
}
