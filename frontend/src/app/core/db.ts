/** Minimal key-value store on IndexedDB, with a localStorage fallback. */
const DB_NAME = 'tasky';
const STORE = 'kv';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        if (!db) return resolve(undefined);
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export async function dbAll(): Promise<Record<string, unknown>> {
  const db = await open();
  const out: Record<string, unknown> = {};
  if (!db) {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith('tasky:')) {
        try {
          out[k.slice(6)] = JSON.parse(localStorage.getItem(k)!);
        } catch {
          /* ignore broken entry */
        }
      }
    }
    return out;
  }
  const keys = ((await tx('readonly', (s) => s.getAllKeys())) ?? []) as string[];
  const vals = ((await tx('readonly', (s) => s.getAll())) ?? []) as unknown[];
  keys.forEach((k, i) => (out[k] = vals[i]));
  return out;
}

export async function dbSet(key: string, value: unknown): Promise<void> {
  const db = await open();
  // Structured clone needs plain data; signals may hold frozen/proxied objects.
  const plain = JSON.parse(JSON.stringify(value ?? null));
  if (!db) {
    localStorage.setItem('tasky:' + key, JSON.stringify(plain));
    return;
  }
  await tx('readwrite', (s) => s.put(plain, key));
}

export async function dbDel(key: string): Promise<void> {
  const db = await open();
  if (!db) {
    localStorage.removeItem('tasky:' + key);
    return;
  }
  await tx('readwrite', (s) => s.delete(key));
}

/** Commit related values together before publishing the change in the UI. */
export async function dbSetMany(values: Record<string, unknown>): Promise<void> {
  const entries = Object.entries(values).map(([key, value]) => [key, JSON.stringify(value)] as const);
  const db = await open();
  if (!db) {
    const written: [string, string | null][] = [];
    try {
      for (const [key, value] of entries) {
        const storageKey = 'tasky:' + key;
        const previous = localStorage.getItem(storageKey);
        localStorage.setItem(storageKey, value);
        written.push([storageKey, previous]);
      }
    } catch (error) {
      for (const [key, previous] of written.reverse()) {
        if (previous === null) localStorage.removeItem(key);
        else localStorage.setItem(key, previous);
      }
      throw error;
    }
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    const store = transaction.objectStore(STORE);
    for (const [key, value] of entries) store.put(JSON.parse(value), key);
  });
}

export async function dbClear(): Promise<void> {
  const db = await open();
  if (!db) {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('tasky:'))
      .forEach((k) => localStorage.removeItem(k));
    return;
  }
  await tx('readwrite', (s) => s.clear());
}

/** Ask the browser not to evict our data (granted to Home Screen apps on iOS). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch {
    /* not supported */
  }
  return false;
}
