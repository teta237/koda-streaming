import { MediaItem } from '../types';

const DB_NAME = 'koda_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'catalog_store';
const CATALOG_KEY = 'full_catalog';

function openCatalogDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function loadCatalogFromIndexedDb(): Promise<MediaItem[]> {
  try {
    const db = await openCatalogDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(CATALOG_KEY);
      req.onsuccess = () => {
        const val = req.result;
        resolve(Array.isArray(val) ? val : []);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveCatalogToIndexedDb(items: MediaItem[]): Promise<void> {
  if (!Array.isArray(items) || items.length === 0) return;
  try {
    const db = await openCatalogDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(items, CATALOG_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore storage errors
  }
}

export async function upsertItemInIndexedDb(hydratedItem: MediaItem): Promise<void> {
  if (!hydratedItem || !hydratedItem.id) return;
  try {
    const existing = await loadCatalogFromIndexedDb();
    const idx = existing.findIndex((m) => m.id === hydratedItem.id);
    if (idx !== -1) {
      existing[idx] = { ...existing[idx], ...hydratedItem };
    } else {
      existing.unshift(hydratedItem);
    }
    await saveCatalogToIndexedDb(existing);
  } catch {
    // ignore
  }
}
