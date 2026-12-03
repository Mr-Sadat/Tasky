import { ChangeDetectionStrategy, Component, Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { LetterContent } from '../core/letter';
import { LetterMusic } from '../core/letter-music';

/** Shows the personal letter full-screen; resolves when it is closed. */
@Injectable({ providedIn: 'root' })
export class LetterService {
  private music = inject(LetterMusic);
  readonly showing = signal<{ letter: LetterContent; name: string; reread: boolean; keepMusic: boolean } | null>(null);
  private done: (() => void) | null = null;

  show(letter: LetterContent, name: string, reread = false, keepMusic = false): Promise<void> {
    this.showing.set({ letter, name, reread, keepMusic });
    return new Promise((res) => (this.done = res));
  }

  close(): void {
    // During setup the music keeps playing into the next screens (onboarding stops it after the cycle screen).
    if (!this.showing()?.keepMusic) this.music.stop(1500);
    this.showing.set(null);
    this.done?.();
    this.done = null;
  }
}

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

@Component({
  selector: 'tk-letter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (svc.showing(); as s) {
      <div class="lt-root" role="dialog" aria-modal="true" [attr.aria-label]="s.letter.label">
        @if (music.playing()) {
          <button type="button" class="lt-mute" (click)="music.toggleMute()" [attr.aria-label]="music.muted() ? 'پخش آهنگ' : 'بی‌صدا کردن آهنگ'">
            @if (music.muted()) {
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>
            } @else {
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>
            }
          </button>
        }
        <div class="lt-sky" aria-hidden="true">
          @for (p of petals; track $index) {
            <span class="lt-petal" [style.right.%]="p.x" [style.animation-delay.s]="p.d" [style.animation-duration.s]="p.t" [style.background]="p.c"></span>
          }
          <span class="lt-star" style="top: 9%; right: 14%"></span><span class="lt-star" style="top: 16%; right: 70%"></span>
          <span class="lt-star" style="top: 31%; right: 88%"></span><span class="lt-star" style="top: 58%; right: 6%"></span>
          <span class="lt-star" style="top: 76%; right: 80%"></span>
        </div>

        @switch (stage()) {
          @case ('envelope') {
            <div class="lt-center">
              <div class="lt-script lt-name">{{ s.name }}</div>
              <button type="button" class="lt-envelope" [class.opening]="opening()" (click)="open()" [attr.aria-label]="'باز کردن نامه'">
                <svg width="260" height="190" viewBox="0 0 260 190" aria-hidden="true">
                  <rect x="6" y="20" width="248" height="164" rx="14" fill="#fbf3e6"></rect>
                  <path d="M6 180 L104 104 M254 180 L156 104" stroke="#eadcc5" stroke-width="2.5"></path>
                  <path class="lt-flap" d="M6 34 L130 118 L254 34" fill="#f4e8d4" stroke="#e6d6bd" stroke-width="3"></path>
                  <g class="lt-seal">
                    <circle cx="130" cy="116" r="30" fill="#b23a55"></circle>
                    <circle cx="130" cy="116" r="23" fill="none" stroke="#d4607c" stroke-width="2"></circle>
                    <path d="M130 130 C116 120 112 110 118 104 C123 99 129 102 130 107 C131 102 137 99 142 104 C148 110 144 120 130 130Z" fill="#f8d7df"></path>
                  </g>
                </svg>
              </button>
              <h1 class="lt-h">{{ s.letter.envelopeTitle }}</h1>
              <p class="lt-sub">{{ s.letter.envelopeSub }}</p>
              <button type="button" class="lt-outline" (click)="open()">لمس کن تا باز شود</button>
            </div>
          }
          @case ('letter') {
            <div class="lt-scroll" (click)="revealAll()">
              <article class="lt-paper">
                <svg class="lt-mini" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="#b23a55"></circle><path d="M22 31 C13 25 11 19 15 15 C18 12 21 14 22 17 C23 14 26 12 29 15 C33 19 31 25 22 31Z" fill="#f8d7df"></path></svg>
                <p class="lt-script lt-salute">{{ s.letter.salutation }}</p>
                @for (p of s.letter.paras; track $index) {
                  <p class="lt-p" [class.hl]="$index === s.letter.highlight" [class.on]="$index < shown()">{{ p }}</p>
                }
                <div class="lt-sign" [class.on]="shown() > s.letter.paras.length">
                  <span>{{ s.letter.closingSign }}</span>
                  <span class="lt-script lt-signature">{{ s.letter.signature }}</span>
                </div>
              </article>
              @if (shown() > s.letter.paras.length) {
                <button type="button" class="lt-gold" (click)="$event.stopPropagation(); stage.set('closing')">ادامه</button>
              } @else {
                <p class="lt-hint">برای دیدن همه‌ی نامه، لمس کن.</p>
              }
            </div>
          }
          @case ('closing') {
            <div class="lt-center">
              <svg width="190" height="210" viewBox="0 0 190 210" role="img" aria-label="ماه‌گل با یک قلب در دست" class="lt-pop">
                <ellipse cx="95" cy="196" rx="60" ry="10" fill="#3d1d42"></ellipse>
                <path d="M95 196 V130" stroke="#5aa874" stroke-width="6" stroke-linecap="round"></path>
                <path d="M95 168 C76 166 66 152 70 142 C84 144 94 154 95 168Z" fill="#6cc08b"></path>
                <circle cx="95" cy="82" r="56" fill="#f4a6b8"></circle>
                <circle cx="95" cy="82" r="44" fill="#f8c4cf"></circle>
                <path d="M51 60 C60 36 80 28 95 30 C110 28 130 36 139 60 C124 50 110 48 95 52 C80 48 66 50 51 60Z" fill="#e47d98"></path>
                <path d="M80 84 q6 -6 12 0" stroke="#3a2430" stroke-width="3" fill="none" stroke-linecap="round"></path>
                <path d="M98 84 q6 -6 12 0" stroke="#3a2430" stroke-width="3" fill="none" stroke-linecap="round"></path>
                <circle cx="74" cy="98" r="6" fill="#ef8fa6" opacity="0.7"></circle><circle cx="116" cy="98" r="6" fill="#ef8fa6" opacity="0.7"></circle>
                <path d="M85 102 Q95 112 105 102" stroke="#3a2430" stroke-width="3" fill="none" stroke-linecap="round"></path>
                <path class="lt-beat" d="M95 150 C78 138 72 126 79 119 C85 113 92 116 95 122 C98 116 105 113 111 119 C118 126 112 138 95 150Z" fill="#b23a55"></path>
              </svg>
              <h1 class="lt-h" style="font-size: 25px">{{ s.letter.closingTitle }}</h1>
              <p class="lt-sub">{{ s.letter.closingLine }}</p>
              <p class="lt-script" style="font-size: 22px; color: #f3d9a6; margin: 0">{{ s.letter.closingScript }}</p>
              <div style="flex: 1"></div>
              <button type="button" class="lt-gold" (click)="svc.close()">{{ s.reread ? 'بستن' : 'ورود به تسکی' }}</button>
              @if (!s.reread) {
                <p class="lt-hint">{{ s.letter.reread }}</p>
              }
            </div>
          }
        }
      </div>
    }
  `,
  styles: `
    .lt-root { position: fixed; inset: 0; z-index: 90; background: #26112b; color: #f6e9ee; font-family: Vazirmatn, sans-serif; display: flex; flex-direction: column; animation: lt-fade .9s ease both; }
    .lt-mute { position: absolute; z-index: 2; top: calc(env(safe-area-inset-top) + 14px); left: 16px; width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgba(243,217,166,.5); background: rgba(38,17,43,.6); color: #f3d9a6; display: flex; align-items: center; justify-content: center; }
    .lt-sky { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
    .lt-star { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: #f3d9a6; opacity: .8; animation: lt-twinkle 3s ease-in-out infinite alternate; }
    .lt-petal { position: absolute; top: -20px; width: 12px; height: 9px; border-radius: 60% 0 60% 0; opacity: .7; animation: lt-fall linear infinite; }
    .lt-center { position: relative; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: calc(env(safe-area-inset-top) + 40px) 28px calc(env(safe-area-inset-bottom) + 28px); text-align: center; }
    .lt-script { font-family: 'TaskyScript', Vazirmatn, serif; line-height: 2.3; }
    .lt-name { font-size: 30px; color: #f3d9a6; }
    .lt-envelope { background: none; border: 0; padding: 0; cursor: pointer; animation: lt-float 3.2s ease-in-out infinite; }
    .lt-flap, .lt-seal { transition: transform .7s ease, opacity .5s ease; transform-origin: 130px 34px; }
    .opening .lt-flap { transform: scaleY(-1); }
    .opening .lt-seal { opacity: 0; transform: scale(1.4); transform-origin: 130px 116px; }
    .lt-h { margin: 0; font-size: 22px; font-weight: 700; line-height: 1.8; }
    .lt-sub { margin: 0; font-size: 15px; line-height: 1.9; color: #d9c3cd; }
    .lt-outline { padding: 14px 34px; border-radius: 999px; border: 1.5px solid #f3d9a6; background: none; color: #f3d9a6; font: 700 16px Vazirmatn, sans-serif; }
    .lt-gold { width: 100%; max-width: 420px; padding: 16px; border-radius: 16px; border: 0; background: #f3d9a6; color: #26112b; font: 800 17px Vazirmatn, sans-serif; position: relative; }
    .lt-hint { margin: 0; font-size: 13px; line-height: 1.9; color: #cbb3bf; text-align: center; position: relative; }
    .lt-scroll { position: relative; flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: calc(env(safe-area-inset-top) + 28px) 18px calc(env(safe-area-inset-bottom) + 28px); display: flex; flex-direction: column; align-items: center; gap: 18px; }
    .lt-paper { width: 100%; max-width: 460px; box-sizing: border-box; padding: 30px 24px 26px; border-radius: 22px; background: #fbf3e6; color: #3a2430; border: 1px solid #ecdcc1; display: flex; flex-direction: column; gap: 14px; animation: lt-rise .9s ease both; }
    .lt-mini { align-self: center; }
    .lt-salute { margin: 0; font-size: 26px; color: #8a2a44; }
    .lt-p { margin: 0; font-size: 16px; line-height: 2.15; white-space: pre-line; opacity: 0; transform: translateY(8px); transition: opacity 1s ease, transform 1s ease; }
    .lt-p.hl { font-size: 17px; font-weight: 700; color: #8a2a44; }
    .lt-p.on, .lt-sign.on { opacity: 1; transform: none; }
    .lt-sign { display: flex; flex-direction: column; align-items: flex-start; padding-top: 4px; font-size: 14px; color: #7a6070; opacity: 0; transition: opacity 1.2s ease; }
    .lt-signature { font-size: 32px; color: #8a2a44; }
    .lt-pop { animation: lt-rise 1s ease both; }
    .lt-beat { transform-origin: 95px 132px; animation: lt-beat 1.6s ease-in-out infinite; }
    @keyframes lt-fade { from { opacity: 0 } }
    @keyframes lt-rise { from { opacity: 0; transform: translateY(24px) } }
    @keyframes lt-float { 50% { transform: translateY(-8px) } }
    @keyframes lt-twinkle { to { opacity: .25 } }
    @keyframes lt-beat { 15% { transform: scale(1.12) } 30% { transform: scale(1) } }
    @keyframes lt-fall { to { transform: translate(-40px, 110vh) rotate(320deg) } }
    @media (prefers-reduced-motion: reduce) {
      .lt-root, .lt-paper, .lt-pop, .lt-envelope, .lt-beat, .lt-star { animation: none; }
      .lt-petal { display: none; }
      .lt-p, .lt-sign { transition: none; }
    }
  `,
})
export class LetterComponent implements OnDestroy {
  readonly svc = inject(LetterService);
  readonly music = inject(LetterMusic);
  readonly stage = signal<'envelope' | 'letter' | 'closing'>('envelope');
  readonly opening = signal(false);
  readonly shown = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;
  readonly total = computed(() => (this.svc.showing()?.letter.paras.length ?? 0) + 1);

  readonly petals = Array.from({ length: 9 }, (_, i) => ({
    x: (i * 37 + 7) % 96,
    d: (i * 1.7) % 9,
    t: 9 + ((i * 3) % 7),
    c: i % 3 === 0 ? '#f3d9a6' : '#e88aa3',
  }));

  open(): void {
    if (this.opening()) return;
    this.opening.set(true);
    this.music.start();
    try {
      navigator.vibrate?.(25);
    } catch {
      /* not supported */
    }
    setTimeout(() => {
      this.stage.set('letter');
      if (reduced()) {
        this.shown.set(this.total());
        return;
      }
      this.shown.set(1);
      this.timer = setInterval(() => {
        this.shown.update((n) => n + 1);
        if (this.shown() >= this.total()) this.stop();
      }, 1600);
    }, reduced() ? 0 : 800);
  }

  revealAll(): void {
    this.shown.set(this.total());
    this.stop();
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  ngOnDestroy(): void {
    this.stop();
  }
}
