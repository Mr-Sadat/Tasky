import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Phase } from '../core/models';

export type MahgolMoment = 'none' | 'checkin' | 'thanks';

/**
 * ماه‌گل — Period Mode mascot. A moon-flower whose pose and props follow the cycle phase.
 */
@Component({
  selector: 'tk-mahgol',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 200 200" role="img"
         [attr.aria-label]="'ماه‌گل، ' + label()" class="av">
      <defs>
        <radialGradient id="mgFace" cx="40%" cy="35%" r="70%">
          <stop offset="0" stop-color="#FFE4CC" />
          <stop offset="1" stop-color="#FB9A6A" />
        </radialGradient>
        <radialGradient id="mgPetal" cx="50%" cy="20%" r="90%">
          <stop offset="0" stop-color="#FECDD3" />
          <stop offset=".6" stop-color="#FDA4AF" />
          <stop offset="1" stop-color="#E11D48" />
        </radialGradient>
        <radialGradient id="mgGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0" [attr.stop-color]="glow()" stop-opacity=".75" />
          <stop offset="1" [attr.stop-color]="glow()" stop-opacity="0" />
        </radialGradient>
      </defs>

      <circle cx="100" cy="98" [attr.r]="phase() === 'ovulation' ? 98 : 86" fill="url(#mgGlow)" class="av-pulse" />
      <ellipse cx="100" cy="190" rx="46" ry="6" fill="#000" opacity=".12" />

      <g class="av-breathe" style="transform-origin: 100px 100px">
        <!-- petals -->
        <g [attr.transform]="petalTransform()" style="transform-origin: 100px 100px">
          @for (a of angles; track a) {
            <ellipse cx="100" cy="46" rx="25" ry="34" fill="url(#mgPetal)" [attr.transform]="'rotate(' + a + ' 100 100)'" />
          }
        </g>

        <!-- crescent moon -->
        <g class="av-float">
          <path d="M100 2 a14 14 0 1 0 14 18 a11 11 0 1 1 -14 -18 z" [attr.fill]="phase() === 'ovulation' ? '#FCD34D' : '#FDE68A'" />
        </g>

        <!-- arms -->
        @switch (phase()) {
          @case ('follicular') {
            <ellipse cx="50" cy="92" rx="8" ry="15" fill="#FDA4AF" transform="rotate(-35 50 92)" />
            <ellipse cx="150" cy="92" rx="8" ry="15" fill="#FDA4AF" transform="rotate(35 150 92)" />
          }
          @case ('menstruation') {}
          @case ('pms') {}
          @default {
            <ellipse cx="66" cy="146" rx="8" ry="12" fill="#FDA4AF" transform="rotate(30 66 146)" />
            <ellipse cx="134" cy="146" rx="8" ry="12" fill="#FDA4AF" transform="rotate(-30 134 146)" [class.av-wave]="moment() === 'checkin'" />
          }
        }

        <!-- face -->
        <circle cx="100" cy="100" r="42" fill="url(#mgFace)" />
        <ellipse cx="86" cy="84" rx="12" ry="7" fill="#fff" opacity=".35" transform="rotate(-25 86 84)" />

        @if (eyesClosed()) {
          <path d="M80 98 q7 -6 14 0" stroke="#4A1D2C" stroke-width="3.5" fill="none" stroke-linecap="round" />
          <path d="M106 98 q7 -6 14 0" stroke="#4A1D2C" stroke-width="3.5" fill="none" stroke-linecap="round" />
        } @else if (phase() === 'menstruation' || phase() === 'pms') {
          <path d="M80 97 q7 5 14 0" stroke="#4A1D2C" stroke-width="3.5" fill="none" stroke-linecap="round" />
          <path d="M106 97 q7 5 14 0" stroke="#4A1D2C" stroke-width="3.5" fill="none" stroke-linecap="round" />
        } @else {
          <g class="av-blink" style="transform-origin: 100px 97px">
            <ellipse cx="87" cy="97" rx="6" ry="7.5" fill="#4A1D2C" />
            <ellipse cx="113" cy="97" rx="6" ry="7.5" fill="#4A1D2C" />
            <circle cx="85" cy="94" r="2.2" fill="#fff" /><circle cx="111" cy="94" r="2.2" fill="#fff" />
          </g>
        }
        <ellipse cx="76" cy="110" rx="8" ry="5" fill="#FB7185" opacity=".45" />
        <ellipse cx="124" cy="110" rx="8" ry="5" fill="#FB7185" opacity=".45" />
        <path [attr.d]="mouth()" stroke="#4A1D2C" stroke-width="3" fill="none" stroke-linecap="round" />

        <!-- phase props -->
        @switch (phase()) {
          @case ('menstruation') {
            <path d="M40 150 Q100 118 160 150 L156 192 Q100 200 44 192 Z" fill="#FB7185" />
            <path d="M40 150 Q100 118 160 150" stroke="#E11D48" stroke-width="4" fill="none" />
            <path d="M58 168 h84 M54 182 h92" stroke="#FECDD3" stroke-width="3" stroke-dasharray="6 6" />
            <rect x="82" y="138" width="36" height="28" rx="12" fill="#FDBA74" />
            <rect x="94" y="132" width="12" height="8" rx="3" fill="#EA580C" />
          }
          @case ('pms') {
            <path d="M44 132 Q100 112 156 132 L162 176 Q100 158 38 176 Z" fill="#A78BFA" />
            <path d="M58 146 l84 0 M52 160 l96 0" stroke="#C4B5FD" stroke-width="3" stroke-dasharray="3 7" />
            <path d="M80 150 h36 v18 a14 14 0 0 1 -14 14 h-8 a14 14 0 0 1 -14 -14 z" fill="#FFF7ED" />
            <path d="M116 156 a8 8 0 0 1 0 14" stroke="#FFF7ED" stroke-width="4" fill="none" />
            <path d="M88 156 h20" stroke="#F59E0B" stroke-width="4" stroke-linecap="round" />
            <g class="av-steam" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9">
              <path d="M90 142 q-5 -8 0 -16" /><path d="M102 142 q5 -8 0 -16" />
            </g>
          }
          @case ('ovulation') {
            <g class="av-twinkle" fill="#F59E0B">
              <path d="M30 60 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 z" />
              <path d="M168 54 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z" />
              <path d="M160 150 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 z" />
            </g>
          }
          @case ('luteal') {
            <path d="M84 150 q16 10 32 0" stroke="#FDA4AF" stroke-width="10" fill="none" stroke-linecap="round" />
          }
        }
        @if (moment() === 'thanks') {
          <path d="M100 176 l-12 -12 a8 8 0 0 1 12 -10 a8 8 0 0 1 12 10 z" fill="#E11D48" class="av-pulse" />
        }
      </g>
    </svg>
  `,
})
export class MahgolComponent {
  readonly phase = input<Phase>('follicular');
  readonly moment = input<MahgolMoment>('none');
  readonly size = input(120);

  readonly angles = [0, 72, 144, 216, 288];

  readonly label = computed(
    () =>
      ({ menstruation: 'در حال استراحت', follicular: 'پرانرژی', ovulation: 'درخشان', luteal: 'آرام', pms: 'در حال مراقبت از خود' })[
        this.phase()
      ],
  );

  readonly glow = computed(
    () =>
      ({ menstruation: '#FDA4AF', follicular: '#FDBA8C', ovulation: '#FBBF24', luteal: '#FBCFE8', pms: '#C4B5FD' })[this.phase()],
  );

  readonly eyesClosed = computed(() => this.moment() === 'thanks' || this.phase() === 'ovulation');

  readonly petalTransform = computed(() => {
    switch (this.phase()) {
      case 'menstruation':
        return 'translate(0 6) scale(.94)';
      case 'ovulation':
        return 'scale(1.06)';
      case 'pms':
        return 'scale(.97)';
      default:
        return '';
    }
  });

  readonly mouth = computed(() => {
    if (this.moment() === 'checkin') return 'M92 116 q8 6 16 0';
    switch (this.phase()) {
      case 'ovulation':
        return 'M88 113 q12 12 24 0';
      case 'follicular':
        return 'M90 114 q10 9 20 0';
      case 'menstruation':
        return 'M94 117 q6 3 12 0';
      case 'pms':
        return 'M93 117 q7 4 14 0';
      default:
        return 'M92 115 q8 6 16 0';
    }
  });
}
