import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '../core/store.service';
import { DateKey, fa, formatDuration, formatLong } from '../core/jalali';
import { Task } from '../core/models';
import { ImportedTask, TaskShareError, buildTaskShare, parseTaskShare, taskShareFileName } from '../core/task-share';
import { IconComponent, Ui } from '../shared/ui';

/** Send selected tasks to someone (JSON file via the share sheet) and import tasks someone sent. */
@Component({
  selector: 'tk-share-tasks',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen" style="padding-bottom: 170px">
      <header class="topbar">
        <button class="icon-btn" type="button" aria-label="بازگشت" (click)="back()"><tk-icon name="right" /></button>
        <h1 class="h1" style="flex: 1">فرستادن و دریافت کارها</h1>
      </header>

      <section class="card col" style="gap: 10px">
        <div class="row" style="gap: 10px">
          <tk-icon name="inbox" [size]="22" style="color: var(--accent)" />
          <div class="grow">
            <div style="font-weight: 800">دریافت کارها</div>
            <div class="muted" style="line-height: 1.8">فایلی که کسی از تسکی برایت فرستاده (Tasky-tasks-….json) را انتخاب کن.</div>
          </div>
        </div>
        <label class="btn btn-soft btn-block" for="imp">انتخاب فایل کارها</label>
        <input id="imp" type="file" accept=".json,application/json,text/plain" class="sr-only" (change)="pick($event)" />
      </section>

      <div class="between" style="margin-top: 6px">
        <h2 class="h2">فرستادن کارها</h2>
        @if (groups().length) {
          <button type="button" class="btn btn-ghost btn-sm" (click)="toggleAll()">{{ allOn() ? 'هیچ‌کدام' : 'انتخاب همه' }}</button>
        }
      </div>
      <div class="muted" style="line-height: 1.8; margin-top: -4px">کارهایی را که می‌خواهی بفرستی علامت بزن. گیرنده در تسکی خودش «دریافت کارها» را می‌زند و همه‌ی تنظیمات کار (ساعت، مدت، دسته، هشدار و تکرار) همان‌طور اضافه می‌شود.</div>

      @if (!groups().length) {
        <div class="card center sub" style="padding: 22px">کار انجام‌نشده‌ای از امروز به بعد نداری.</div>
      }
      @for (g of groups(); track g.date) {
        <div class="col" style="gap: 6px">
          <div class="label" style="margin: 6px 0 0">{{ long(g.date) }}</div>
          @for (t of g.tasks; track t.id) {
            <label class="card row share-row" [class.on]="sel().has(t.id)" style="gap: 12px; padding: 12px 14px; cursor: pointer">
              <input type="checkbox" class="share-check" [checked]="sel().has(t.id)" (change)="flip(t.id)" [attr.aria-label]="'انتخاب ' + t.title" />
              <span class="dot" [style.background]="store.catOf(t.category).color"></span>
              <span class="grow">
                <div style="font-weight: 700; font-size: 14px">{{ t.title }}</div>
                <div class="muted">ساعت {{ fa(t.time) }} · {{ dur(t.duration) }} · {{ store.catOf(t.category).title }}{{ t.seriesId ? ' · تکراری' : '' }}</div>
              </span>
            </label>
          }
        </div>
      }
    </div>

    <div class="share-bar">
      <button type="button" class="btn btn-primary btn-block" [disabled]="!sel().size" (click)="send()">
        <tk-icon name="send" [size]="18" /> فرستادن {{ sel().size ? fa(sel().size) + ' کار' : '' }}
      </button>
    </div>

    @if (incoming(); as inc) {
      <div class="backdrop" (click)="incoming.set(null)"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="کارهای دریافتی">
        <span class="grab" aria-hidden="true"></span>
        <h2 class="h1" style="font-size: 18px">{{ fa(inc.items.length) }} کار{{ inc.from ? ' از طرف ' + inc.from : '' }}</h2>
        <div class="list" style="background: var(--surface-2); max-height: 42vh; overflow-y: auto">
          @for (t of inc.items; track $index) {
            <div class="list-row" style="display: block">
              <div style="font-weight: 700">{{ t.title }}</div>
              <div class="muted">{{ long(t.date) }} · ساعت {{ fa(t.time) }} · {{ dur(t.duration) }} · {{ store.catOf(t.category).title }}{{ t.repeat ? ' · تکراری' : '' }}</div>
            </div>
          }
        </div>
        <div class="muted">کارهایی که دقیقاً همین عنوان و زمان را در تسکی تو دارند، دوباره اضافه نمی‌شوند.</div>
        <button type="button" class="btn btn-primary btn-block" (click)="accept(inc)">افزودن به کارهای من</button>
        <button type="button" class="btn btn-ghost btn-block" (click)="incoming.set(null)">انصراف</button>
      </div>
    }
  `,
  styles: `
    .share-row { border: 2px solid transparent; }
    .share-row.on { border-color: var(--accent); }
    .share-check { width: 22px; height: 22px; accent-color: var(--accent); flex: none; }
    .share-bar { position: fixed; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom) + 84px); padding: 10px 16px; max-width: 560px; margin: 0 auto; z-index: 5; }
  `,
})
export class ShareTasksComponent {
  readonly store = inject(Store);
  private ui = inject(Ui);
  private router = inject(Router);
  readonly fa = fa;
  readonly dur = formatDuration;
  readonly long = (k: DateKey) => formatLong(k, false);

  readonly sel = signal<Set<string>>(new Set());
  readonly incoming = signal<{ from: string; items: ImportedTask[] } | null>(null);

  readonly upcoming = computed(() =>
    this.store
      .tasks()
      .filter((t) => !t.done && t.date >= this.store.today())
      .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1)),
  );
  readonly groups = computed(() => {
    const m = new Map<DateKey, Task[]>();
    for (const t of this.upcoming()) m.set(t.date, [...(m.get(t.date) ?? []), t]);
    return [...m].map(([date, tasks]) => ({ date, tasks }));
  });
  readonly allOn = computed(() => this.upcoming().length > 0 && this.upcoming().every((t) => this.sel().has(t.id)));

  constructor() {
    const id = inject(ActivatedRoute).snapshot.queryParamMap.get('id');
    if (id) this.sel.set(new Set([id]));
  }

  flip(id: string): void {
    const s = new Set(this.sel());
    if (s.has(id)) s.delete(id);
    else s.add(id);
    this.sel.set(s);
  }

  toggleAll(): void {
    this.sel.set(this.allOn() ? new Set() : new Set(this.upcoming().map((t) => t.id)));
  }

  /** Must stay synchronous up to navigator.share (iOS needs the tap). */
  send(): void {
    const seen = new Set<string>();
    const chosen = this.upcoming().filter((t) => {
      if (!this.sel().has(t.id)) return false;
      if (t.seriesId) {
        // a repeating task travels once, with its repeat rule
        if (seen.has(t.seriesId)) return false;
        seen.add(t.seriesId);
      }
      return true;
    });
    if (!chosen.length) return;
    const data = buildTaskShare(chosen, this.store.series(), this.store.categories(), this.store.profile()?.name ?? '');
    const file = new File([JSON.stringify(data, null, 1)], taskShareFileName(this.store.today()), { type: 'application/json' });
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      navigator.share({ files: [file], title: 'کارهای تسکی' }).then(
        () => this.ui.say('فرستاده شد.'),
        (e: Error) => e.name !== 'AbortError' && this.ui.say('فرستادن انجام نشد.'),
      );
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    this.ui.say('فایل کارها دانلود شد؛ آن را برای گیرنده بفرست.');
  }

  async pick(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      this.incoming.set(parseTaskShare(json, this.store.categories(), (title, color) => this.store.addCategory(title, color)));
    } catch (err) {
      this.ui.say(err instanceof TaskShareError ? err.message : 'این فایل خوانده نشد؛ فایل کارهای تسکی را انتخاب کن.');
    }
  }

  accept(inc: { from: string; items: ImportedTask[] }): void {
    const n = this.store.importTasks(inc.items, inc.from);
    this.incoming.set(null);
    this.ui.say(n ? fa(n) + ' کار اضافه شد.' : 'همه‌ی این کارها از قبل در تسکی‌ات بودند.');
    if (n) this.router.navigateByUrl('/today');
  }

  back(): void {
    if (history.length > 1) history.back();
    else this.router.navigateByUrl('/today');
  }
}
