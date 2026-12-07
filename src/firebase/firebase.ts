import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  CACHE_SIZE_UNLIMITED,
  collection,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  deleteDoc,
  deleteField,
  FieldPath,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AuditRecord, AuditBlock, AuditorProfile } from '../types/audit';
import { StoreDirectoryItem } from '../data/storesDirectory';
import { DEFAULT_AUDITORS } from '../data/defaultAuditors';
import { deduplicateAuditors, getDeletedAuditIds } from '../utils/storage';

// Initialize Firebase App singleton
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firestore with specific database ID and persistent local IndexedDB cache
export const firestoreDatabaseId = firebaseConfig.firestoreDatabaseId;

function createOptimizedFirestore() {
  try {
    const cacheSettings = {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
        cacheSizeBytes: CACHE_SIZE_UNLIMITED,
      }),
    };
    return firestoreDatabaseId
      ? initializeFirestore(app, cacheSettings, firestoreDatabaseId)
      : initializeFirestore(app, cacheSettings);
  } catch (err) {
    console.warn('Persistent Firestore cache unavailable, falling back to memory cache:', err);
    return firestoreDatabaseId
      ? initializeFirestore(app, {}, firestoreDatabaseId)
      : initializeFirestore(app, {});
  }
}

export const db = createOptimizedFirestore();

const COLLECTION_NAME = 'audits';
const STORES_COLLECTION = 'stores';
const SETTINGS_COLLECTION = 'settings';
const SYNC_MANIFEST_DOC_ID = 'sync_manifest';

// Local cache keys
const LOCAL_MANIFEST_MAP_KEY = 'retail_audit_sync_manifest_map_v2';
const LAST_CLOUD_SYNC_MS_KEY = 'retail_audit_last_cloud_sync_ms_v1';
const QUOTA_EXCEEDED_PST_DAY_KEY = 'retail_audit_quota_exceeded_pst_day_v1';
const CACHE_TS_PREFIX = 'retail_audit_cache_ts_';

// TTL constants (ms) for rarely changing settings & directories
const SETTINGS_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const STORES_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const AUTO_SYNC_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2 hours (0 reads on F5 reloads within 2h!)

function isCacheFresh(key: string, ttlMs: number): boolean {
  try {
    const raw = localStorage.getItem(`${CACHE_TS_PREFIX}${key}`);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < ttlMs;
  } catch {
    return false;
  }
}

function markCacheFresh(key: string): void {
  try {
    localStorage.setItem(`${CACHE_TS_PREFIX}${key}`, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

export function getLastCloudSyncMs(): number {
  try {
    const raw = localStorage.getItem(LAST_CLOUD_SYNC_MS_KEY);
    if (!raw) return 0;
    const ts = Number(raw);
    return Number.isFinite(ts) ? ts : 0;
  } catch {
    return 0;
  }
}

export function markCloudSyncCompletedNow(): void {
  try {
    localStorage.setItem(LAST_CLOUD_SYNC_MS_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

export function getLocalManifestMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_MANIFEST_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalManifestMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(LOCAL_MANIFEST_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function updateLocalManifestEntry(auditId: string, updatedAtIso: string): void {
  const map = getLocalManifestMap();
  map[auditId] = updatedAtIso;
  saveLocalManifestMap(map);
}

function removeLocalManifestEntries(auditIds: string[]): void {
  const map = getLocalManifestMap();
  let changed = false;
  for (const id of auditIds) {
    if (id in map) {
      delete map[id];
      changed = true;
    }
  }
  if (changed) saveLocalManifestMap(map);
}

// Quota state management for Firebase free tier resilience (persisted until 00:00 Pacific Time)
type QuotaListener = (exceeded: boolean) => void;
const quotaListeners = new Set<QuotaListener>();

function getCurrentPacificDayKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    // Fallback to fixed PST (UTC-8)
    const pstDate = new Date(Date.now() - 8 * 60 * 60 * 1000);
    return pstDate.toISOString().slice(0, 10);
  }
}

function readPersistedQuotaExceededForToday(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const savedDay = localStorage.getItem(QUOTA_EXCEEDED_PST_DAY_KEY);
    if (!savedDay) return false;
    const todayPst = getCurrentPacificDayKey();
    if (savedDay === todayPst) {
      return true;
    }
    // New Pacific day has begun (past 00:00 PST) -> automatically clear stale lock
    localStorage.removeItem(QUOTA_EXCEEDED_PST_DAY_KEY);
    return false;
  } catch {
    return false;
  }
}

function writePersistedQuotaExceeded(exceeded: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (exceeded) {
      localStorage.setItem(QUOTA_EXCEEDED_PST_DAY_KEY, getCurrentPacificDayKey());
    } else {
      localStorage.removeItem(QUOTA_EXCEEDED_PST_DAY_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

let quotaExceededState = readPersistedQuotaExceededForToday();

function notifyQuotaListeners(exceeded: boolean) {
  quotaListeners.forEach((fn) => {
    try {
      fn(exceeded);
    } catch (e) {
      console.warn('Quota listener error:', e);
    }
  });
}

export function isQuotaExceededError(err: any): boolean {
  if (!err) return false;
  const msg = typeof err === 'string' ? err : err.message || '';
  const code = err.code || '';
  return (
    code === 'resource-exhausted' ||
    msg.includes('Quota limit exceeded') ||
    msg.includes('Free daily read units') ||
    msg.includes('Quota exceeded') ||
    msg.includes('resource-exhausted')
  );
}

export function isFirestoreQuotaExceeded(): boolean {
  if (quotaExceededState) {
    // Re-check Pacific day boundary so long-open tabs automatically unlock after 00:00 PST
    if (!readPersistedQuotaExceededForToday()) {
      quotaExceededState = false;
      notifyQuotaListeners(false);
    }
  }
  return quotaExceededState;
}

export function markQuotaExceeded(err?: any) {
  writePersistedQuotaExceeded(true);
  if (!quotaExceededState) {
    quotaExceededState = true;
    console.warn(
      'Firestore daily free tier quota exceeded. Switching to local offline mode until 00:00 PST.',
      err?.message || err
    );
    notifyQuotaListeners(true);
  }
}

export function clearQuotaExceededForManualRetry(): void {
  writePersistedQuotaExceeded(false);
  if (quotaExceededState) {
    quotaExceededState = false;
    notifyQuotaListeners(false);
  }
}

export function subscribeToQuotaExceeded(callback: QuotaListener): () => void {
  quotaListeners.add(callback);
  callback(isFirestoreQuotaExceeded());
  return () => {
    quotaListeners.delete(callback);
  };
}

function sortAuditsDesc(records: AuditRecord[]): AuditRecord[] {
  return records.sort((a, b) => {
    const timeA = `${a.date || ''}T${a.time || '00:00'}`;
    const timeB = `${b.date || ''}T${b.time || '00:00'}`;
    return timeB.localeCompare(timeA);
  });
}

// -------------------------------------------------------------
// Photo Stripping Helpers (Photos stay local on device/gallery; NEVER uploaded to Firebase!)
// Keeps every Firestore audit document at ~3-4 KB (~1 Read Unit) instead of 500-800 KB!
// -------------------------------------------------------------

export function auditHasInlinePhotos(audit: AuditRecord | null | undefined): boolean {
  if (!audit || !Array.isArray(audit.blocks)) return false;
  return audit.blocks.some(
    (b) =>
      Array.isArray(b.items) &&
      b.items.some((it) => (it.photos && it.photos.length > 0) || Boolean((it as any).photo))
  );
}

/**
 * Returns a clean, photo-free copy of an AuditRecord for lightweight Firebase storage (~4KB).
 * Photos remain safely stored on the auditor's phone gallery and local IndexedDB.
 */
export function stripPhotosForCloud(audit: AuditRecord): AuditRecord {
  const cloned: AuditRecord = JSON.parse(JSON.stringify(audit));
  if (Array.isArray(cloned.blocks)) {
    for (const block of cloned.blocks) {
      if (!Array.isArray(block.items)) continue;
      for (const item of block.items) {
        item.photos = [];
        delete (item as any).photo;
      }
    }
  }
  cloned.hasCloudPhotos = false;
  return cloned;
}

export function mergePhotosIntoAudit(
  audit: AuditRecord,
  photosByItemId: Record<string, string[]>
): AuditRecord {
  if (!photosByItemId || Object.keys(photosByItemId).length === 0) return audit;
  return {
    ...audit,
    blocks: Array.isArray(audit.blocks)
      ? audit.blocks.map((block) => ({
          ...block,
          items: Array.isArray(block.items)
            ? block.items.map((item) => {
                const loaded = photosByItemId[item.id];
                if (!loaded || loaded.length === 0) return item;
                return { ...item, photos: loaded };
              })
            : [],
        }))
      : [],
  };
}

// -------------------------------------------------------------
// Zero-Scan Manifest Sync (ZERO collection scans, ZERO permanent onSnapshot!)
// -------------------------------------------------------------

export interface ManifestSyncResult {
  fetchedAudits: AuditRecord[];
  deletedIds: string[];
  totalInCloud: number;
  bootstrapped: boolean;
}

/**
 * Synchronizes audits using 1 lightweight `settings/sync_manifest` document (~2-3 Read Units).
 * - If nothing changed -> 0 reads on `audits` collection!
 * - If N audits changed -> fetches ONLY those N documents directly by ID (`getDoc`).
 */
export async function syncAuditsViaManifest(
  existingLocalAuditIds: Set<string>,
  forceFullRefetch = false
): Promise<ManifestSyncResult> {
  if (isFirestoreQuotaExceeded()) {
    return {
      fetchedAudits: [],
      deletedIds: [],
      totalInCloud: existingLocalAuditIds.size,
      bootstrapped: false,
    };
  }

  const manifestRef = doc(db, SETTINGS_COLLECTION, SYNC_MANIFEST_DOC_ID);

  try {
    const manifestSnap = await getDoc(manifestRef);

    // Case A: Manifest exists -> zero-scan diff sync
    if (manifestSnap.exists()) {
      const data = manifestSnap.data() || {};
      const cloudMap: Record<string, string> =
        data.audits && typeof data.audits === 'object' ? data.audits : {};
      const prevLocalMap = getLocalManifestMap();

      const locallyDeletedIds = getDeletedAuditIds();
      const idsToFetch: string[] = [];
      for (const [id, cloudVer] of Object.entries(cloudMap)) {
        if (locallyDeletedIds.has(id)) continue;
        const missingLocally = !existingLocalAuditIds.has(id);
        const versionChanged = prevLocalMap[id] !== cloudVer;
        if (forceFullRefetch || missingLocally || versionChanged) {
          idsToFetch.push(id);
        }
      }

      const deletedIds: string[] = [];
      for (const prevId of Object.keys(prevLocalMap)) {
        if (!(prevId in cloudMap)) {
          deletedIds.push(prevId);
        }
      }

      const fetchedAudits: AuditRecord[] = [];
      const batchSize = 8;
      for (let i = 0; i < idsToFetch.length; i += batchSize) {
        if (isFirestoreQuotaExceeded()) break;
        const slice = idsToFetch.slice(i, i + batchSize);
        const snaps = await Promise.all(
          slice.map((id) => getDoc(doc(db, COLLECTION_NAME, id)))
        );
        for (const s of snaps) {
          if (s.exists()) {
            fetchedAudits.push({ id: s.id, ...(s.data() as any) });
          }
        }
      }

      const nextLocalMap: Record<string, string> = { ...prevLocalMap };
      for (const delId of deletedIds) delete nextLocalMap[delId];
      for (const rec of fetchedAudits) {
        if (cloudMap[rec.id]) {
          nextLocalMap[rec.id] = cloudMap[rec.id];
        }
      }
      for (const [id, ver] of Object.entries(cloudMap)) {
        if (existingLocalAuditIds.has(id) && !idsToFetch.includes(id)) {
          nextLocalMap[id] = ver;
        }
      }
      saveLocalManifestMap(nextLocalMap);
      markCloudSyncCompletedNow();

      return {
        fetchedAudits: sortAuditsDesc(fetchedAudits),
        deletedIds,
        totalInCloud: Object.keys(cloudMap).length,
        bootstrapped: false,
      };
    }

    // Case B: One-time bootstrap when `settings/sync_manifest` does not exist yet
    const auditsCol = collection(db, COLLECTION_NAME);
    const snap = await getDocs(auditsCol);
    const allRecords: AuditRecord[] = [];
    const manifestAudits: Record<string, string> = {};
    const nowIso = new Date().toISOString();

    snap.forEach((d) => {
      const rec = { id: d.id, ...(d.data() as any) } as AuditRecord;
      allRecords.push(rec);
      manifestAudits[d.id] = rec.cloudUpdatedAt || rec.updatedAt || nowIso;
    });

    await setDoc(manifestRef, {
      version: 1,
      updatedAt: nowIso,
      audits: manifestAudits,
    });
    saveLocalManifestMap(manifestAudits);
    markCloudSyncCompletedNow();

    return {
      fetchedAudits: sortAuditsDesc(allRecords),
      deletedIds: [],
      totalInCloud: allRecords.length,
      bootstrapped: true,
    };
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

/**
 * One-time admin cleanup: strips heavy legacy Base64 photos from existing Firestore `audits/{id}` docs
 * so the entire cloud collection drops from ~50-80 MB down to ~0.5 MB (~100x fewer Read Units!).
 */
export async function stripLegacyPhotosInCloud(
  onProgress?: (processed: number, total: number) => void
): Promise<{ cleanedCount: number; totalChecked: number; savedKb: number }> {
  if (isFirestoreQuotaExceeded()) {
    throw new Error('Quota exceeded');
  }
  try {
    const auditsCol = collection(db, COLLECTION_NAME);
    const snap = await getDocs(auditsCol);
    const docs = snap.docs;
    let cleanedCount = 0;
    let savedBytes = 0;
    const manifestUpdates: Record<string, string> = {};
    const nowIso = new Date().toISOString();

    for (let i = 0; i < docs.length; i++) {
      if (isFirestoreQuotaExceeded()) break;
      const d = docs[i];
      const rec = { id: d.id, ...(d.data() as any) } as AuditRecord;

      if (auditHasInlinePhotos(rec)) {
        const beforeSize = JSON.stringify(rec).length;
        const lightAudit = stripPhotosForCloud(rec);
        const afterSize = JSON.stringify(lightAudit).length;
        savedBytes += Math.max(0, beforeSize - afterSize);

        const cleanLight: any = JSON.parse(JSON.stringify(lightAudit));
        cleanLight.cloudUpdatedAt = nowIso;
        await setDoc(doc(db, COLLECTION_NAME, d.id), cleanLight);
        manifestUpdates[d.id] = nowIso;
        cleanedCount++;
      } else {
        manifestUpdates[d.id] = rec.cloudUpdatedAt || rec.updatedAt || nowIso;
      }

      if (onProgress) onProgress(i + 1, docs.length);
    }

    await setDoc(
      doc(db, SETTINGS_COLLECTION, SYNC_MANIFEST_DOC_ID),
      {
        version: 1,
        updatedAt: nowIso,
        audits: manifestUpdates,
      },
      { merge: true }
    );
    saveLocalManifestMap(manifestUpdates);
    markCloudSyncCompletedNow();

    return {
      cleanedCount,
      totalChecked: docs.length,
      savedKb: Math.round(savedBytes / 1024),
    };
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

/**
 * Save a lightweight (~4KB, photo-free) audit to Firebase + update sync_manifest.
 * Photos remain locally on the auditor's phone gallery and IndexedDB.
 */
export async function saveAuditToCloud(audit: AuditRecord): Promise<void> {
  if (isFirestoreQuotaExceeded()) {
    throw new Error('Quota exceeded');
  }
  try {
    const nowIso = new Date().toISOString();
    const lightAudit = stripPhotosForCloud(audit);
    const cleanLight: any = JSON.parse(JSON.stringify(lightAudit));
    cleanLight.cloudUpdatedAt = nowIso;

    await setDoc(doc(db, COLLECTION_NAME, audit.id), cleanLight, { merge: true });

    await setDoc(
      doc(db, SETTINGS_COLLECTION, SYNC_MANIFEST_DOC_ID),
      {
        version: 1,
        updatedAt: nowIso,
        audits: { [audit.id]: nowIso },
      },
      { merge: true }
    );
    updateLocalManifestEntry(audit.id, nowIso);
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

/**
 * Save multiple lightweight (photo-free) audits to Firebase in batches
 */
export async function saveMultipleAuditsToCloud(auditsToSave: AuditRecord[]): Promise<void> {
  if (isFirestoreQuotaExceeded() || auditsToSave.length === 0) return;
  const chunkSize = 350;
  const nowIso = new Date().toISOString();
  const manifestAuditsPatch: Record<string, string> = {};

  try {
    for (let i = 0; i < auditsToSave.length; i += chunkSize) {
      const chunk = auditsToSave.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const lightAudit = stripPhotosForCloud(item);
        const cleanLight: any = JSON.parse(JSON.stringify(lightAudit));
        cleanLight.cloudUpdatedAt = nowIso;
        batch.set(doc(db, COLLECTION_NAME, item.id), cleanLight, { merge: true });
        manifestAuditsPatch[item.id] = nowIso;
      }
      await batch.commit();
    }

    await setDoc(
      doc(db, SETTINGS_COLLECTION, SYNC_MANIFEST_DOC_ID),
      {
        version: 1,
        updatedAt: nowIso,
        audits: manifestAuditsPatch,
      },
      { merge: true }
    );
    const localMap = getLocalManifestMap();
    Object.assign(localMap, manifestAuditsPatch);
    saveLocalManifestMap(localMap);
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

/**
 * Delete an audit and remove its key from sync_manifest
 */
export async function deleteAuditFromCloud(auditId: string): Promise<void> {
  if (isFirestoreQuotaExceeded()) return;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, auditId));
    try {
      await updateDoc(
        doc(db, SETTINGS_COLLECTION, SYNC_MANIFEST_DOC_ID),
        new FieldPath('audits', auditId),
        deleteField(),
        'updatedAt',
        new Date().toISOString()
      );
    } catch {
      // manifest may not exist yet
    }
    removeLocalManifestEntries([auditId]);
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

/**
 * Delete multiple audits from Firebase in batches
 */
export async function deleteMultipleAuditsFromCloud(auditIds: string[]): Promise<void> {
  if (isFirestoreQuotaExceeded() || !auditIds.length) return;
  const chunkSize = 350;
  for (let i = 0; i < auditIds.length; i += chunkSize) {
    const chunk = auditIds.slice(i, i + chunkSize);
    try {
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, COLLECTION_NAME, id));
      }
      await batch.commit();
    } catch (e: any) {
      if (isQuotaExceededError(e)) {
        markQuotaExceeded(e);
        break;
      }
      console.warn('Failed to batch-delete audits:', e);
    }
  }

  try {
    const manifestRef = doc(db, SETTINGS_COLLECTION, SYNC_MANIFEST_DOC_ID);
    const args: any[] = [];
    for (const id of auditIds) {
      args.push(new FieldPath('audits', id), deleteField());
    }
    args.push('updatedAt', new Date().toISOString());
    if (args.length >= 2) {
      await (updateDoc as any)(manifestRef, ...args);
    }
  } catch {
    // ignore if manifest missing
  }
  removeLocalManifestEntries(auditIds);
}

/**
 * Rollback cloud database to match a target backup (photo-free lightweight docs)
 */
export async function rollbackCloudDatabase(targetAudits: AuditRecord[]): Promise<void> {
  if (isFirestoreQuotaExceeded()) return;
  try {
    const targetIds = new Set(targetAudits.map((a) => a.id));
    const auditsCol = collection(db, COLLECTION_NAME);
    const snap = await getDocs(auditsCol);

    const idsToDelete: string[] = [];
    snap.forEach((d) => {
      if (!targetIds.has(d.id)) {
        idsToDelete.push(d.id);
      }
    });

    if (idsToDelete.length > 0) {
      await deleteMultipleAuditsFromCloud(idsToDelete);
    }

    if (targetAudits.length > 0) {
      await saveMultipleAuditsToCloud(targetAudits);
    }

    const nowIso = new Date().toISOString();
    const cleanManifest: Record<string, string> = {};
    for (const a of targetAudits) {
      cleanManifest[a.id] = nowIso;
    }
    await setDoc(doc(db, SETTINGS_COLLECTION, SYNC_MANIFEST_DOC_ID), {
      version: 1,
      updatedAt: nowIso,
      audits: cleanManifest,
    });
    saveLocalManifestMap(cleanManifest);
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
      return;
    }
    console.warn('Failed to rollback cloud database:', err);
    throw err;
  }
}

/**
 * Seed initial sample audits ONLY ONCE on first launch of a brand-new project.
 */
export async function seedInitialAuditsIfEmpty(initialAudits: AuditRecord[]): Promise<void> {
  if (isFirestoreQuotaExceeded()) return;
  try {
    const initKey = 'retail_audit_app_initialized_v2';
    if (localStorage.getItem(initKey) === 'true') {
      return;
    }

    const initDocRef = doc(db, SETTINGS_COLLECTION, 'initial_setup');
    const initSnap = await getDoc(initDocRef);
    if (initSnap.exists() && initSnap.data()?.seeded) {
      localStorage.setItem(initKey, 'true');
      return;
    }

    const manifestSnap = await getDoc(doc(db, SETTINGS_COLLECTION, SYNC_MANIFEST_DOC_ID));
    if (manifestSnap.exists()) {
      await setDoc(initDocRef, { seeded: true, seededAt: new Date().toISOString() }, { merge: true });
      localStorage.setItem(initKey, 'true');
      return;
    }

    const auditsCol = collection(db, COLLECTION_NAME);
    const snap = await getDocs(auditsCol);
    if (snap.empty && initialAudits.length > 0) {
      await saveMultipleAuditsToCloud(initialAudits);
    }

    await setDoc(initDocRef, { seeded: true, seededAt: new Date().toISOString() }, { merge: true });
    localStorage.setItem(initKey, 'true');
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
      localStorage.setItem('retail_audit_app_initialized_v2', 'true');
    } else {
      console.warn('Failed to seed initial cloud audits:', err);
    }
  }
}

/**
 * One-time TTL-cached fetch for the master checklist template (12h TTL)
 */
export async function fetchChecklistTemplateCached(
  forceRefresh = false
): Promise<AuditBlock[] | null> {
  if (isFirestoreQuotaExceeded()) return null;
  if (!forceRefresh && isCacheFresh('checklist_template', SETTINGS_CACHE_TTL_MS)) {
    return null;
  }
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, 'checklist_template');
    const snap = await getDoc(docRef);
    markCacheFresh('checklist_template');
    if (snap.exists()) {
      const data = snap.data();
      if (data && Array.isArray(data.blocks)) {
        return data.blocks as AuditBlock[];
      }
    }
    return null;
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    } else {
      console.warn('Firestore checklist template fetch error:', err);
    }
    return null;
  }
}

export async function saveChecklistTemplateToCloud(blocks: AuditBlock[]): Promise<void> {
  if (isFirestoreQuotaExceeded()) return;
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, 'checklist_template');
    await setDoc(docRef, {
      blocks: JSON.parse(JSON.stringify(blocks)),
      updatedAt: new Date().toISOString(),
    });
    markCacheFresh('checklist_template');
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

/**
 * One-time TTL-cached fetch for custom stores (6h TTL)
 */
export async function fetchCustomStoresCached(
  forceRefresh = false
): Promise<StoreDirectoryItem[] | null> {
  if (isFirestoreQuotaExceeded()) return null;
  if (!forceRefresh && isCacheFresh('custom_stores', STORES_CACHE_TTL_MS)) {
    return null;
  }
  try {
    const colRef = collection(db, STORES_COLLECTION);
    const snapshot = await getDocs(colRef);
    const items: StoreDirectoryItem[] = [];
    snapshot.forEach((d) => {
      items.push({ id: d.id, ...(d.data() as StoreDirectoryItem) });
    });
    markCacheFresh('custom_stores');
    return items;
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    } else {
      console.warn('Firestore custom stores fetch error:', err);
    }
    return null;
  }
}

export async function saveCustomStoreToCloud(store: StoreDirectoryItem): Promise<void> {
  if (isFirestoreQuotaExceeded()) return;
  try {
    const id = store.id || `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const docRef = doc(db, STORES_COLLECTION, id);
    const dataToSave = {
      ...store,
      id,
      isCustom: true,
      createdAt: store.createdAt || new Date().toISOString(),
    };
    await setDoc(docRef, dataToSave, { merge: true });
    markCacheFresh('custom_stores');
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

export async function deleteCustomStoreFromCloud(storeId: string): Promise<void> {
  if (isFirestoreQuotaExceeded()) return;
  try {
    const docRef = doc(db, STORES_COLLECTION, storeId);
    await deleteDoc(docRef);
    markCacheFresh('custom_stores');
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

/**
 * One-time TTL-cached fetch for administrator security PIN (12h TTL)
 */
export async function fetchAdminPinCached(forceRefresh = false): Promise<string | null> {
  if (isFirestoreQuotaExceeded()) return null;
  if (!forceRefresh && isCacheFresh('admin_pin', SETTINGS_CACHE_TTL_MS)) {
    return null;
  }
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, 'security');
    const snap = await getDoc(docRef);
    markCacheFresh('admin_pin');
    if (snap.exists()) {
      const data = snap.data();
      if (data && data.adminPin) {
        return String(data.adminPin);
      }
    }
    return null;
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    } else {
      console.warn('Firestore security PIN fetch error:', err);
    }
    return null;
  }
}

export async function saveAdminPinToCloud(newPin: string): Promise<void> {
  if (isFirestoreQuotaExceeded()) return;
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, 'security');
    await setDoc(
      docRef,
      {
        adminPin: newPin.trim(),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    markCacheFresh('admin_pin');
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}

/**
 * One-time TTL-cached fetch for shared Auditors Directory (12h TTL)
 */
export async function fetchAuditorsCached(
  forceRefresh = false
): Promise<AuditorProfile[] | null> {
  if (isFirestoreQuotaExceeded()) return null;
  if (!forceRefresh && isCacheFresh('auditors_directory', SETTINGS_CACHE_TTL_MS)) {
    return null;
  }
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, 'auditors_directory');
    const snap = await getDoc(docRef);
    markCacheFresh('auditors_directory');
    if (snap.exists()) {
      const data = snap.data();
      if (data && Array.isArray(data.auditors)) {
        return deduplicateAuditors(data.auditors);
      }
    }
    const initial = deduplicateAuditors(DEFAULT_AUDITORS);
    try {
      await saveAuditorsToCloud(initial);
    } catch {
      // offline or quota exceeded
    }
    return initial;
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    } else {
      console.warn('Firestore auditors fetch error:', err);
    }
    return null;
  }
}

export async function saveAuditorsToCloud(auditors: AuditorProfile[]): Promise<void> {
  if (isFirestoreQuotaExceeded()) return;
  try {
    const cleanAuditors = deduplicateAuditors(auditors);
    const docRef = doc(db, SETTINGS_COLLECTION, 'auditors_directory');
    await setDoc(
      docRef,
      {
        auditors: JSON.parse(JSON.stringify(cleanAuditors)),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    markCacheFresh('auditors_directory');
  } catch (err: any) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err);
    }
    throw err;
  }
}
