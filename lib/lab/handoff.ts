// lib/lab/handoff.ts
// Carries a photo between pages WITHOUT uploading it: the file is parked in the
// browser's own IndexedDB and picked up (once) by the next page.
//
//   "lab"        homepage dropzone  -> /photo-lab
//   "restore"    Photo Lab          -> sign-up -> dashboard uploader
//
// IndexedDB is per-origin and per-browser. If it is unavailable (private mode,
// quota) every call resolves quietly and the visitor just picks the file again.

const DB_NAME = "phixl-handoff";
const STORE = "files";

export type HandoffSlot = "lab" | "restore";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function stashFile(slot: HandoffSlot, file: File): Promise<boolean> {
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ blob: file, name: file.name, type: file.type, at: Date.now() }, slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

/** Returns the stashed file once, then deletes it. Entries expire after 2 hours. */
export async function takeFile(slot: HandoffSlot): Promise<File | null> {
  try {
    const db = await open();
    const record = await new Promise<{ blob: Blob; name: string; type: string; at: number } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        const get = store.get(slot);
        get.onsuccess = () => {
          store.delete(slot);
          resolve(get.result);
        };
        get.onerror = () => reject(get.error);
      },
    );
    db.close();
    if (!record || Date.now() - record.at > 2 * 60 * 60 * 1000) return null;
    return new File([record.blob], record.name, { type: record.type });
  } catch {
    return null;
  }
}
