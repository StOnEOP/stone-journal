/**
 * A tiny key-value store on IndexedDB, used as the database in local mode.
 * IndexedDB is per origin: the same browser at the same address sees the same data.
 */

const DB_NAME = 'pq-journal';
const STORE = 'kv';

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open browser storage'));
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result as T);
    tx.onerror = () => reject(tx.error ?? new Error('Browser storage error'));
  }));
}

export function kvGet<T>(key: string): Promise<T | null> {
  return run<T | undefined>('readonly', (s) => s.get(key)).then((v) => v ?? null);
}

let persistAsked = false;

export async function kvSet(key: string, value: unknown): Promise<void> {
  await run('readwrite', (s) => s.put(value, key));
  // Ask once for persistent storage so the browser doesn't evict it under pressure.
  if (!persistAsked) {
    persistAsked = true;
    navigator.storage?.persist?.().catch(() => undefined);
  }
}
