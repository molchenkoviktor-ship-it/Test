import { AuditRecord, OfflineSyncState } from '../types/audit';
import {
  saveAuditToCloud,
  isQuotaExceededError,
  markQuotaExceeded,
  isFirestoreQuotaExceeded,
} from '../firebase/firebase';
import { loadAuditsFromStorage, saveAuditsToStorage } from './storage';

const OFFLINE_QUEUE_KEY = 'retail_audit_offline_queue_v1';
const LAST_SYNC_KEY = 'retail_audit_last_sync_timestamp_v1';

type SyncListener = (state: OfflineSyncState) => void;
const listeners = new Set<SyncListener>();

const MAX_AUTO_SYNC_FAILURES = 3;
let isSyncingActive = false;
let consecutiveAutoFailCount = 0;
let isOnlineCached = typeof navigator !== 'undefined' ? navigator.onLine : true;

export function resetOfflineAutoRetryCount(): void {
  consecutiveAutoFailCount = 0;
}

/**
 * Get the current list of IDs awaiting cloud sync
 */
export function getPendingQueueIds(): string[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Save pending queue IDs
 */
function savePendingQueueIds(ids: string[]): void {
  try {
    const unique = Array.from(new Set(ids));
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(unique));
  } catch (err) {
    console.warn('Failed to save offline queue IDs:', err);
  }
}

/**
 * Returns current snapshot of offline sync state
 */
export function getOfflineSyncState(): OfflineSyncState {
  const pendingIds = getPendingQueueIds();
  const lastSyncAt = localStorage.getItem(LAST_SYNC_KEY) || null;
  return {
    isOnline: isOnlineCached,
    pendingCount: pendingIds.length,
    isSyncing: isSyncingActive,
    lastSyncAt,
  };
}

/**
 * Notify all subscribed React components of state changes
 */
function notifyListeners() {
  const state = getOfflineSyncState();
  listeners.forEach((listener) => {
    try {
      listener(state);
    } catch (e) {
      console.warn('Error in sync state listener:', e);
    }
  });
}

/**
 * Subscribe to offline/sync status changes
 */
export function subscribeToSyncState(callback: SyncListener): () => void {
  listeners.add(callback);
  callback(getOfflineSyncState());
  return () => {
    listeners.delete(callback);
  };
}

/**
 * Enqueue an audit to be uploaded to Firebase
 */
export function enqueueAuditForSync(audit: AuditRecord): void {
  const pendingIds = getPendingQueueIds();
  if (!pendingIds.includes(audit.id)) {
    pendingIds.push(audit.id);
    savePendingQueueIds(pendingIds);
  }

  // Also ensure the audit in local storage has syncStatus: 'pending'
  try {
    const stored = loadAuditsFromStorage();
    const updated = stored.map((a) => (a.id === audit.id ? { ...a, syncStatus: 'pending' as const } : a));
    if (!updated.some((a) => a.id === audit.id)) {
      updated.unshift({ ...audit, syncStatus: 'pending' as const });
    }
    saveAuditsToStorage(updated);
  } catch (e) {
    console.warn('Failed to flag audit as pending in storage:', e);
  }

  notifyListeners();
}

/**
 * Mark specific audits as successfully synced in local storage
 */
export function markAuditsAsSynced(auditIds: string[]): void {
  const pendingIds = getPendingQueueIds().filter((id) => !auditIds.includes(id));
  savePendingQueueIds(pendingIds);

  const nowIso = new Date().toISOString();
  localStorage.setItem(LAST_SYNC_KEY, nowIso);

  try {
    const stored = loadAuditsFromStorage();
    const updated = stored.map((a) =>
      auditIds.includes(a.id)
        ? { ...a, syncStatus: 'synced' as const, lastSyncedAt: nowIso }
        : a
    );
    saveAuditsToStorage(updated);
  } catch (e) {
    console.warn('Failed to update synced status in storage:', e);
  }

  notifyListeners();
}

/**
 * Execute synchronization of all pending audits with Firebase
 */
export async function syncPendingAuditsNow(
  onProgress?: (synced: number, total: number) => void,
  forceIgnoreQuota = false,
  isAutoTriggered = false
): Promise<{
  success: boolean;
  syncedCount: number;
  totalPending: number;
  errors: string[];
}> {
  if (isSyncingActive) {
    return { success: false, syncedCount: 0, totalPending: getPendingQueueIds().length, errors: ['Синхронізація вже триває'] };
  }

  const pendingIds = getPendingQueueIds();
  if (pendingIds.length === 0) {
    consecutiveAutoFailCount = 0;
    return { success: true, syncedCount: 0, totalPending: 0, errors: [] };
  }

  if (isAutoTriggered && consecutiveAutoFailCount >= MAX_AUTO_SYNC_FAILURES) {
    return {
      success: false,
      syncedCount: 0,
      totalPending: pendingIds.length,
      errors: ['Автоматичні спроби синхронізації призупинено після 3 помилок. Натисніть «Оновити» для ручної перевірки.'],
    };
  }

  if (!isAutoTriggered) {
    consecutiveAutoFailCount = 0;
  }

  if (!forceIgnoreQuota && isFirestoreQuotaExceeded()) {
    return {
      success: false,
      syncedCount: 0,
      totalPending: pendingIds.length,
      errors: ['Денний ліміт Firebase вичерпано на сьогодні. Дані надійно збережені локально.'],
    };
  }

  if (!navigator.onLine) {
    return {
      success: false,
      syncedCount: 0,
      totalPending: pendingIds.length,
      errors: ['Немає інтернет-зв’язку. Дані буде передано автоматично після відновлення з’єднання.'],
    };
  }

  isSyncingActive = true;
  notifyListeners();

  const allAudits = loadAuditsFromStorage();
  const auditsToSync = allAudits.filter((a) => pendingIds.includes(a.id));

  let syncedCount = 0;
  const successfullySyncedIds: string[] = [];
  const errors: string[] = [];

  for (let i = 0; i < auditsToSync.length; i++) {
    const audit = auditsToSync[i];
    try {
      // Prepare clean cloud payload with synced status
      const cloudPayload: AuditRecord = {
        ...audit,
        syncStatus: 'synced',
        lastSyncedAt: new Date().toISOString(),
      };
      await saveAuditToCloud(cloudPayload);
      successfullySyncedIds.push(audit.id);
      syncedCount++;
      if (onProgress) {
        onProgress(syncedCount, auditsToSync.length);
      }
    } catch (err: any) {
      if (isQuotaExceededError(err)) {
        markQuotaExceeded(err);
        errors.push('Денний ліміт запитів Firebase вичерпано на сьогодні. Дані надійно збережені на пристрої.');
        break;
      }
      console.warn(`Failed to sync audit ${audit.id}:`, err);
      errors.push(`ТТ №${audit.storeNumber}: ${err.message || 'Помилка мережі'}`);
    }
  }

  if (successfullySyncedIds.length > 0) {
    markAuditsAsSynced(successfullySyncedIds);
    consecutiveAutoFailCount = 0;
  } else if (errors.length === 0) {
    consecutiveAutoFailCount = 0;
  } else if (isAutoTriggered && !isFirestoreQuotaExceeded()) {
    consecutiveAutoFailCount += 1;
  }

  isSyncingActive = false;
  notifyListeners();

  return {
    success: errors.length === 0,
    syncedCount,
    totalPending: auditsToSync.length,
    errors,
  };
}

/**
 * Initialize automatic background network listeners
 */
export function initOfflineSyncListeners(
  onAutoSyncCompleted?: (syncedCount: number) => void
): () => void {
  const handleOnline = async () => {
    isOnlineCached = true;
    consecutiveAutoFailCount = 0;
    notifyListeners();

    // Give network ~1.5s to stabilize (cellular reconnect)
    setTimeout(async () => {
      if (isFirestoreQuotaExceeded()) return;
      const pending = getPendingQueueIds();
      if (pending.length > 0) {
        console.log(`[OfflineSync] Connection restored. Synchronizing ${pending.length} pending audits...`);
        const result = await syncPendingAuditsNow(undefined, false, true);
        if (result.syncedCount > 0 && onAutoSyncCompleted) {
          onAutoSyncCompleted(result.syncedCount);
        }
      }
    }, 1500);
  };

  const handleOffline = () => {
    isOnlineCached = false;
    notifyListeners();
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  // Periodic safety check every 2 minutes if online, items pending, within quota, and under retry cap
  const interval = setInterval(() => {
    if (
      navigator.onLine &&
      !isFirestoreQuotaExceeded() &&
      consecutiveAutoFailCount < MAX_AUTO_SYNC_FAILURES &&
      getPendingQueueIds().length > 0 &&
      !isSyncingActive
    ) {
      syncPendingAuditsNow(undefined, false, true).then((res) => {
        if (res.syncedCount > 0 && onAutoSyncCompleted) {
          onAutoSyncCompleted(res.syncedCount);
        }
      });
    }
  }, 120000);

  // Initial trigger if online on start and within quota
  if (
    navigator.onLine &&
    !isFirestoreQuotaExceeded() &&
    consecutiveAutoFailCount < MAX_AUTO_SYNC_FAILURES &&
    getPendingQueueIds().length > 0
  ) {
    setTimeout(() => {
      if (isFirestoreQuotaExceeded() || consecutiveAutoFailCount >= MAX_AUTO_SYNC_FAILURES) return;
      syncPendingAuditsNow(undefined, false, true).then((res) => {
        if (res.syncedCount > 0 && onAutoSyncCompleted) {
          onAutoSyncCompleted(res.syncedCount);
        }
      });
    }, 2000);
  }

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    clearInterval(interval);
  };
}
