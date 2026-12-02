import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Store } from './core/store.service';
import { AlarmService, LockService } from './core/services';
import { BottomNavComponent, IconComponent, Ui } from './shared/ui';
import { AddTaskComponent } from './pages/add-task.component';
import { LockComponent } from './pages/lock.component';
import { JavanehComponent } from './avatars/javaneh.component';
import { fa, formatDuration } from './core/jalali';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, BottomNavComponent, AddTaskComponent, LockComponent, IconComponent, JavanehComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="app-root" [class]="theme()">
      <div class="frame">
        @if (lock.locked()) {
          <tk-lock />
        } @else {
          <router-outlet />
          @if (showNav()) {
            <tk-bottom-nav />
          }
          @if (ui.addTaskFor()) {
            <tk-add-task [date]="ui.addTaskFor()!" [task]="ui.editing()" (closed)="ui.closeAdd()" />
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
        }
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
  readonly lock = inject(LockService);
  readonly alarm = inject(AlarmService);
  private router = inject(Router);
  private url = signal('');
  readonly fa = fa;
  readonly dur = formatDuration;

  readonly theme = computed(() => {
    if (this.store.mode() === 'period' && this.url().startsWith('/period')) return 'theme-period';
    if (this.store.mode() === 'period' && this.url().startsWith('/profile')) return 'theme-period';
    return this.store.profile()?.gender === 'female' ? 'theme-tasky-f' : 'theme-tasky-m';
  });

  readonly showNav = computed(() => {
    const u = this.url();
    return !!this.store.profile()?.onboarded && !u.startsWith('/welcome') && !u.startsWith('/period/checkin') && !u.startsWith('/period/report');
  });

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      this.url.set((e as NavigationEnd).urlAfterRedirects);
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
}
