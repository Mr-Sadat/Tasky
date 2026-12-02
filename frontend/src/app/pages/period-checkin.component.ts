import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Store } from '../core/store.service';
import { QuotesService } from '../core/services';
import { FLOWS, Flow, MOODS, SYMPTOMS } from '../core/models';
import { fa, formatShort } from '../core/jalali';
import { cycleNow } from '../core/cycle';
import { IconComponent, Ui } from '../shared/ui';
import { MahgolComponent } from '../avatars/mahgol.component';

@Component({
  selector: 'tk-period-checkin',
  imports: [FormsModule, IconComponent, MahgolComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen no-nav" style="gap: 18px">
      <header class="between">
        <button class="icon-btn" type="button" aria-label="بازگشت" (click)="back()"><tk-icon name="right" [size]="18" /></button>
        <div class="center">
          <div style="font-size: 17px; font-weight: 800">امروز چه حسی داری؟</div>
          <div class="muted">{{ subtitle() }}</div>
        </div>
        <tk-mahgol [phase]="phase()" [moment]="saved() ? 'thanks' : 'checkin'" [size]="46" />
      </header>

      <div>
        <p class="label">حال کلی</p>
        <div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px">
          @for (m of moods; track $index) {
            <button type="button" class="chip" style="height: 74px; flex-direction: column; padding: 0; font-size: 11px" [class.on]="mood() === $index"
                    [attr.aria-pressed]="mood() === $index" (click)="mood.set($index)">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" /><path [attr.d]="mouths[$index]" /><path d="M9 10h.01M15 10h.01" stroke-width="2.6" />
              </svg>
              {{ m }}
            </button>
          }
        </div>
      </div>

      <div>
        <p class="label">خونریزی</p>
        <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px">
          @for (f of flows; track $index; let fi = $index) {
            <button type="button" class="chip" style="height: 58px; flex-direction: column; font-size: 12px" [class.on]="flow() === fi"
                    [attr.aria-pressed]="flow() === fi" (click)="flow.set($any(fi))">
              <span class="row" style="gap: 2px; height: 14px">
                @for (x of [1, 2, 3]; track x) {
                  <svg width="9" height="12" viewBox="0 0 10 13" aria-hidden="true"><path d="M5 0s5 6 5 8.5a5 5 0 0 1-10 0C0 6 5 0 5 0z" [attr.fill]="x <= fi ? '#E11D48' : '#F4DCE2'" /></svg>
                }
              </span>
              {{ f }}
            </button>
          }
        </div>
      </div>

      <div>
        <p class="label">علائم <span class="muted">(چند مورد)</span></p>
        <div class="chips">
          @for (s of symptoms; track s) {
            <button type="button" class="chip" [class.on]="picked().includes(s)" [attr.aria-pressed]="picked().includes(s)" (click)="toggle(s)">{{ s }}</button>
          }
        </div>
      </div>

      <div>
        <label class="label" for="en">انرژی: {{ energyLabel() }}</label>
        <input id="en" type="range" min="0" max="100" step="5" [ngModel]="energy()" (ngModelChange)="energy.set(+$event)"
               style="width: 100%; accent-color: var(--accent); direction: ltr" />
        <div class="between muted"><span>کم</span><span>زیاد</span></div>
      </div>

      <div>
        <label class="label" for="nt">یادداشت</label>
        <textarea id="nt" class="field" rows="2" [(ngModel)]="note" maxlength="300" placeholder="اختیاری"></textarea>
      </div>

      <button class="btn btn-primary btn-block" type="button" (click)="save()">ثبت حال امروز</button>
    </div>
  `,
})
export class PeriodCheckinComponent implements OnInit {
  private store = inject(Store);
  private router = inject(Router);
  private ui = inject(Ui);
  private quotes = inject(QuotesService);
  readonly moods = MOODS;
  readonly flows = FLOWS;
  readonly symptoms = SYMPTOMS;
  readonly mouths = ['M8 16.5q4-3 8 0', 'M8.5 15.5q3.5-1.5 7 0', 'M8.5 15h7', 'M8.5 14.5q3.5 2.5 7 0', 'M8 14q4 4 8 0'];

  readonly mood = signal<number | null>(null);
  readonly flow = signal<Flow>(0);
  readonly picked = signal<string[]>([]);
  readonly energy = signal(50);
  readonly saved = signal(false);
  note = '';

  readonly now = computed(() => cycleNow(this.store.cycles(), this.store.periodSettings(), this.store.today()));
  readonly phase = computed(() => this.now().phase);
  readonly subtitle = computed(() => formatShort(this.store.today()) + (this.now().hasData ? ' · روز ' + fa(this.now().day) + ' چرخه' : ''));
  readonly energyLabel = computed(() => (this.energy() < 34 ? 'کم' : this.energy() < 67 ? 'متوسط' : 'زیاد'));

  ngOnInit(): void {
    const log = this.store.logs()[this.store.today()];
    if (log) {
      this.mood.set(log.mood ?? null);
      this.flow.set(log.flow ?? 0);
      this.picked.set([...log.symptoms]);
      this.energy.set(log.energy ?? 50);
      this.note = log.note ?? '';
    } else if (this.now().inPeriod) {
      this.flow.set(2);
    }
  }

  toggle(s: string): void {
    this.picked.update((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  }

  save(): void {
    const today = this.store.today();
    this.store.saveLog({
      date: today,
      mood: this.mood() ?? undefined,
      flow: this.flow(),
      symptoms: this.picked(),
      energy: this.energy(),
      note: this.note.trim() || undefined,
      savedAt: new Date().toISOString(),
    });
    // Bleeding logged with no open cycle -> offer to start one automatically.
    const n = this.now();
    if (this.flow() >= 2 && (!n.hasData || (!n.inPeriod && n.day > 10))) {
      this.store.startPeriod(today);
      this.ui.say('شروع پریود هم برای امروز ثبت شد.', 3500);
    } else {
      this.ui.say(this.quotes.draw(this.phase())?.text ?? 'ثبت شد. مراقب خودت باش.', 3500);
    }
    this.saved.set(true);
    setTimeout(() => this.router.navigateByUrl('/period'), 700);
  }

  back(): void {
    this.router.navigateByUrl('/period');
  }
}
