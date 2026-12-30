import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '../core/store.service';
import { StoryRange, renderStory, storyFileName, storyLine, storyStats } from '../core/story';
import { drawFromBag } from '../core/logic';
import { fa } from '../core/jalali';
import { IconComponent, Ui } from '../shared/ui';

/** "Share my progress": builds a story image from real stats, then hands it to the phone's share sheet. */
@Component({
  selector: 'tk-share',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="topbar">
        <button class="icon-btn" type="button" aria-label="بازگشت" (click)="back()"><tk-icon name="right" /></button>
        <h1 class="h1" style="flex: 1">پیشرفتم را به اشتراک بگذار</h1>
      </header>
      <div class="seg" role="tablist">
        <button type="button" role="tab" [class.on]="range() === 'day'" [attr.aria-selected]="range() === 'day'" (click)="range.set('day')">امروز</button>
        <button type="button" role="tab" [class.on]="range() === 'week'" [attr.aria-selected]="range() === 'week'" (click)="range.set('week')">این هفته</button>
      </div>

      <div class="card story-frame">
        @if (url(); as u) {
          <img [src]="u" alt="تصویر استوری پیشرفت" class="story-img" />
        } @else {
          <div class="story-img story-wait">در حال ساخت تصویر…</div>
        }
      </div>
      @if (!stats().total) {
        <div class="muted center">برای {{ range() === 'day' ? 'امروز' : 'این هفته' }} هنوز کاری ثبت نشده؛ تصویر با صفر ساخته می‌شود.</div>
      }

      <div class="grid-2">
        <button type="button" class="btn btn-ghost" (click)="another()"><tk-icon name="repeat" [size]="18" /> جمله‌ی دیگر</button>
        <button type="button" class="btn btn-primary" [disabled]="!blob()" (click)="share()"><tk-icon name="share" [size]="18" /> اشتراک‌گذاری</button>
      </div>
      <div class="muted" style="line-height: 1.9; text-align: center">
        در برگه‌ی اشتراک‌گذاری می‌توانی <b>استوری اینستاگرام</b>، تلگرام، واتس‌اپ، پیام یا <b>«ذخیره‌ی تصویر»</b> را انتخاب کنی.
        نام کارهایت در تصویر نمی‌آید.
      </div>
      @if (!canShareFiles) {
        <a class="btn btn-soft btn-block" [attr.href]="url()" [attr.download]="fileName()">دانلود تصویر</a>
      }
    </div>
  `,
  styles: `
    .story-frame { display: grid; justify-items: center; padding: 10px 0 8px; border-radius: 20px; background: radial-gradient(ellipse at 50% 25%, color-mix(in srgb, var(--accent-2) 20%, transparent), transparent 78%); }
    .story-img { width: min(74vw, 292px, 100%, max(180px, calc(56.25svh - 204px))); height: auto; aspect-ratio: 9 / 16; border: 1px solid var(--glass-edge); border-radius: 22px; box-shadow: 0 16px 36px var(--glass-shadow); background: var(--surface-2); }
    .story-wait { display: flex; align-items: center; justify-content: center; font-size: 13px; color: var(--muted); }
  `,
})
export class ShareComponent implements OnDestroy {
  private store = inject(Store);
  private ui = inject(Ui);
  private router = inject(Router);
  readonly fa = fa;
  readonly range = signal<StoryRange>('day');
  private readonly nonce = signal(0);
  private chosen = new Map<string, number>();
  readonly blob = signal<Blob | null>(null);
  readonly url = signal<string | null>(null);
  readonly canShareFiles = (() => {
    try {
      const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
      return !!nav.canShare?.({ files: [new File([new Uint8Array(1)], 'x.png', { type: 'image/png' })] });
    } catch {
      return false;
    }
  })();

  readonly stats = computed(() => storyStats(this.store.tasks(), this.range(), this.store.today(), this.store.now()));
  readonly fileName = computed(() => storyFileName(this.store.today()));
  /** Changes only when the picture would change (not on every clock tick). */
  private readonly key = computed(() => {
    const st = this.stats();
    return [this.range(), st.tier, st.total, st.done, st.pct, st.days.map((d) => d.done + '/' + d.total).join(','), this.store.today()].join('|');
  });

  constructor() {
    effect(() => {
      this.key();
      this.nonce();
      untracked(() => this.build());
    });
  }

  /** Picks the next line of this tier without repeats (shuffle bag), unless the user asked for another. */
  private pick(tier: string): number {
    const key = 'story-' + tier;
    const { id, bag } = drawFromBag(this.store.bags()[key], ['0', '1', '2', '3']);
    this.store.setBag(key, bag);
    return +(id ?? 0);
  }

  private building = 0;

  private async build(): Promise<void> {
    const run = ++this.building;
    const range = this.range();
    const tier = this.stats().tier;
    const ck = range + tier;
    if (!this.chosen.has(ck)) this.chosen.set(ck, this.pick(tier));
    const i = this.chosen.get(ck)!;
    try {
      const b = await renderStory({
        stats: this.stats(),
        range,
        today: this.store.today(),
        line: storyLine(tier, range, i),
        male: this.store.profile()?.gender === 'male',
      });
      if (run !== this.building) return;
      const old = this.url();
      this.blob.set(b);
      this.url.set(URL.createObjectURL(b));
      if (old) URL.revokeObjectURL(old);
    } catch (e) {
      console.error(e);
      this.ui.say('ساخت تصویر انجام نشد.');
    }
  }

  another(): void {
    const tier = this.stats().tier;
    this.chosen.set(this.range() + tier, this.pick(tier));
    this.nonce.update((n) => n + 1);
  }

  async share(): Promise<void> {
    const b = this.blob();
    if (!b) return;
    const file = new File([b], this.fileName(), { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') this.ui.say('اشتراک‌گذاری انجام نشد.');
      }
      return;
    }
    const a = document.createElement('a');
    a.href = this.url()!;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    this.ui.say('تصویر دانلود شد.');
  }

  back(): void {
    if (history.length > 1) history.back();
    else this.router.navigateByUrl('/today');
  }

  ngOnDestroy(): void {
    const u = this.url();
    if (u) URL.revokeObjectURL(u);
  }
}

