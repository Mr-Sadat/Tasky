import { Injectable, inject, signal } from '@angular/core';
import { Store } from './store.service';
import { LetterContent, letterSeed, openLetter, tryUnlock } from './letter';
import { Gender, JalaliDate } from './models';
import { LetterService } from '../shared/letter.component';
import { LetterMusic } from './letter-music';

/** The one-time personal letter: unlock check, first showing, and re-reading from Profile. */
@Injectable({ providedIn: 'root' })
export class PersonalLetter {
  private store = inject(Store);
  private view = inject(LetterService);
  private music = inject(LetterMusic);
  /** Set once this profile has unlocked the letter (drives the Profile entry). */
  readonly content = signal<LetterContent | null>(null);

  async init(): Promise<void> {
    const k = this.store.settings().letter?.k;
    if (k) this.content.set(await openLetter(k));
  }

  private checked = new Map<string, Promise<{ key: string; letter: LetterContent } | null>>();
  private matched: string | null = null;

  /**
   * Checks the details while they are being typed (in memory only), so a tap on «ادامه» can start
   * the music right away — but only for the profile that opens the letter; nobody else hears anything.
   */
  precheck(name: string, birth: JalaliDate | undefined, gender: Gender | null | undefined): void {
    if (this.store.settings().letter || !name.trim() || !birth || !gender) return;
    const seed = letterSeed(name, birth, gender);
    if (this.checked.has(seed)) return;
    const pr = tryUnlock(name, birth, gender);
    this.checked.set(seed, pr);
    pr.then((r) => {
      if (r) {
        this.matched = seed;
        this.music.prepare(r.key);
      }
    });
  }

  /** True when these exact details already proved to open the letter. */
  isMatch(name: string, birth: JalaliDate | undefined, gender: Gender | null | undefined): boolean {
    return !!birth && !!gender && this.matched === letterSeed(name, birth, gender);
  }

  /** Shows the letter if this profile opens it and it hasn't been shown yet. */
  async maybeShow(duringSetup = false): Promise<boolean> {
    if (this.store.settings().letter) return false;
    const p = this.store.profile();
    if (!p) return false;
    const seed = p.birth ? letterSeed(p.name, p.birth, p.gender) : '';
    const r = await (this.checked.get(seed) ?? tryUnlock(p.name, p.birth, p.gender));
    if (!r) return false;
    this.store.patchSettings({ letter: { k: r.key, seenAt: new Date().toISOString() } });
    this.content.set(r.letter);
    this.music.prepare(r.key);
    if (duringSetup) this.music.start(); // already playing if «ادامه» started it; else the envelope tap will
    await this.view.show(r.letter, p.name, false, duringSetup);
    return true;
  }

  reread(): void {
    const c = this.content();
    const k = this.store.settings().letter?.k;
    if (!c) return;
    if (k) this.music.prepare(k);
    this.view.show(c, this.store.profile()?.name ?? '', true);
  }
}

