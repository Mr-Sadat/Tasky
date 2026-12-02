import { Injectable, computed, inject, signal } from '@angular/core';
import { Store } from './store.service';
import { APP_VERSION, BUILD_SHA, Release, compareVersions, pendingReleases } from './version';
import { Snapshot, autoSnapshot, exportDue } from './logic';
import { BackupService } from './services';

// =====================================================================
// App updates: a new build installs in the background; the user decides when to switch.
// =====================================================================

export interface UpdateInfo {
  version: string;
  build: string;
  releases: Release[];
  dataRisk: boolean;
}

@Injectable({ providedIn: 'root' })
export class UpdateService {
  readonly available = signal<UpdateInfo | null>(null);
  readonly dismissed = signal(false);
  private reg: ServiceWorkerRegistration | null = null;
  private applying = false;

  start(): void {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (this.applying) location.reload();
    });
    navigator.serviceWorker
      .register('sw.js')
      .then((reg) => {
        this.reg = reg;
        if (reg.waiting && navigator.serviceWorker.controller) this.check();
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w?.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) this.check();
          });
        });
      })
      .catch((e) => console.warn('SW', e));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.reg?.update().catch(() => null);
    });
    setInterval(() => this.reg?.update().catch(() => null), 30 * 60000);
  }

  /** Reads version.json of the newly installed build. */
  async check(): Promise<void> {
    try {
      const res = await fetch('version.json', { cache: 'no-store' });
      if (!res.ok) return;
      const v = (await res.json()) as { version?: string; build?: string; releases?: Release[] };
      if (!v.version) return;
      const newer = compareVersions(v.version, APP_VERSION) > 0;
      const rebuilt = v.version === APP_VERSION && !!v.build && v.build !== BUILD_SHA && !BUILD_SHA.startsWith('__');
      if (!newer && !rebuilt) return;
      const p = pendingReleases(APP_VERSION, v.releases ?? []);
      this.available.set({ version: v.version, build: v.build ?? '', releases: p.releases, dataRisk: p.dataRisk });
      this.dismissed.set(false);
    } catch {
      /* offline */
    }
  }

  /** Switches to the waiting build (the page reloads when the new service worker takes over). */
  apply(): void {
    this.applying = true;
    const w = this.reg?.waiting;
    if (w) w.postMessage({ type: 'SKIP_WAITING' });
    else location.reload();
    // Fallback if controllerchange never fires (e.g. no SW support quirks).
    setTimeout(() => location.reload(), 4000);
  }
}

// =====================================================================
// Automatic backups
//
// iOS/iPadOS web apps cannot write files to a folder without the user's tap (no File System
// Access API; downloads need a gesture). So "automatic" works in two layers:
//   1. Snapshots kept inside the app (IndexedDB), every N days, only when data changed (last 5).
//   2. A reminder when an exported file is due; one tap opens the share sheet, where the user
//      saves it to Files -> "Tasky" (iOS remembers the last folder).
// =====================================================================

@Injectable({ providedIn: 'root' })
export class AutoBackupService {
  private store = inject(Store);
  private backup = inject(BackupService);
  readonly list = signal<Snapshot[]>([]);
  readonly failed = signal(false);
  private tick = signal(0);

  readonly exportDue = computed(() => {
    this.tick();
    const s = this.store.settings();
    if (!this.store.profile()?.onboarded) return false;
    return exportDue(s.autoBackupDays, s.lastBackupAt, s.lastExportHash, this.store.dataHash(), this.store.now(), this.store.profile()?.createdAt);
  });

  async start(): Promise<void> {
    this.list.set(await this.store.snapshots());
    this.failed.set(!!this.store.settings().backupFailedAt);
    await this.run();
    // Re-check regularly and when the app goes to the background (a good moment to save).
    setInterval(() => this.run(), 10 * 60000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.run();
    });
  }

  /** Takes a snapshot if one is due (or `force`) and the data changed. */
  async run(force = false): Promise<boolean> {
    const s = this.store.settings();
    if (!this.store.profile()?.onboarded) return false;
    const hash = this.store.dataHash();
    const next = autoSnapshot(this.list(), this.store.exportData(), hash, APP_VERSION, new Date(), s.autoBackupDays, s.lastSnapshotAt, force);
    if (!next) {
      if (!force && s.autoBackupDays > 0) this.tick.update((x) => x + 1);
      return false;
    }
    try {
      await this.store.saveSnapshots(next);
      this.list.set(next);
      this.failed.set(false);
      this.store.patchSettings({ lastSnapshotAt: next[0].at, lastSnapshotHash: hash, backupFailedAt: undefined });
      // Where the phone allows it (Android/Chrome with a chosen folder), also write the file into "Tasky".
      if (this.exportDue()) await this.backup.saveQuietly();
      return true;
    } catch (e) {
      console.error('auto backup failed', e);
      this.failed.set(true);
      this.store.patchSettings({ backupFailedAt: new Date().toISOString() });
      return false;
    }
  }

  async restore(s: Snapshot): Promise<void> {
    await this.store.importData(s.data);
    location.hash = '#/';
    location.reload();
  }
}
