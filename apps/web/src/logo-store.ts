/** The user's logo stays in this browser (IndexedDB). It is never sent anywhere. */

const DB = 'cmw';
const STORE = 'files';
const KEY = 'logo';

export interface SavedLogo { svg: string; name: string }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export const loadLogo = () => run<SavedLogo | undefined>('readonly', (s) => s.get(KEY)).catch(() => undefined);
export const saveLogo = (logo: SavedLogo) => run<IDBValidKey>('readwrite', (s) => s.put(logo, KEY));
export const deleteLogo = () => run<undefined>('readwrite', (s) => s.delete(KEY));
