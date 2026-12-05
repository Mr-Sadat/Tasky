import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Store } from './core/store.service';
import { AlarmService, BackupService, LockService } from './core/services';
import { AutoBackupService, UpdateService } from './core/system';
import { modeForUrl, showNavFor } from './core/logic';
import { APP_VERSION } from './core/version';
import { BottomNavComponent, IconComponent, Ui } from './shared/ui';
import { ConfirmComponent } from './shared/confirm';
import { LetterComponent, LetterService } from './shared/letter.component';
import { FolderGuideComponent } from './shared/folder-guide.component';
import { AddTaskComponent } from './pages/add-task.component';
import { LockComponent } from './pages/lock.component';
import { JavanehComponent } from './avatars/javaneh.component';
import { fa, formatDuration, faDigits } from './core/jalali';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, BottomNavComponent, AddTaskComponent, LockComponent, IconComponent, JavanehComponent, ConfirmComponent, LetterComponent, FolderGuideComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="app-root" [class]="theme()">
      <div class="frame">
        @if (lock.locked()) {
          <tk-lock />
        } @else {
          @if (updates.available(); as u) {
            @if (!updates.dismissed()) {
              <div class="no-print" style="position: sticky; top: 0; z-index: 30; padding: calc(env(safe-area-inset-top) + 8px) 12px 0">
                <div class="card row" style="background: var(--accent); color: var(--accent-ink); box-shadow: 0 6px 20px rgba(0,0,0,.25); padding: 10px 12px">
                  <tk-icon name="download" [size]="20" />
                  <div class="grow small"><b>نسخه‌ی {{ faV(u.version) }} آماده‌ست</b></div>
                  <button type="button" class="btn btn-sm" style="background: rgba(255,255,255,.92); color: #111; height: 34px" (click)="updateOpen.set(true)">جزئیات</button>
                  <button type="button" class="btn-icon" style="color: inherit" aria-label="بعداً" (click)="updates.dismissed.set(true)"><tk-icon name="close" [size]="16" /></button>
                </div>
              </div>
            }
          }
          <router-outlet />
          @if (letters.showing()) {
            <tk-letter />
          }
          <tk-folder-guide />
          @if (showNav()) {
            <tk-bottom-nav />
          }
          @if (ui.taskSheet(); as sheet) {
            <tk-add-task [date]="sheet.date" [task]="sheet.editing ?? null"
                         [scheduling]="sheet.scheduling ?? null" (closed)="ui.closeAdd()" />
          }
          @if (alarm.active(); as a) {
            <div class="overlay" role="alertdialog" aria-label="هشدار کار">
              <tk-javaneh [stage]="2" mood="encourage" [size]="150" [autoTime]="false" />
              <div class="sub">{{ a.kind === 'lead' ? 'تا ' + fa(a.task.alarmLead) + ' دقیقه دیگه' : 'الان وقتشه!' }}</div>
              <div class="h1">{{ a.task.title }}</div>
              <div class="sub">ساعت {{ fa(a.task.time) }} · {{ dur(a.task.duration) }}</div>
              <div class="col" style="width: 100%; max-width: 320px">
                <button class="btn btn-primary btn-block" type="button" (click)="doneFromAlarm(a.task.id)">
                  <tk-icon name="check" /> انجام شد
                </button>
                <button class="btn btn-ghost btn-block" type="button" (click)="alarm.dismiss()">باشه</button>
              </div>
            </div>
          }
          @if (updateOpen() && updates.available(); as u) {
            <div class="backdrop" (click)="updateOpen.set(false)"></div>
            <div class="sheet" role="dialog" aria-modal="true" aria-label="به‌روزرسانی تسکی">
              <span class="grab" aria-hidden="true"></span>
              <div>
                <h2 class="h1" style="font-size: 18px">به‌روزرسانی به نسخه‌ی {{ faV(u.version) }}</h2>
                <div class="muted">نسخه‌ی فعلی: {{ faV(current) }}</div>
              </div>
              @for (r of u.releases; track r.version) {
                <div class="card soft">
                  <div class="b small">نسخه‌ی {{ faV(r.version) }}</div>
                  <ul style="margin: 6px 0 0; padding-right: 18px; line-height: 1.9; font-size: 13px">
                    @for (n of r.notes; track $index) { <li>{{ n }}</li> }
                  </ul>
                </div>
              } @empty {
                <div class="card soft small">اصلاحات و بهبودهای کوچک.</div>
              }
              @if (u.dataRisk) {
                <div class="card warn small" style="line-height: 1.9">
                  <b>این به‌روزرسانی ساختار اطلاعات رو تغییر می‌ده.</b> قبل از ادامه باید یه فایل پشتیبان بسازی تا در صورت مشکل، اطلاعاتت قابل برگشت باشه.
                </div>
                <button type="button" class="btn btn-soft btn-block" (click)="backupBeforeUpdate()">
                  <tk-icon name="download" [size]="18" /> {{ backupOk() ? 'پشتیبان ساخته شد ✓' : 'ساخت پشتیبان' }}
                </button>
              } @else {
                <div class="muted" style="line-height: 1.8">این به‌روزرسانی روی اطلاعاتت اثری نداره. تسکی قبل از به‌روزرسانی یه نسخه‌ی پشتیبان داخلی هم می‌سازه.</div>
              }
              <button type="button" class="btn btn-primary btn-block" [disabled]="u.dataRisk && !backupOk()" (click)="applyUpdate()">به‌روزرسانی</button>
            </div>
          }
        }
        <tk-confirm />
        @if (ui.toast(); as t) {
          <div class="toast" role="status">{{ t }}</div>
        }
      </div>
    </div>
  `,
})
export class App {
  readonly store = inject(Store);
  readonly ui = inject(Ui);
  readonly letters = inject(LetterService);
  readonly lock = inject(LockService);
  readonly alarm = inject(AlarmService);
  readonly updates = inject(UpdateService);
  private backups = inject(AutoBackupService);
  private backup = inject(BackupService);
  private router = inject(Router);
  private url = signal('');
  readonly fa = fa;
  readonly faV = faDigits;
  readonly dur = formatDuration;
  readonly current = APP_VERSION;
  readonly updateOpen = signal(false);
  readonly backupOk = signal(false);

  readonly theme = computed(() => {
    const u = this.url();
    if (this.store.mode() === 'period' && (u.startsWith('/period') || u.startsWith('/profile'))) return 'theme-period';
    return this.store.profile()?.gender === 'female' ? 'theme-tasky-f' : 'theme-tasky-m';
  });

  readonly showNav = computed(() => showNavFor(this.url(), !!this.store.profile()?.onboarded));

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      this.url.set(url);
      // Keep the mode in step with the screen (e.g. after a restore or a deep link).
      const m = modeForUrl(url);
      if (m && this.store.isFemale() && this.store.settings().mode !== m) this.store.patchSettings({ mode: m });
    });
    effect(() => {
      const t = this.theme();
      const color = t === 'theme-period' ? '#FFF6F7' : t === 'theme-tasky-f' ? '#17141A' : '#14181D';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
      document.documentElement.style.background = color;
      document.body.style.background = color;
    });
  }

  doneFromAlarm(id: string): void {
    this.store.toggleDone(id);
    this.alarm.dismiss();
    this.ui.say('آفرین! کار تیک خورد.');
  }

  async backupBeforeUpdate(): Promise<void> {
    const ok = await this.backup.download();
    this.backupOk.set(ok);
    this.ui.say(ok ? 'پشتیبان ساخته شد. حالا می‌تونی به‌روزرسانی کنی.' : 'پشتیبان ساخته نشد؛ دوباره امتحان کن.');
  }

  async applyUpdate(): Promise<void> {
    await this.backups.run(true); // internal safety snapshot (skipped if nothing changed)
    this.ui.say('در حال به‌روزرسانی…');
    this.updates.apply();
  }
}
