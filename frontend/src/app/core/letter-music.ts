import { Injectable, signal } from '@angular/core';
import { openBinary } from './letter';

/** Sealed with the letter's key; only the profile that opens the letter can play it. Not precached. */
const MUSIC_URL = 'data/letter-music.bin';

/** 0.1 s of silence, used to unlock the audio element inside a tap while the real track is still decrypting. */
function silentWavUrl(): string {
  const n = 800;
  const b = new Uint8Array(44 + n);
  const v = new DataView(b.buffer);
  const w = (o: number, s: string) => [...s].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}

/** Background music for the letter: starts on the tap that opens it, keeps playing across screens, fades out on request. */
@Injectable({ providedIn: 'root' })
export class LetterMusic {
  private audio: HTMLAudioElement | null = null;
  private trackUrl: string | null = null;
  private loading: Promise<string | null> | null = null;
  private wanted = false;
  private fadeTimer: ReturnType<typeof setInterval> | null = null;
  readonly playing = signal(false);
  readonly muted = signal(false);

  /** Starts downloading and decrypting (no sound yet). */
  prepare(keyHex: string): void {
    if (this.loading) return;
    this.loading = (async () => {
      try {
        const r = await fetch(MUSIC_URL);
        if (!r.ok) return null;
        const plain = await openBinary(keyHex, await r.arrayBuffer());
        if (!plain) return null;
        this.trackUrl = URL.createObjectURL(new Blob([plain], { type: 'audio/mpeg' }));
        if (this.wanted) this.playTrack();
        return this.trackUrl;
      } catch {
        return null;
      }
    })();
  }

  private el(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.loop = true;
      this.audio.preload = 'auto';
      this.audio.onplaying = () => this.playing.set(true);
      this.audio.onpause = () => this.playing.set(false);
    }
    return this.audio;
  }

  private playTrack(): void {
    const a = this.el();
    if (!this.trackUrl || !this.wanted) return;
    if (a.src !== this.trackUrl) a.src = this.trackUrl;
    a.volume = 1;
    a.muted = this.muted();
    a.play().catch(() => this.playing.set(false));
  }

  /** Call from a tap handler (iPhone only allows sound that starts from a tap). */
  start(): void {
    this.cancelFade();
    this.wanted = true;
    const a = this.el();
    if (this.trackUrl && !a.paused && a.src === this.trackUrl) return; // already playing
    if (this.trackUrl) {
      this.playTrack();
    } else {
      // unlock this element now; the track takes over as soon as it is decrypted
      a.src = silentWavUrl();
      a.loop = false;
      a.play().then(() => (a.loop = true), () => undefined);
    }
  }

  toggleMute(): void {
    this.muted.set(!this.muted());
    if (this.audio) this.audio.muted = this.muted();
  }

  /** Fades out (where the phone allows changing volume) and stops. */
  stop(fadeMs = 2500): void {
    this.wanted = false;
    const a = this.audio;
    if (!a || a.paused) return;
    this.cancelFade();
    if (fadeMs <= 0) {
      a.pause();
      a.currentTime = 0;
      return;
    }
    const steps = 25;
    let i = 0;
    const from = a.volume;
    this.fadeTimer = setInterval(() => {
      i++;
      try {
        a.volume = Math.max(0, from * (1 - i / steps));
      } catch {
        /* read-only on iOS */
      }
      if (i >= steps) {
        this.cancelFade();
        a.pause();
        a.currentTime = 0;
        try {
          a.volume = 1;
        } catch {
          /* read-only */
        }
      }
    }, fadeMs / steps);
  }

  private cancelFade(): void {
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    this.fadeTimer = null;
  }
}
