import { AuditRecord, AuditBlock } from '../types/audit';
import { MOCK_AUDITS } from '../data/mockAudits';
import { getGradeTier, INITIAL_CHECKLIST_TEMPLATE } from '../data/defaultChecklist';
import { StoreDirectoryItem } from '../data/storesDirectory';
import { saveAuditsToIndexedDB, loadAuditsFromIndexedDB, deleteAuditsFromIndexedDB } from './indexedDbStorage';
export { exportAuditsToExcel } from './excelExport';
export { saveAuditsToIndexedDB, loadAuditsFromIndexedDB, deleteAuditsFromIndexedDB };

export const DELETED_AUDIT_IDS_KEY = 'retail_audit_deleted_ids_v1';

export function getDeletedAuditIds(): Set<string> {
  if (typeof window === 'undefined' || !window.localStorage) return new Set();
  try {
    const raw = localStorage.getItem(DELETED_AUDIT_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function recordDeletedAuditIds(ids: string[]): void {
  if (typeof window === 'undefined' || !window.localStorage || !ids || ids.length === 0) return;
  try {
    const set = getDeletedAuditIds();
    ids.forEach((id) => {
      if (id) set.add(id);
    });
    localStorage.setItem(DELETED_AUDIT_IDS_KEY, JSON.stringify(Array.from(set)));
  } catch (err) {
    console.warn('Failed to record deleted audit IDs:', err);
  }
}

/**
 * Checks whether an audit is considered a test or demo audit
 */
export function isTestAudit(audit: Partial<AuditRecord> | null | undefined): boolean {
  if (!audit) return false;
  const id = (audit.id || '').toLowerCase();
  const auditor = (audit.auditorName || '').toLowerCase().trim();
  const store = (audit.storeName || '').toLowerCase().trim();
  const number = (audit.storeNumber || '').toLowerCase().trim();
  const comment = (audit.generalComment || '').toLowerCase();

  return (
    id.startsWith('audit-') ||
    id.startsWith('demo-') ||
    id.startsWith('test-') ||
    id.startsWith('mock-') ||
    auditor === 'тестовий' ||
    auditor.includes('тест') ||
    auditor.includes('test') ||
    auditor.includes('петро') ||
    auditor === 'олександр коваленко' ||
    auditor === 'олена бондаренко' ||
    auditor === 'дмитро мельник' ||
    auditor === 'ірина мороз' ||
    store === 'торгова точка' ||
    store.includes('тест') ||
    store.includes('test') ||
    number === '00' ||
    number === '000' ||
    number === 'тест' ||
    number.includes('тест') ||
    comment.includes('тест') ||
    comment.includes('test')
  );
}

const STORAGE_KEY = 'retail_audit_app_records_v1';
const CHECKLIST_TEMPLATE_KEY = 'retail_audit_checklist_template_v1';
const CUSTOM_STORES_KEY = 'retail_audit_custom_stores_v1';

export function cleanupStorageQuota(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const rawSnapshots = localStorage.getItem('retail_audit_snapshots');
    if (rawSnapshots && rawSnapshots.length > 250000) {
      localStorage.removeItem('retail_audit_snapshots');
    }
  } catch {
    // ignore
  }
}

// Run cleanup immediately to free any saturated localStorage quota
if (typeof window !== 'undefined') {
  cleanupStorageQuota();
}

export function loadChecklistTemplateFromStorage(): AuditBlock[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_TEMPLATE_KEY);
    if (!raw) return INITIAL_CHECKLIST_TEMPLATE;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_CHECKLIST_TEMPLATE;
    return parsed;
  } catch {
    return INITIAL_CHECKLIST_TEMPLATE;
  }
}

export function saveChecklistTemplateToStorage(template: AuditBlock[]): void {
  try {
    localStorage.setItem(CHECKLIST_TEMPLATE_KEY, JSON.stringify(template));
  } catch (err) {
    console.error('Failed to save checklist template to storage:', err);
  }
}

export function resetChecklistTemplateToDefault(): AuditBlock[] {
  localStorage.setItem(CHECKLIST_TEMPLATE_KEY, JSON.stringify(INITIAL_CHECKLIST_TEMPLATE));
  return INITIAL_CHECKLIST_TEMPLATE;
}

export function loadCustomStoresFromStorage(): StoreDirectoryItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomStoresToStorage(stores: StoreDirectoryItem[]): void {
  try {
    localStorage.setItem(CUSTOM_STORES_KEY, JSON.stringify(stores));
  } catch (err) {
    console.error('Failed to save custom stores to storage:', err);
  }
}

export function loadAuditsFromStorage(): AuditRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const deleted = getDeletedAuditIds();
    if (!raw) {
      if (deleted.size === 0) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(MOCK_AUDITS));
        } catch {}
        return MOCK_AUDITS;
      }
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((a) => a && a.id && !deleted.has(a.id));
  } catch (err) {
    console.error('Failed to parse audits from storage:', err);
    return [];
  }
}

/**
 * Strip heavy base64 photos from audit blocks so local storage never exceeds browser quota (~5MB).
 * The full audits with photos remain securely stored in IndexedDB and Firebase Firestore.
 */
export function stripPhotosFromAudits(audits: AuditRecord[]): AuditRecord[] {
  if (!Array.isArray(audits)) return [];
  return audits.map((a) => ({
    ...a,
    blocks: Array.isArray(a.blocks)
      ? a.blocks.map((b) => ({
          ...b,
          items: Array.isArray(b.items)
            ? b.items.map((it) => {
                const itemAny = it as any;
                if (!itemAny.photo && (!it.photos || it.photos.length === 0)) {
                  return it;
                }
                const clean = { ...it };
                if (clean.photos) {
                  clean.photos = [];
                }
                delete (clean as any).photo;
                return clean;
              })
            : [],
        }))
      : [],
  }));
}

export function saveAuditsToStorage(audits: AuditRecord[]): void {
  if (!audits || !Array.isArray(audits)) return;

  // 1. Asynchronously persist full audit payload (including all photos) to IndexedDB
  saveAuditsToIndexedDB(audits).catch(() => {});

  // 2. Persist to localStorage with progressive quota resilience
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(audits));
  } catch {
    // Quota recovery: localStorage capacity exceeded
    try {
      // Step A: Clean up any oversized backup snapshot blobs in localStorage
      try {
        const rawSnapshots = localStorage.getItem('retail_audit_snapshots');
        if (rawSnapshots && rawSnapshots.length > 250000) {
          localStorage.removeItem('retail_audit_snapshots');
        }
      } catch {
        // ignore
      }

      // Step B: Save sanitized version with heavy base64 images stripped (saving ~95% space)
      const lightweight = stripPhotosFromAudits(audits);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
    } catch {
      try {
        // Step C: If still tight, save 30 most recent sanitized records
        const trimmed = stripPhotosFromAudits(audits).slice(0, 30);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // Step D: Last resort, 10 most recent
        try {
          const minimal = stripPhotosFromAudits(audits).slice(0, 10);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(minimal));
        } catch {
          // IndexedDB and Firebase Firestore hold full data safely
          console.warn('Storage quota reached; audits safely secured in IndexedDB and Firebase.');
        }
      }
    }
  }
}

export function resetAuditsToDemo(): AuditRecord[] {
  try {
    localStorage.removeItem(DELETED_AUDIT_IDS_KEY);
  } catch {}
  saveAuditsToStorage(MOCK_AUDITS);
  return MOCK_AUDITS;
}

export function exportAuditsAsCSV(audits: AuditRecord[], customFilename?: string): void {
  const headers = [
    'Завод',
    '№ ТТ',
    'Назва торгової точки',
    'Місто',
    'Адреса',
    'Дата аудиту',
    'Час',
    'Аудитор',
    'Керуючий ТТ',
    "Блок 1: Екстер'єр (max 15)",
    'Блок 2: Торговий зал (max 15)',
    'Блок 3: Товар і ХАССП (max 30)',
    'Блок 4: Персонал і сервіс (max 25)',
    'Блок 5: Касова дисципліна (max 15)',
    'Разом балів (max 100)',
    'Відсоток (%)',
    'Рівень відповідності',
    'Загальний коментар',
    'Коригувальні дії',
  ];

  const rows = audits.map((a) => {
    const blockScores: Record<number, number> = {};
    a.blocks.forEach((b) => {
      blockScores[b.id] = b.items.reduce((s, it) => s + (Number(it.score) || 0), 0);
    });

    const tier = getGradeTier(a.percentage);

    return [
      `"${(a.factory || '').replace(/"/g, '""')}"`,
      `"${a.storeNumber.replace(/"/g, '""')}"`,
      `"${a.storeName.replace(/"/g, '""')}"`,
      `"${(a.city || '').replace(/"/g, '""')}"`,
      `"${(a.address || '').replace(/"/g, '""')}"`,
      `"${a.date}"`,
      `"${a.time}"`,
      `"${a.auditorName.replace(/"/g, '""')}"`,
      `"${a.managerName.replace(/"/g, '""')}"`,
      blockScores[1] ?? 0,
      blockScores[2] ?? 0,
      blockScores[3] ?? 0,
      blockScores[4] ?? 0,
      blockScores[5] ?? 0,
      a.totalScore,
      `${a.percentage}%`,
      `"${tier.label.replace(/"/g, '""')}"`,
      `"${(a.generalComment || '').replace(/"/g, '""')}"`,
      `"${(a.correctiveActions || '').replace(/"/g, '""')}"`,
    ].join(';');
  });

  // UTF-8 BOM for Microsoft Excel compatibility with Cyrillic characters
  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    customFilename || `Аудит_Торгових_Точок_Консолідація_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportAuditsAsJSON(audits: AuditRecord[], customFilename?: string): void {
  const jsonString = JSON.stringify(audits, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', url);
  downloadAnchor.setAttribute(
    'download',
    customFilename || `audit_backup_${new Date().toISOString().slice(0, 10)}.json`
  );
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  URL.revokeObjectURL(url);
}

/**
 * In-progress audit draft persistence
 * Guarantees that if a phone call comes in, the tab reloads, or browser memory is reclaimed,
 * the user never loses their filled checklist answers and scores.
 */
const DRAFT_AUDIT_KEY = 'retail_audit_in_progress_draft_v2';

export interface AuditDraftData {
  factory: string;
  storeNumber: string;
  storeName: string;
  city: string;
  address: string;
  isKioskFormat?: boolean;
  kioskExcludedKeys?: string[];
  auditorName: string;
  managerName: string;
  date: string;
  time: string;
  generalComment: string;
  correctiveActions: string;
  blocks: AuditBlock[];
  editingAuditId?: string | null;
  geolocation?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    altitude?: number | null;
    timestamp?: string;
    source?: 'device' | 'address' | 'directory';
  };
  autoGpsEnabled?: boolean;
  allowSaveWithoutGps?: boolean;
  savedAt: string;
}

export function saveAuditDraft(draft: AuditDraftData): void {
  try {
    const sanitizedDraft = { ...draft };
    if (
      sanitizedDraft.auditorName &&
      isProtectedAuditorName(sanitizedDraft.auditorName) &&
      !isDeviceAuthorizedForProtectedAuditor()
    ) {
      sanitizedDraft.auditorName = '';
    }
    localStorage.setItem(DRAFT_AUDIT_KEY, JSON.stringify(sanitizedDraft));
  } catch (err) {
    // If photos caused quota exceeded, strip photos and save all critical scores/text
    try {
      const sanitizedDraft = { ...draft };
      if (
        sanitizedDraft.auditorName &&
        isProtectedAuditorName(sanitizedDraft.auditorName) &&
        !isDeviceAuthorizedForProtectedAuditor()
      ) {
        sanitizedDraft.auditorName = '';
      }
      const strippedBlocks = sanitizedDraft.blocks.map((b) => ({
        ...b,
        items: b.items.map((it) => ({
          ...it,
          photos: [],
        })),
      }));
      const strippedDraft = { ...sanitizedDraft, blocks: strippedBlocks };
      localStorage.setItem(DRAFT_AUDIT_KEY, JSON.stringify(strippedDraft));
    } catch (innerErr) {
      console.warn('Failed to save audit draft to localStorage:', innerErr);
    }
  }
}

export function loadAuditDraft(): AuditDraftData | null {
  try {
    const raw = localStorage.getItem(DRAFT_AUDIT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length > 0) {
      if (
        parsed.auditorName &&
        isProtectedAuditorName(parsed.auditorName) &&
        !isDeviceAuthorizedForProtectedAuditor()
      ) {
        parsed.auditorName = '';
      }
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearAuditDraft(): void {
  try {
    localStorage.removeItem(DRAFT_AUDIT_KEY);
  } catch (err) {
    console.warn('Failed to clear audit draft:', err);
  }
}

// -------------------------------------------------------------
// Auditors Directory and Device-remembered Auditor profile
// -------------------------------------------------------------
import { AuditorProfile } from '../types/audit';
import { DEFAULT_AUDITORS } from '../data/defaultAuditors';

const AUDITORS_STORAGE_KEY = 'retail_audit_directory_auditors_v1';
const SAVED_DEVICE_AUDITOR_KEY = 'retail_audit_saved_device_auditor';
export const OWNER_DEVICE_AUTH_KEY = 'retail_audit_owner_device_auth_v1';

export function isProtectedAuditorName(name?: string | null): boolean {
  if (!name) return false;
  const n = name.trim().toLowerCase();
  return (
    n === 'тестовий' ||
    n === 'мольченко віктор' ||
    n === 'віктор мольченко' ||
    n.includes('мольченко') ||
    n.includes('тестовий')
  );
}

export function isDeviceAuthorizedForProtectedAuditor(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const isTokenSaved = localStorage.getItem(OWNER_DEVICE_AUTH_KEY) === 'authorized';
    const isAdminSession = sessionStorage.getItem('retail_audit_admin') === 'true';
    return isTokenSaved || isAdminSession;
  } catch {
    return false;
  }
}

export function setDeviceAuthorizedForProtectedAuditor(authorized: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (authorized) {
      localStorage.setItem(OWNER_DEVICE_AUTH_KEY, 'authorized');
    } else {
      localStorage.removeItem(OWNER_DEVICE_AUTH_KEY);
    }
  } catch (e) {
    console.warn('Failed to update device authorization:', e);
  }
}

const LEGACY_REMOVED_AUDITOR_NAMES = new Set([
  'Олександр Коваленко',
  'Ірина Мельник',
  'Сергій Бондаренко',
  'Олена Бондаренко',
  'Дмитро Мельник',
  'Ірина Мороз',
]);

/**
 * Deduplicates auditors list ensuring:
 * 1. Exactly one canonical entry for author (Мольченко Віктор)
 * 2. Exactly one entry for Тестовий
 * 3. Every auditor profile has a strictly unique `id`
 * 4. No duplicate entries by name or id
 */
export function deduplicateAuditors(list: AuditorProfile[]): AuditorProfile[] {
  if (!Array.isArray(list)) return [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const result: AuditorProfile[] = [];

  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a || !a.fullName || !a.fullName.trim()) continue;

    // Filter out legacy demo auditors
    if (LEGACY_REMOVED_AUDITOR_NAMES.has(a.fullName.trim())) continue;

    // Canonicalize owner name
    let cleanName = a.fullName.trim();
    if (cleanName === 'Віктор Мольченко' || cleanName === 'Мольченко Віктор') {
      cleanName = 'Мольченко Віктор';
    }
    const nameKey = cleanName.toLowerCase();

    // Skip duplicate person by normalized name
    if (seenNames.has(nameKey)) continue;

    // Ensure unique id
    let uniqueId = (a.id || `auditor_${Date.now()}_${i}`).trim();
    if (seenIds.has(uniqueId)) {
      uniqueId = `${uniqueId}_${i}_${Math.random().toString(36).slice(2, 6)}`;
    }

    seenIds.add(uniqueId);
    seenNames.add(nameKey);

    result.push({
      ...a,
      id: uniqueId,
      fullName: cleanName,
    });
  }

  // Ensure Viktor exists
  const hasViktor = result.some((a) => a.fullName === 'Мольченко Віктор');
  if (!hasViktor) {
    const defaultViktor = DEFAULT_AUDITORS.find((a) => a.fullName === 'Мольченко Віктор') || DEFAULT_AUDITORS[1];
    let vId = defaultViktor.id;
    if (seenIds.has(vId)) {
      vId = `auditor-viktor-${Date.now()}`;
    }
    seenIds.add(vId);
    result.push({ ...defaultViktor, id: vId, fullName: 'Мольченко Віктор' });
  }

  // Ensure Test exists
  const hasTest = result.some((a) => a.fullName === 'Тестовий');
  if (!hasTest) {
    const defaultTest = DEFAULT_AUDITORS.find((a) => a.fullName === 'Тестовий') || DEFAULT_AUDITORS[0];
    let tId = defaultTest.id;
    if (seenIds.has(tId)) {
      tId = `auditor-test-${Date.now()}`;
    }
    seenIds.add(tId);
    result.unshift({ ...defaultTest, id: tId });
  }

  return result;
}

export function loadAuditorsFromStorage(): AuditorProfile[] {
  try {
    const raw = localStorage.getItem(AUDITORS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const deduplicated = deduplicateAuditors(parsed);
        // Resave clean deduplicated list to storage
        localStorage.setItem(AUDITORS_STORAGE_KEY, JSON.stringify(deduplicated));
        return deduplicated;
      }
    }
  } catch (e) {
    console.warn('Failed to parse auditors from storage:', e);
  }
  const defaults = deduplicateAuditors(DEFAULT_AUDITORS);
  saveAuditorsToStorage(defaults);
  return defaults;
}

export function saveAuditorsToStorage(auditors: AuditorProfile[]): void {
  try {
    const deduped = deduplicateAuditors(auditors);
    localStorage.setItem(AUDITORS_STORAGE_KEY, JSON.stringify(deduped));
  } catch (e) {
    console.warn('Failed to save auditors to storage:', e);
  }
}

export function getSavedDeviceAuditor(): string {
  try {
    const saved = localStorage.getItem(SAVED_DEVICE_AUDITOR_KEY) || '';
    if (saved && isProtectedAuditorName(saved)) {
      if (!isDeviceAuthorizedForProtectedAuditor()) {
        try {
          localStorage.removeItem(SAVED_DEVICE_AUDITOR_KEY);
        } catch {
          // ignore
        }
        return '';
      }
    }
    return saved;
  } catch {
    return '';
  }
}

export function setSavedDeviceAuditor(name: string): void {
  try {
    if (name && name.trim()) {
      if (isProtectedAuditorName(name) && !isDeviceAuthorizedForProtectedAuditor()) {
        try {
          localStorage.removeItem(SAVED_DEVICE_AUDITOR_KEY);
        } catch {
          // ignore
        }
        return;
      }
      localStorage.setItem(SAVED_DEVICE_AUDITOR_KEY, name.trim());
    } else {
      localStorage.removeItem(SAVED_DEVICE_AUDITOR_KEY);
    }
  } catch (e) {
    console.warn('Failed to save device auditor:', e);
  }
}

// -------------------------------------------------------------
// Complete Application Data Backup & Restore (.json)
// -------------------------------------------------------------
export interface AppFullBackup {
  appName: string;
  version: string;
  exportedAt: string;
  auditsCount: number;
  audits: AuditRecord[];
  checklistTemplate: AuditBlock[];
  customStores: StoreDirectoryItem[];
  auditors: AuditorProfile[];
}

export function downloadFullAppBackup(
  audits: AuditRecord[],
  checklistTemplate: AuditBlock[],
  customStores: StoreDirectoryItem[],
  auditors: AuditorProfile[]
): void {
  const backup: AppFullBackup = {
    appName: 'Хлібні Інвестиції: Аудит Торговельної Мережі',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    auditsCount: audits.length,
    audits,
    checklistTemplate,
    customStores,
    auditors,
  };

  const jsonStr = JSON.stringify(backup, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.download = `hlibni_invest_audit_backup_${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// -------------------------------------------------------------
// GPS & Geolocation Settings
// -------------------------------------------------------------
export const ALLOW_SAVE_WITHOUT_GPS_KEY = 'retail_audit_allow_save_without_gps';
export const AUTO_GEOCODE_BY_ADDRESS_KEY = 'retail_audit_auto_geocode_by_address';

export function getAllowSaveWithoutGps(): boolean {
  try {
    const val = localStorage.getItem(ALLOW_SAVE_WITHOUT_GPS_KEY);
    if (val === null) return true; // Default: allow closing without GPS signal
    return val === 'true';
  } catch {
    return true;
  }
}

export function setAllowSaveWithoutGps(allowed: boolean): void {
  try {
    localStorage.setItem(ALLOW_SAVE_WITHOUT_GPS_KEY, String(allowed));
  } catch (e) {
    console.warn('Failed to save allowSaveWithoutGps setting:', e);
  }
}

export function getAutoGeocodeByAddress(): boolean {
  try {
    const val = localStorage.getItem(AUTO_GEOCODE_BY_ADDRESS_KEY);
    if (val === null) return true; // Default: automatically geocode from address
    return val === 'true';
  } catch {
    return true;
  }
}

export function setAutoGeocodeByAddress(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_GEOCODE_BY_ADDRESS_KEY, String(enabled));
  } catch (e) {
    console.warn('Failed to save autoGeocodeByAddress setting:', e);
  }
}
