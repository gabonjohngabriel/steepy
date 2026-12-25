const DB_NAME = 'steep_and_pause_modules';
const STORE = 'pdfs';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open module storage.'));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = run(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Module storage failed.'));
    });
  } finally {
    db.close();
  }
}

export async function saveModuleBlob(id: string, blob: Blob): Promise<void> {
  await withStore('readwrite', (s) => s.put(blob, id));
}

export async function loadModuleBlob(id: string): Promise<Blob | null> {
  const value = await withStore<Blob | undefined>('readonly', (s) => s.get(id));
  return value ?? null;
}

export async function deleteModuleBlob(id: string): Promise<void> {
  await withStore('readwrite', (s) => s.delete(id));
}
