import { Injectable, inject, signal } from '@angular/core';
import { Store } from './store.service';
import { LetterContent, openLetter, tryUnlock } from './letter';
import { LetterService } from '../shared/letter.component';

/** The one-time personal letter: unlock check, first showing, and re-reading from Profile. */
@Injectable({ providedIn: 'root' })
export class PersonalLetter {
  private store = inject(Store);
  private view = inject(LetterService);
  /** Set once this profile has unlocked the letter (drives the Profile entry). */
  readonly content = signal<LetterContent | null>(null);

  async init(): Promise<void> {
    const k = this.store.settings().letter?.k;
    if (k) this.content.set(await openLetter(k));
  }

  /** Shows the letter if this profile opens it and it hasn't been shown yet. */
  async maybeShow(): Promise<boolean> {
    if (this.store.settings().letter) return false;
    const p = this.store.profile();
    if (!p) return false;
    const r = await tryUnlock(p.name, p.birth, p.gender);
    if (!r) return false;
    this.store.patchSettings({ letter: { k: r.key, seenAt: new Date().toISOString() } });
    this.content.set(r.letter);
    await this.view.show(r.letter, p.name);
    return true;
  }

  reread(): void {
    const c = this.content();
    if (c) this.view.show(c, this.store.profile()?.name ?? '', true);
  }
}
