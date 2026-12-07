import { AuditRecord, AuditBlock, AuditorProfile } from '../types/audit';
import { StoreDirectoryItem } from '../data/storesDirectory';
import { exportAuditsToExcel } from './excelExport';
import { stripPhotosFromAudits } from './storage';

export interface AppFullBackup {
  appName: string;
  version: string;
  exportedAt: string;
  auditsCount: number;
  audits: AuditRecord[];
  checklistTemplate?: AuditBlock[];
  customStores?: StoreDirectoryItem[];
  auditors?: AuditorProfile[];
}

export interface BackupSnapshot {
  id: string;
  timestamp: string;
  createdAtFormatted: string;
  type: 'manual' | 'auto';
  label: string;
  auditsCount: number;
  data: {
    audits: AuditRecord[];
    checklistTemplate?: AuditBlock[];
    customStores?: StoreDirectoryItem[];
    auditors?: AuditorProfile[];
  };
}

export interface BackupSettings {
  autoBackupEnabled: boolean;
  autoBackupOnFormSubmit: boolean;
  autoBackupIntervalHours: number;
  maxLocalSnapshots: number;
  lastAutoBackupTimestamp?: string;
}

const BACKUP_SETTINGS_KEY = 'retail_audit_backup_settings_v1';
const BACKUP_SNAPSHOTS_KEY = 'retail_audit_backup_snapshots_v1';

export const DEFAULT_BACKUP_SETTINGS: BackupSettings = {
  autoBackupEnabled: true,
  autoBackupOnFormSubmit: true,
  autoBackupIntervalHours: 24,
  maxLocalSnapshots: 10,
};

/**
 * Load backup settings from local storage
 */
export function getBackupSettings(): BackupSettings {
  try {
    const raw = localStorage.getItem(BACKUP_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_BACKUP_SETTINGS, ...parsed };
    }
  } catch (e) {
    console.warn('Failed to load backup settings:', e);
  }
  return DEFAULT_BACKUP_SETTINGS;
}

/**
 * Save backup settings
 */
export function saveBackupSettings(settings: BackupSettings): void {
  try {
    localStorage.setItem(BACKUP_SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.warn('Failed to save backup settings:', e);
  }
}

/**
 * Format ISO date for human display in Ukrainian
 */
export function formatBackupDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    return date.toLocaleString('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoString;
  }
}

/**
 * Load all stored local backup snapshots
 */
export function loadBackupSnapshots(): BackupSnapshot[] {
  try {
    const raw = localStorage.getItem(BACKUP_SNAPSHOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
      }
    }
  } catch (e) {
    console.warn('Failed to load backup snapshots:', e);
  }
  return [];
}

/**
 * Save backup snapshots list to storage, limiting to max allowed with storage quota resilience
 */
export function saveBackupSnapshots(snapshots: BackupSnapshot[]): void {
  const settings = getBackupSettings();
  const maxAllowed = Math.min(settings.maxLocalSnapshots || 10, 5);

  // Always strip heavy base64 photos from snapshot clones in localStorage to prevent filling up quota
  const lightweight = snapshots
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
    .slice(0, maxAllowed)
    .map((s) => ({
      ...s,
      data: {
        ...s.data,
        audits: stripPhotosFromAudits(s.data.audits || []),
      },
    }));

  try {
    localStorage.setItem(BACKUP_SNAPSHOTS_KEY, JSON.stringify(lightweight));
  } catch {
    try {
      localStorage.setItem(BACKUP_SNAPSHOTS_KEY, JSON.stringify(lightweight.slice(0, 2)));
    } catch {
      try {
        localStorage.removeItem(BACKUP_SNAPSHOTS_KEY);
      } catch {
        // ignore
      }
    }
  }
}

/**
 * Create a new backup snapshot (point-in-time state of the database)
 */
export function createBackupSnapshot(
  type: 'manual' | 'auto',
  label: string,
  audits: AuditRecord[],
  checklistTemplate?: AuditBlock[],
  customStores?: StoreDirectoryItem[],
  auditors?: AuditorProfile[]
): BackupSnapshot {
  const now = new Date();
  const timestamp = now.toISOString();
  const id = `backup_${type}_${now.getTime()}`;

  const snapshot: BackupSnapshot = {
    id,
    timestamp,
    createdAtFormatted: formatBackupDate(timestamp),
    type,
    label,
    auditsCount: audits.length,
    data: {
      audits: JSON.parse(JSON.stringify(audits)),
      checklistTemplate: checklistTemplate ? JSON.parse(JSON.stringify(checklistTemplate)) : undefined,
      customStores: customStores ? JSON.parse(JSON.stringify(customStores)) : undefined,
      auditors: auditors ? JSON.parse(JSON.stringify(auditors)) : undefined,
    },
  };

  const existing = loadBackupSnapshots();
  // Filter out any duplicate with identical timestamp
  const updated = [snapshot, ...existing.filter((s) => s.id !== id)];
  saveBackupSnapshots(updated);

  if (type === 'auto') {
    const settings = getBackupSettings();
    settings.lastAutoBackupTimestamp = timestamp;
    saveBackupSettings(settings);
  }

  return snapshot;
}

/**
 * Delete a specific backup snapshot by ID
 */
export function deleteBackupSnapshot(snapshotId: string): void {
  const existing = loadBackupSnapshots();
  const filtered = existing.filter((s) => s.id !== snapshotId);
  saveBackupSnapshots(filtered);
}

/**
 * Clear all stored backup snapshots
 */
export function clearAllBackupSnapshots(): void {
  try {
    localStorage.removeItem(BACKUP_SNAPSHOTS_KEY);
  } catch {}
}

/**
 * Download a backup file directly to the user's computer (.json)
 */
export function downloadBackupAsJSON(
  data: AppFullBackup | BackupSnapshot | { audits: AuditRecord[]; checklistTemplate?: AuditBlock[] },
  customFilename?: string
): void {
  const dateStr = new Date().toISOString().slice(0, 10);
  const timeStr = new Date().toTimeString().slice(0, 5).replace(':', '-');
  
  // Format standardized backup envelope
  let fullBackup: AppFullBackup;
  if ('data' in data && data.data && Array.isArray(data.data.audits)) {
    // It's a BackupSnapshot
    fullBackup = {
      appName: 'Хлібні Інвестиції: Аудит Торговельної Мережі',
      version: '1.0',
      exportedAt: data.timestamp,
      auditsCount: data.data.audits.length,
      audits: data.data.audits,
      checklistTemplate: data.data.checklistTemplate,
      customStores: data.data.customStores,
      auditors: data.data.auditors,
    };
  } else if ('audits' in data && Array.isArray(data.audits)) {
    fullBackup = {
      appName: 'Хлібні Інвестиції: Аудит Торговельної Мережі',
      version: '1.0',
      exportedAt: ('exportedAt' in data && typeof data.exportedAt === 'string') ? data.exportedAt : new Date().toISOString(),
      auditsCount: data.audits.length,
      audits: data.audits,
      checklistTemplate: (data as any).checklistTemplate,
      customStores: (data as any).customStores,
      auditors: (data as any).auditors,
    };
  } else {
    throw new Error('Недійсні дані для резервного копіювання');
  }

  const jsonStr = JSON.stringify(fullBackup, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = customFilename || `hlibni_invest_audit_back_copy_${dateStr}_${timeStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Parse and validate an uploaded backup file (.json)
 */
export function parseAndValidateBackupFile(
  jsonText: string
): { valid: boolean; data?: AppFullBackup; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Файл порожній або містить недійсний JSON.' };
    }

    // Accept either top-level audits array or nested data.audits
    let audits: AuditRecord[] | null = null;
    let checklistTemplate: AuditBlock[] | undefined = undefined;
    let customStores: StoreDirectoryItem[] | undefined = undefined;
    let auditors: AuditorProfile[] | undefined = undefined;

    if (Array.isArray(parsed.audits)) {
      audits = parsed.audits;
      checklistTemplate = Array.isArray(parsed.checklistTemplate) ? parsed.checklistTemplate : undefined;
      customStores = Array.isArray(parsed.customStores) ? parsed.customStores : undefined;
      auditors = Array.isArray(parsed.auditors) ? parsed.auditors : undefined;
    } else if (parsed.data && Array.isArray(parsed.data.audits)) {
      audits = parsed.data.audits;
      checklistTemplate = Array.isArray(parsed.data.checklistTemplate) ? parsed.data.checklistTemplate : undefined;
      customStores = Array.isArray(parsed.data.customStores) ? parsed.data.customStores : undefined;
      auditors = Array.isArray(parsed.data.auditors) ? parsed.data.auditors : undefined;
    } else if (Array.isArray(parsed)) {
      // Direct array of audits
      audits = parsed;
    }

    if (!audits || !Array.isArray(audits)) {
      return {
        valid: false,
        error: 'У файлі не знайдено масиву заповнених чек-листів (поле "audits" відсутнє).',
      };
    }

    // Validate structure of audits
    const validAudits = audits.filter(
      (a) => a && typeof a === 'object' && (a.id || a.storeNumber)
    );

    return {
      valid: true,
      data: {
        appName: parsed.appName || 'Резервна копія',
        version: parsed.version || '1.0',
        exportedAt: parsed.exportedAt || parsed.timestamp || new Date().toISOString(),
        auditsCount: validAudits.length,
        audits: validAudits,
        checklistTemplate,
        customStores,
        auditors,
      },
    };
  } catch (err: any) {
    return {
      valid: false,
      error: `Помилка розбору JSON: ${err.message || 'пошкоджений файл'}`,
    };
  }
}
