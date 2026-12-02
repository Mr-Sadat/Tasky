import { Injectable, inject, signal } from '@angular/core';
import { Store } from './store.service';
import { dbAll, dbDel, dbSet } from './db';

export type FolderKind = 'backup' | 'report';

export const FOLDER_NAMES: Record<FolderKind, string> = { backup: 'Tasky', report: 'Tasky Reports' };

type DirHandle = FileSystemDirectoryHandle & {
  queryPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
};
type PickerWindow = Window & { showDirectoryPicker?: (o?: { id?: string; mode?: 'readwrite'; startIn?: string }) => Promise<DirHandle> };

export type SaveResult = 'folder' | 'shared' | 'downloaded' | 'cancelled';

/** Asks (once) how saving into the dedicated folder works on this phone. Rendered by the app shell. */
@Injectable({ providedIn: 'root' })
export class FolderGuide {
  readonly open = signal<{ kind: FolderKind; picker: boolean } | null>(null);
  private resolve: ((ok: boolean) => void) | null = null;

  ask(kind: FolderKind, picker: boolean): Promise<boolean> {
    this.open.set({ kind, picker });
    return new Promise((r) => (this.resolve = r));
  }

  answer(ok: boolean): void {
    this.open.set(null);
    this.resolve?.(ok);
    this.resolve = null;
  }
}

/**
 * Saves exported files where they belong:
 * - Where the browser can write to folders (Chrome on Android, desktop): the user picks a place once,
 *   Tasky creates/uses the "Tasky" or "Tasky Reports" folder there and saves straight into it afterwards.
 * - Elsewhere (iPhone): the share sheet → «ذخیره در فایل‌ها», with a one-time guide to make the folder.
 *   iOS usually offers the last folder used next time. Falls back to a plain download.
 */
@Injectable({ providedIn: 'root' })
export class FileSaver {
  private store = inject(Store);
  private guide = inject(FolderGuide);

  readonly canPickFolder = typeof window !== 'undefined' && 'showDirectoryPicker' in window && window.self === window.top;

  async folderName(kind: FolderKind): Promise<string | null> {
    const h = await this.handle(kind);
    return h ? h.name : null;
  }

  async forgetFolder(kind: FolderKind): Promise<void> {
    await dbDel('dir:' + kind);
  }

  private async handle(kind: FolderKind): Promise<DirHandle | null> {
    try {
      return ((await dbAll())['dir:' + kind] as DirHandle | undefined) ?? null;
    } catch {
      return null;
    }
  }

  /** Writes silently into the remembered folder, only if permission is still granted (no prompt). */
  async saveQuietly(file: File, kind: FolderKind): Promise<boolean> {
    if (!this.canPickFolder) return false;
    const h = await this.handle(kind);
    if (!h) return false;
    try {
      if ((await h.queryPermission?.({ mode: 'readwrite' })) !== 'granted') return false;
      await this.write(h, file);
      return true;
    } catch {
      return false;
    }
  }

  /** Must be called from a tap (share sheets and folder pickers need a user gesture). */
  async save(file: File, kind: FolderKind): Promise<SaveResult> {
    if (this.canPickFolder) {
      const r = await this.saveToFolder(file, kind);
      if (r) return r;
    }
    return this.shareOrDownload(file, kind);
  }

  private async saveToFolder(file: File, kind: FolderKind): Promise<SaveResult | null> {
    let h = await this.handle(kind);
    try {
      if (h) {
        let p = await h.queryPermission?.({ mode: 'readwrite' });
        if (p !== 'granted') p = await h.requestPermission?.({ mode: 'readwrite' });
        if (p !== 'granted') h = null;
      }
      if (!h) {
        if (!(await this.guide.ask(kind, true))) return 'cancelled';
        const picked = await (window as PickerWindow).showDirectoryPicker!({ id: 'tasky-' + kind, mode: 'readwrite', startIn: 'documents' });
        const want = FOLDER_NAMES[kind];
        h = (picked.name === want ? picked : await picked.getDirectoryHandle(want, { create: true })) as DirHandle;
        await dbSet('dir:' + kind, h);
      }
      await this.write(h, file);
      return 'folder';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      console.warn('folder save failed, using share sheet', e);
      return null;
    }
  }

  private async write(h: DirHandle, file: File): Promise<void> {
    const fh = await h.getFileHandle(file.name, { create: true });
    const w = await fh.createWritable();
    await w.write(file);
    await w.close();
  }

  private async shareOrDownload(file: File, kind: FolderKind): Promise<SaveResult> {
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      if (!this.store.settings().folderGuideDismissed) {
        if (!(await this.guide.ask(kind, false))) return 'cancelled';
      }
      try {
        await navigator.share({ files: [file], title: file.name });
        return 'shared';
      } catch (e) {
        if ((e as Error).name === 'AbortError') return 'cancelled';
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return 'downloaded';
  }
}
