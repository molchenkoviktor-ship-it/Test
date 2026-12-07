import { AuditRecord } from '../types/audit';

const DB_NAME = 'retail_audit_idb';
const DB_VERSION = 1;
const STORE_NAME = 'audits';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported in current environment'));
    }

    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        console.warn('IndexedDB open blocked');
      };
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * Save all audits to IndexedDB (asynchronous, with high capacity for photos and documents)
 */
export async function saveAuditsToIndexedDB(audits: AuditRecord[]): Promise<void> {
  if (!audits || !Array.isArray(audits) || audits.length === 0) return;

  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      // Upsert records
      audits.forEach((audit) => {
        if (audit && audit.id) {
          store.put(audit);
        }
      });

      transaction.oncomplete = () => {
        resolve();
      };
      transaction.onerror = () => {
        reject(transaction.error);
      };
    });
  } catch (err) {
    console.warn('IndexedDB background write notice:', err);
  }
}

/**
 * Load all audits from IndexedDB
 */
export async function loadAuditsFromIndexedDB(): Promise<AuditRecord[]> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const records = request.result || [];
        resolve(records);
      };
      request.onerror = () => {
        reject(request.error);
      };
    });
  } catch (err) {
    console.warn('IndexedDB read notice:', err);
    return [];
  }
}

/**
 * Remove specific audits from IndexedDB by id
 */
export async function deleteAuditsFromIndexedDB(auditIds: string[]): Promise<void> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      auditIds.forEach((id) => {
        store.delete(id);
      });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch (err) {
    console.warn('IndexedDB delete notice:', err);
  }
}
