const DB_NAME = "folio-notepad";
const STORE = "notes";
const KEY = "scratch";
const DELIVERED_KEY = "delivered-clips";
const DELIVERED_LIMIT = 1000;

export type StoredNote = { markdown: string; updatedAt: number };

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = action(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request.result as T);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export function readNote(): Promise<StoredNote | undefined> {
  return run<StoredNote | undefined>("readonly", (store) => store.get(KEY));
}

export function writeNote(
  note: StoredNote,
  deliveredIds?: string[],
): Promise<void> {
  return run<void>("readwrite", (store) => {
    if (deliveredIds) {
      store.put(deliveredIds.slice(-DELIVERED_LIMIT), DELIVERED_KEY);
    }
    return store.put(note, KEY);
  });
}

export async function readDelivered(): Promise<Set<string>> {
  const ids = await run<unknown>("readonly", (store) =>
    store.get(DELIVERED_KEY),
  );
  return new Set(
    Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === "string")
      : [],
  );
}

export function requestPersistence() {
  void navigator.storage?.persist?.().catch(() => undefined);
}
