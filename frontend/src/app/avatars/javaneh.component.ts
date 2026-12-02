import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { jalaliOfKey, todayKey } from '../core/jalali';

export type JavanehMood = 'idle' | 'happy' | 'celebrate' | 'focus' | 'encourage' | 'sleepy';

/**
 * جوانه — Tasky Mode mascot. Grows through 5 stages with completed tasks,
 * changes with mood, time of day and season. Pure SVG + CSS animation.
 */
@Component({
  selector: 'tk-javaneh',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 200 200" role="img"
         [attr.aria-label]="'جوانه، مرحله ' + stageName()" class="av" [class.av-celebrate]="m() === 'celebrate'">
      <defs>
        <radialGradient id="jvBody" cx="38%" cy="32%" r="75%">
          <stop offset="0" stop-color="#99F6E4" />
          <stop offset=".45" stop-color="#2DD4BF" />
          <stop offset="1" stop-color="#0F766E" />
        </radialGradient>
        <linearGradient id="jvLeaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#D9F99D" />
          <stop offset="1" stop-color="#65A30D" />
        </linearGradient>
        <radialGradient id="jvSun" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#FDE68A" stop-opacity=".9" />
          <stop offset="1" stop-color="#FDE68A" stop-opacity="0" />
        </radialGradient>
      </defs>

      @if (isMorning() && m() !== 'sleepy') {
        <circle cx="100" cy="92" r="92" fill="url(#jvSun)" class="av-pulse" />
      }
      <ellipse cx="100" cy="186" rx="52" ry="7" fill="#000" opacity=".18" class="av-shadow" />

      <g class="av-bob">
        <!-- leaves / crown by stage -->
        <g class="av-sway" style="transform-origin: 100px 84px">
          @switch (stage()) {
            @case (0) {
              <ellipse cx="100" cy="80" rx="9" ry="7" fill="url(#jvLeaf)" />
            }
            @case (1) {
              <path d="M100 84 C 96 60, 118 46, 134 48 C 132 66, 116 80, 100 84 Z" fill="url(#jvLeaf)" />
              <path d="M100 84 C 102 64, 84 54, 68 56 C 70 72, 86 82, 100 84 Z" fill="#84CC16" />
            }
            @case (2) {
              <path d="M100 86 L100 50" stroke="#65A30D" stroke-width="5" stroke-linecap="round" />
              <path d="M100 56 C 98 36, 118 24, 134 26 C 132 44, 116 54, 100 56 Z" fill="url(#jvLeaf)" />
              <path d="M100 58 C 102 40, 84 30, 68 32 C 70 48, 86 56, 100 58 Z" fill="#84CC16" />
              <path d="M100 76 C 104 62, 122 58, 136 64 C 128 78, 112 80, 100 76 Z" fill="#84CC16" />
              <path d="M100 78 C 96 64, 78 60, 64 66 C 72 80, 88 82, 100 78 Z" fill="url(#jvLeaf)" />
            }
            @case (3) {
              <path d="M100 88 L100 46" stroke="#65A30D" stroke-width="6" stroke-linecap="round" />
              <circle cx="100" cy="40" r="22" fill="#84CC16" />
              <circle cx="78" cy="52" r="17" fill="url(#jvLeaf)" />
              <circle cx="122" cy="52" r="17" fill="url(#jvLeaf)" />
              <circle cx="88" cy="30" r="14" fill="url(#jvLeaf)" />
              <circle cx="114" cy="30" r="14" fill="#A3E635" />
              <circle cx="112" cy="44" r="5" fill="#fff" /><circle cx="112" cy="44" r="2" fill="#FBBF24" />
            }
            @default {
              <path d="M96 90 L96 58 Q100 52 104 58 L104 90 Z" fill="#92400E" />
              <circle cx="100" cy="36" r="30" fill="#65A30D" />
              <circle cx="70" cy="50" r="24" fill="#84CC16" />
              <circle cx="130" cy="50" r="24" fill="#84CC16" />
              <circle cx="84" cy="22" r="20" fill="url(#jvLeaf)" />
              <circle cx="118" cy="22" r="20" fill="url(#jvLeaf)" />
              <circle cx="100" cy="46" r="18" fill="#A3E635" />
              <circle cx="74" cy="44" r="4.5" fill="#fff" /><circle cx="74" cy="44" r="1.8" fill="#FBBF24" />
              <circle cx="122" cy="28" r="4.5" fill="#fff" /><circle cx="122" cy="28" r="1.8" fill="#FBBF24" />
              <circle cx="96" cy="16" r="4.5" fill="#fff" /><circle cx="96" cy="16" r="1.8" fill="#FBBF24" />
              <circle cx="132" cy="56" r="6" fill="#EF4444" />
            }
          }
          @if (season() === 'nowruz') {
            <circle cx="84" cy="70" r="5" fill="#FBCFE8" /><circle cx="118" cy="66" r="5" fill="#FBCFE8" />
          }
        </g>

        <!-- arms -->
        @if (m() === 'celebrate') {
          <ellipse cx="44" cy="96" rx="9" ry="14" fill="#14B8A6" transform="rotate(-30 44 96)" />
          <ellipse cx="156" cy="96" rx="9" ry="14" fill="#14B8A6" transform="rotate(30 156 96)" />
        } @else if (m() === 'encourage') {
          <ellipse cx="46" cy="140" rx="9" ry="13" fill="#14B8A6" transform="rotate(20 46 140)" />
          <ellipse cx="158" cy="104" rx="9" ry="14" fill="#14B8A6" transform="rotate(35 158 104)" class="av-wave" />
        } @else {
          <ellipse cx="46" cy="140" rx="9" ry="13" fill="#14B8A6" transform="rotate(20 46 140)" />
          <ellipse cx="154" cy="140" rx="9" ry="13" fill="#14B8A6" transform="rotate(-20 154 140)" />
        }

        <!-- body -->
        <ellipse cx="100" cy="132" rx="58" ry="52" fill="url(#jvBody)" />
        <ellipse cx="78" cy="104" rx="18" ry="10" fill="#fff" opacity=".35" transform="rotate(-25 78 104)" />
        <ellipse cx="82" cy="182" rx="12" ry="6" fill="#0F766E" />
        <ellipse cx="118" cy="182" rx="12" ry="6" fill="#0F766E" />

        <!-- face -->
        @if (m() === 'sleepy' || m() === 'celebrate') {
          <path d="M72 128 q8 -8 16 0" stroke="#062523" stroke-width="4" fill="none" stroke-linecap="round" />
          <path d="M112 128 q8 -8 16 0" stroke="#062523" stroke-width="4" fill="none" stroke-linecap="round" />
        } @else {
          <g class="av-blink" style="transform-origin: 100px 126px">
            <ellipse cx="80" cy="126" rx="7.5" ry="9.5" fill="#062523" />
            <ellipse cx="120" cy="126" rx="7.5" ry="9.5" fill="#062523" />
            <circle cx="77.5" cy="122" r="2.8" fill="#fff" />
            <circle cx="117.5" cy="122" r="2.8" fill="#fff" />
          </g>
        }
        @if (m() === 'focus') {
          <path d="M70 112 l18 4 M130 112 l-18 4" stroke="#062523" stroke-width="3" stroke-linecap="round" />
        }
        <ellipse cx="66" cy="142" rx="9" ry="5.5" fill="#F9A8D4" opacity=".55" />
        <ellipse cx="134" cy="142" rx="9" ry="5.5" fill="#F9A8D4" opacity=".55" />
        <path [attr.d]="mouth()" stroke="#062523" stroke-width="3.5" fill="none" stroke-linecap="round" />
        @if (m() === 'celebrate' || m() === 'happy') {
          <path d="M92 146 q8 8 16 0 z" fill="#FB7185" opacity=".8" />
        }

        <!-- accessories -->
        @if (m() === 'sleepy') {
          <path d="M58 100 Q100 40 142 100 Q100 88 58 100 Z" fill="#1E3A8A" />
          <path d="M142 100 Q160 96 164 116" stroke="#1E3A8A" stroke-width="7" fill="none" stroke-linecap="round" />
          <circle cx="166" cy="120" r="7" fill="#E0E7FF" />
          <g class="av-zz" fill="#93C5FD"><circle cx="160" cy="70" r="4" /><circle cx="172" cy="56" r="5.5" /><circle cx="186" cy="38" r="7" /></g>
        }
        @if (m() === 'focus') {
          <circle cx="100" cy="168" r="13" fill="#F0FDFA" stroke="#0F766E" stroke-width="3" />
          <path d="M100 160 v8 l5 4" stroke="#0F766E" stroke-width="3" fill="none" stroke-linecap="round" />
        }
        @if (season() === 'yalda' && m() !== 'sleepy') {
          <path d="M60 158 q40 18 80 0 l-4 10 q-36 14 -72 0 z" fill="#9F1239" />
          <circle cx="152" cy="150" r="12" fill="#BE123C" /><path d="M148 140 l4 -5 l4 5" fill="#9F1239" />
        }
        @if (season() === 'winter' && m() !== 'sleepy') {
          <path d="M60 158 q40 18 80 0 l-4 10 q-36 14 -72 0 z" fill="#E0F2FE" />
        }
        @if (stage() >= 3 && m() === 'happy') {
          <path d="M100 166 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 z" fill="#FBBF24" />
        }
      </g>

      @if (m() === 'celebrate') {
        <g class="av-confetti">
          <circle cx="30" cy="40" r="5" fill="#A3E635" /><circle cx="170" cy="30" r="5" fill="#FBBF24" />
          <rect x="150" y="70" width="9" height="9" rx="2" fill="#60A5FA" transform="rotate(20 154 74)" />
          <rect x="40" y="80" width="8" height="8" rx="2" fill="#F472B6" transform="rotate(-15 44 84)" />
          <circle cx="60" cy="20" r="4" fill="#2DD4BF" /><circle cx="140" cy="12" r="4" fill="#F472B6" />
        </g>
      }
    </svg>
  `,
})
export class JavanehComponent {
  readonly stage = input(1);
  readonly mood = input<JavanehMood>('idle');
  readonly size = input(120);
  readonly autoTime = input(true);

  private hour = new Date().getHours();
  readonly isNight = computed(() => this.autoTime() && (this.hour >= 23 || this.hour < 6));
  readonly isMorning = computed(() => this.autoTime() && this.hour >= 6 && this.hour < 10);
  readonly m = computed<JavanehMood>(() => (this.mood() === 'idle' && this.isNight() ? 'sleepy' : this.mood()));
  readonly stageName = computed(() => ['دانه', 'جوانه', 'نهال', 'درختچه', 'درخت'][this.stage()] ?? '');

  readonly season = computed(() => {
    const j = jalaliOfKey(todayKey());
    if (j.jm === 1 && j.jd <= 13) return 'nowruz';
    if (j.jm === 9 && j.jd >= 28) return 'yalda';
    if (j.jm >= 10 && j.jm <= 11) return 'winter';
    return '';
  });

  readonly mouth = computed(() => {
    switch (this.m()) {
      case 'celebrate':
      case 'happy':
        return 'M88 144 q12 12 24 0';
      case 'focus':
        return 'M92 148 h16';
      case 'encourage':
        return 'M90 146 q10 7 20 0';
      case 'sleepy':
        return 'M95 148 q5 3 10 0';
      default:
        return 'M90 145 q10 9 20 0';
    }
  });
}
