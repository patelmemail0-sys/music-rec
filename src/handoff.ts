/** A file dropped on the landing page is handed to the analysis window through IndexedDB (same origin, no upload). */
const DB = 'music-rec', STORE = 'handoff', KEY = 'file';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Takes the handed-over file, if any, and clears it so a reload does not re-run it. */
export async function takeHandoff(): Promise<File | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await open();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const get = store.get(KEY);
    get.onsuccess = () => {
      const f = get.result instanceof Blob ? (get.result as File) : null;
      if (f) store.delete(KEY);
      resolve(f);
    };
    get.onerror = () => resolve(null);
    tx.oncomplete = () => db.close();
  });
}
