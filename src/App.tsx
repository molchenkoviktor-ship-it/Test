/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Lock, Table, PlusCircle, BarChart3, Settings, Menu, MapPin, AlertTriangle, ExternalLink } from 'lucide-react';
import { Header } from './components/Header';
import { ConsolidatedTable } from './components/ConsolidatedTable';
import { AuditForm } from './components/AuditForm';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { AuditDetailModal } from './components/AuditDetailModal';
import { AdminPinModal } from './components/AdminPinModal';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { AuditorsDirectoryModal } from './components/AuditorsDirectoryModal';
import { StoresDirectoryModal } from './components/StoresDirectoryModal';
import { AuditDynamicsReportModal } from './components/AuditDynamicsReportModal';
import { AuditGrowthReportModal } from './components/AuditGrowthReportModal';
import { AuditCoverageReportModal } from './components/AuditCoverageReportModal';
import { StoreMotivationReportModal } from './components/StoreMotivationReportModal';
import { calculateFactoryAuditCoverage } from './utils/auditCoverageService';
import { InteractiveStoresMapModal } from './components/InteractiveStoresMapModal';
import { ClearTestAuditsModal } from './components/ClearTestAuditsModal';
import { LoadingSpinner } from './components/LoadingSpinner';
import { OfflineSyncBanner } from './components/OfflineSyncBanner';
import { AuditRecord, AuditBlock, AuditorProfile } from './types/audit';
import { StoreDirectoryItem } from './data/storesDirectory';
import { PeriodType, formatDateToISO } from './utils/datePeriodUtils';
import { getBackupSettings, createBackupSnapshot } from './utils/backupService';
import {
  enqueueAuditForSync,
  initOfflineSyncListeners,
  syncPendingAuditsNow,
  getOfflineSyncState,
  resetOfflineAutoRetryCount,
} from './utils/offlineSyncManager';
import {
  loadAuditsFromStorage,
  saveAuditsToStorage,
  loadAuditsFromIndexedDB,
  resetAuditsToDemo,
  exportAuditsAsCSV,
  exportAuditsToExcel,
  loadChecklistTemplateFromStorage,
  saveChecklistTemplateToStorage,
  resetChecklistTemplateToDefault,
  loadCustomStoresFromStorage,
  saveCustomStoresToStorage,
  loadAuditDraft,
  clearAuditDraft,
  loadAuditorsFromStorage,
  saveAuditorsToStorage,
  getSavedDeviceAuditor,
  setSavedDeviceAuditor,
  isProtectedAuditorName,
  isDeviceAuthorizedForProtectedAuditor,
  setDeviceAuthorizedForProtectedAuditor,
  deduplicateAuditors,
  getDeletedAuditIds,
  recordDeletedAuditIds,
  isTestAudit,
  deleteAuditsFromIndexedDB,
  saveAuditsToIndexedDB,
  DELETED_AUDIT_IDS_KEY,
} from './utils/storage';
import { MOCK_AUDITS } from './data/mockAudits';
import {
  syncAuditsViaManifest,
  auditHasInlinePhotos,
  mergePhotosIntoAudit,
  stripLegacyPhotosInCloud,
  getLastCloudSyncMs,
  getLocalManifestMap,
  AUTO_SYNC_COOLDOWN_MS,
  saveAuditToCloud,
  saveMultipleAuditsToCloud,
  deleteAuditFromCloud,
  deleteMultipleAuditsFromCloud,
  seedInitialAuditsIfEmpty,
  fetchChecklistTemplateCached,
  saveChecklistTemplateToCloud,
  fetchCustomStoresCached,
  saveCustomStoreToCloud,
  deleteCustomStoreFromCloud,
  fetchAdminPinCached,
  saveAdminPinToCloud,
  fetchAuditorsCached,
  saveAuditorsToCloud,
  rollbackCloudDatabase,
  subscribeToQuotaExceeded,
  isFirestoreQuotaExceeded,
  clearQuotaExceededForManualRetry,
} from './firebase/firebase';

export default function App() {
  const [audits, setAudits] = useState<AuditRecord[]>(() => loadAuditsFromStorage());

  // Active Tab state with automatic recovery if browser reloads during a phone call
  const [activeTab, setActiveTabState] = useState<'table' | 'form' | 'analytics' | 'settings'>(() => {
    // Check localStorage first
    const saved = localStorage.getItem('retail_audit_active_tab');
    if (saved === 'form' || saved === 'table' || saved === 'analytics' || saved === 'settings') {
      return saved as 'table' | 'form' | 'analytics' | 'settings';
    }
    // If there is an active in-progress audit draft, automatically resume the form!
    const draft = loadAuditDraft();
    if (draft) {
      return 'form';
    }
    return 'table';
  });

  const setActiveTab = (tab: 'table' | 'form' | 'analytics' | 'settings') => {
    setActiveTabState(tab);
    localStorage.setItem('retail_audit_active_tab', tab);
  };

  const [editingAudit, setEditingAuditState] = useState<AuditRecord | null>(() => {
    const savedEditingId = localStorage.getItem('retail_audit_editing_id');
    if (savedEditingId) {
      const savedAudits = loadAuditsFromStorage();
      const found = savedAudits.find((a) => a.id === savedEditingId);
      if (found) return found;
    }
    const draft = loadAuditDraft();
    if (draft?.editingAuditId) {
      const savedAudits = loadAuditsFromStorage();
      return savedAudits.find((a) => a.id === draft.editingAuditId) || null;
    }
    return null;
  });

  const setEditingAudit = (audit: AuditRecord | null) => {
    setEditingAuditState(audit);
    if (audit?.id) {
      localStorage.setItem('retail_audit_editing_id', audit.id);
    } else {
      localStorage.removeItem('retail_audit_editing_id');
    }
  };

  const [viewingAudit, setViewingAudit] = useState<AuditRecord | null>(null);
  const [isCloudConnected, setIsCloudConnected] = useState(!isFirestoreQuotaExceeded());
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(() => isFirestoreQuotaExceeded());
  const [isQuotaBannerDismissed, setIsQuotaBannerDismissed] = useState(false);

  // Administrator role & PIN protection state (Option A)
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    return sessionStorage.getItem('retail_audit_admin') === 'true';
  });
  const [adminPin, setAdminPin] = useState<string>(() => {
    return localStorage.getItem('retail_audit_admin_pin') || '2026';
  });
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [pendingAdminAction, setPendingAdminAction] = useState<{
    action: () => void;
    description: string;
  } | null>(null);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isAuditorsModalOpen, setIsAuditorsModalOpen] = useState(false);
  const [isStoresModalOpen, setIsStoresModalOpen] = useState(false);
  const [storeToEditInModal, setStoreToEditInModal] = useState<StoreDirectoryItem | null>(null);
  const [isDynamicsReportOpen, setIsDynamicsReportOpen] = useState(false);
  const [isGrowthReportOpen, setIsGrowthReportOpen] = useState(false);
  const [isCoverageReportOpen, setIsCoverageReportOpen] = useState(false);
  const [isMotivationReportOpen, setIsMotivationReportOpen] = useState(false);
  const [isStoresMapOpen, setIsStoresMapOpen] = useState(false);
  const [isMainMenuOpen, setIsMainMenuOpen] = useState(false);
  const [isClearTestModalOpen, setIsClearTestModalOpen] = useState(false);

  // Dynamic checklist template and custom stores
  const [checklistTemplate, setChecklistTemplate] = useState<AuditBlock[]>(() =>
    loadChecklistTemplateFromStorage()
  );
  const [customStores, setCustomStores] = useState<StoreDirectoryItem[]>(() =>
    loadCustomStoresFromStorage()
  );

  // Auditors directory and current device auditor profile
  const [auditors, setAuditors] = useState<AuditorProfile[]>(() => loadAuditorsFromStorage());
  const [isOwnerAuthorized, setIsOwnerAuthorized] = useState<boolean>(() =>
    isDeviceAuthorizedForProtectedAuditor()
  );
  const [pendingAuditorAuth, setPendingAuditorAuth] = useState<{
    targetName: string;
    onSuccess?: () => void;
  } | null>(null);

  const [deviceAuditor, setDeviceAuditorState] = useState<string>(() => {
    const saved = getSavedDeviceAuditor();
    if (saved) return saved;
    try {
      const tg = (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { first_name?: string; last_name?: string } } } } })?.Telegram?.WebApp?.initDataUnsafe?.user;
      if (tg?.first_name) {
        return `${tg.first_name} ${tg.last_name || ''}`.trim();
      }
    } catch {
      // outside telegram
    }
    return '';
  });

  const [isMigratingPhotos, setIsMigratingPhotos] = useState<boolean>(false);
  const [photoMigrationNotice, setPhotoMigrationNotice] = useState<string | null>(null);
  const auditsRef = React.useRef<AuditRecord[]>(audits);

  useEffect(() => {
    auditsRef.current = audits;
  }, [audits]);

  const handleSetDeviceAuditor = (name: string) => {
    setDeviceAuditorState(name);
    setSavedDeviceAuditor(name);
  };

  const handleRequestSetAuditor = (targetName: string, onSuccess?: () => void) => {
    if (isProtectedAuditorName(targetName)) {
      if (!isOwnerAuthorized && !isAdmin) {
        setPendingAuditorAuth({
          targetName,
          onSuccess: () => {
            setIsOwnerAuthorized(true);
            setDeviceAuthorizedForProtectedAuditor(true);
            handleSetDeviceAuditor(targetName);
            if (onSuccess) onSuccess();
          },
        });
        setIsAdminModalOpen(true);
        return;
      }
    }
    handleSetDeviceAuditor(targetName);
    if (onSuccess) onSuccess();
  };

  const handleDeauthorizeOwner = () => {
    setDeviceAuthorizedForProtectedAuditor(false);
    setIsOwnerAuthorized(false);
    handleSetDeviceAuditor('');
  };

  const handleSaveAuditors = async (updatedAuditors: AuditorProfile[]) => {
    const cleanList = deduplicateAuditors(updatedAuditors);
    setAuditors(cleanList);
    saveAuditorsToStorage(cleanList);
    try {
      await saveAuditorsToCloud(cleanList);
    } catch (err) {
      console.warn('Failed to sync auditors to cloud:', err);
    }
  };

  const handleRegisterAuditor = async (newAuditor: AuditorProfile, setAsDevice: boolean) => {
    const cleanNew: AuditorProfile = {
      ...newAuditor,
      id: newAuditor.id || `auditor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fullName: newAuditor.fullName.trim(),
    };
    const exists = auditors.some(
      (a) => a.fullName.trim().toLowerCase() === cleanNew.fullName.toLowerCase()
    );
    const updated = exists
      ? auditors.map((a) =>
          a.fullName.trim().toLowerCase() === cleanNew.fullName.toLowerCase() ? cleanNew : a
        )
      : [...auditors, cleanNew];
    const cleanList = deduplicateAuditors(updated);
    await handleSaveAuditors(cleanList);
    if (setAsDevice) {
      handleSetDeviceAuditor(cleanNew.fullName);
    }
  };

  // Data period filter (configured in Settings menu, applied to main table)
  const [periodType, setPeriodType] = useState<PeriodType>('all');
  const [customStartDate, setCustomStartDate] = useState(() => {
    const d = new Date();
    return formatDateToISO(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [customEndDate, setCustomEndDate] = useState(() => {
    const d = new Date();
    return formatDateToISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  });

  // Cloud & Firebase synchronization status for user visibility
  const [isSyncing, setIsSyncing] = useState(true);
  const [syncMessage, setSyncMessage] = useState('Синхронізація з Firebase...');
  const [syncSubMessage, setSyncSubMessage] = useState<string | undefined>('Завантаження актуальних даних');
  const [isSyncOverlay, setIsSyncOverlay] = useState(false);

  // Helper to merge fetched cloud audits into local state, preserving local pending edits & cached photos
  const mergeCloudAuditsIntoState = React.useCallback(
    (cloudAudits: AuditRecord[], deletedRemoteIds: string[] = []) => {
      if ((!cloudAudits || cloudAudits.length === 0) && deletedRemoteIds.length === 0) return;
      const remoteDeletedSet = new Set(deletedRemoteIds);
      if (deletedRemoteIds.length > 0) {
        deleteAuditsFromIndexedDB(deletedRemoteIds).catch(() => {});
      }
      setAudits((prev) => {
        const deleted = getDeletedAuditIds();
        const cleanCloud = (cloudAudits || []).filter(
          (a) => !deleted.has(a.id) && !remoteDeletedSet.has(a.id)
        );
        const map = new Map<string, AuditRecord>();
        // Keep existing local cached audits first (from IndexedDB / previous syncs)
        prev.forEach((local) => {
          if (!deleted.has(local.id) && !remoteDeletedSet.has(local.id)) {
            map.set(local.id, local);
          }
        });
        // Apply incoming cloud records (preserving local pending edits & already-cached photos)
        cleanCloud.forEach((cloudRec) => {
          const existing = map.get(cloudRec.id);
          if (existing && existing.syncStatus === 'pending') {
            return;
          }
          let nextRec: AuditRecord = { ...cloudRec, syncStatus: 'synced' };
          // Keep already-cached local photos from IndexedDB even though cloud docs are photo-free
          if (
            existing &&
            auditHasInlinePhotos(existing) &&
            !auditHasInlinePhotos(nextRec)
          ) {
            const existingPhotosByItem: Record<string, string[]> = {};
            existing.blocks?.forEach((b) =>
              b.items?.forEach((it) => {
                if (it.photos && it.photos.length > 0) {
                  existingPhotosByItem[it.id] = it.photos;
                }
              })
            );
            nextRec = mergePhotosIntoAudit(nextRec, existingPhotosByItem);
          }
          map.set(cloudRec.id, nextRec);
        });
        return Array.from(map.values()).sort((a, b) => {
          const timeA = `${a.date || ''}T${a.time || '00:00'}`;
          const timeB = `${b.date || ''}T${b.time || '00:00'}`;
          return timeB.localeCompare(timeA);
        });
      });
    },
    []
  );

  const handleViewAudit = React.useCallback((audit: AuditRecord) => {
    setViewingAudit(audit);
  }, []);

  // Zero-Scan Manifest Synchronization (ZERO collection scans, ZERO permanent onSnapshot listeners!)
  // Reads 1 tiny `settings/sync_manifest` doc (~2-3 Read Units) and fetches ONLY changed audit IDs.
  const runZeroScanSync = React.useCallback(
    async (options?: {
      forceDirectories?: boolean;
      showOverlay?: boolean;
      existingIds?: Set<string>;
      manualTrigger?: boolean;
    }) => {
      if (options?.manualTrigger) {
        clearQuotaExceededForManualRetry();
        resetOfflineAutoRetryCount();
      }
      if (isFirestoreQuotaExceeded()) {
        setIsCloudConnected(false);
        setIsSyncing(false);
        return;
      }

      const showOverlay = Boolean(options?.showOverlay);
      const forceDirs = Boolean(options?.forceDirectories);

      setIsSyncing(true);
      setIsSyncOverlay(showOverlay);
      setSyncMessage('Синхронізація з Firebase...');
      setSyncSubMessage('Перевірка змін за маніфестом (економний режим)');

      try {
        await seedInitialAuditsIfEmpty(MOCK_AUDITS);

        // Fetch rarely changing settings/directories only if local TTL cache expired (or forced)
        const [cloudTemplate, cloudStores, cloudPin, cloudAuditors] = await Promise.all([
          fetchChecklistTemplateCached(forceDirs),
          fetchCustomStoresCached(forceDirs),
          fetchAdminPinCached(forceDirs),
          fetchAuditorsCached(forceDirs),
        ]);

        if (cloudTemplate && cloudTemplate.length > 0) {
          setChecklistTemplate(cloudTemplate);
          saveChecklistTemplateToStorage(cloudTemplate);
        }
        if (cloudStores) {
          setCustomStores(cloudStores);
          saveCustomStoresToStorage(cloudStores);
        }
        if (cloudPin && cloudPin.trim()) {
          setAdminPin(cloudPin.trim());
          localStorage.setItem('retail_audit_admin_pin', cloudPin.trim());
        }
        if (cloudAuditors && cloudAuditors.length > 0) {
          setAuditors(cloudAuditors);
          saveAuditorsToStorage(cloudAuditors);
        }

        const localIds = options?.existingIds || new Set(auditsRef.current.map((a) => a.id));
        const syncRes = await syncAuditsViaManifest(localIds, false);

        if (syncRes.fetchedAudits.length > 0 || syncRes.deletedIds.length > 0) {
          mergeCloudAuditsIntoState(syncRes.fetchedAudits, syncRes.deletedIds);
        }
        setIsCloudConnected(true);
      } catch (err) {
        console.warn('Cloud sync fell back to local cache:', err);
        setIsCloudConnected(false);
      } finally {
        setTimeout(() => {
          setIsSyncing(false);
          setIsSyncOverlay(false);
          setSyncSubMessage(undefined);
        }, 350);
      }
    },
    [mergeCloudAuditsIntoState]
  );

  // Startup lifecycle: 1) Hydrate local IndexedDB first -> 2) Run zero-scan manifest diff sync
  useEffect(() => {
    let isMounted = true;

    const unsubscribeQuota = subscribeToQuotaExceeded((exceeded) => {
      setIsQuotaExceeded(exceeded);
      if (exceeded) {
        setIsCloudConnected(false);
        setIsSyncing(false);
      }
    });

    const initAppData = async () => {
      const localIds = new Set<string>(auditsRef.current.map((a) => a.id));

      // Step 1: Hydrate full audits with photos from local IndexedDB first (0 Firestore reads!)
      try {
        const idbAudits = await loadAuditsFromIndexedDB();
        if (isMounted && idbAudits && idbAudits.length > 0) {
          const deleted = getDeletedAuditIds();
          const cleanIdb = idbAudits.filter((a) => !deleted.has(a.id));
          cleanIdb.forEach((a) => localIds.add(a.id));
          setAudits((prev) => {
            const map = new Map<string, AuditRecord>();
            cleanIdb.forEach((a) => map.set(a.id, a));
            prev.forEach((p) => {
              if (deleted.has(p.id)) return;
              const existing = map.get(p.id);
              if (!existing) {
                map.set(p.id, p);
              } else {
                const existingPhotos = auditHasInlinePhotos(existing);
                const pPhotos = auditHasInlinePhotos(p);
                if (existingPhotos && !pPhotos) {
                  map.set(p.id, { ...p, blocks: existing.blocks });
                } else {
                  map.set(p.id, p);
                }
              }
            });
            return Array.from(map.values()).sort((a, b) => {
              const timeA = `${a.date || ''}T${a.time || '00:00'}`;
              const timeB = `${b.date || ''}T${b.time || '00:00'}`;
              return timeB.localeCompare(timeA);
            });
          });
        }
      } catch {
        // IndexedDB unavailable
      }

      if (!isMounted) return;

      // Step 2: Skip automatic Firebase requests on page reload (F5) if already synced within 2 hours
      // or if daily quota is already marked exhausted until 00:00 PST.
      // User can always click "Оновити" in the header for instant manual sync (~2-3 Read Units).
      const hasSyncedManifest = Object.keys(getLocalManifestMap()).length > 0;
      const lastSyncMs = getLastCloudSyncMs();
      const withinCooldown =
        hasSyncedManifest && lastSyncMs > 0 && Date.now() - lastSyncMs < AUTO_SYNC_COOLDOWN_MS;

      if (withinCooldown || isFirestoreQuotaExceeded()) {
        setIsSyncing(false);
        return;
      }

      // First launch on a new device OR >2 hours since last sync -> lightweight manifest check
      await runZeroScanSync({ existingIds: localIds });
    };

    initAppData();

    // Initialize Telegram Web App if running inside Telegram
    try {
      const tg = (window as unknown as {
        Telegram?: {
          WebApp?: {
            ready: () => void;
            expand: () => void;
            enableClosingConfirmation?: () => void;
          };
        };
      })?.Telegram?.WebApp;
      if (tg) {
        tg.ready();
        tg.expand();
        if (typeof tg.enableClosingConfirmation === 'function') {
          tg.enableClosingConfirmation();
        }
      }
    } catch {
      // outside telegram
    }

    return () => {
      isMounted = false;
      unsubscribeQuota();
    };
  }, [runZeroScanSync]);

  // One-click admin cleanup to strip heavy legacy Base64 photos from existing Firestore `audits` docs
  const handleOptimizeCloudPhotos = async () => {
    if (isFirestoreQuotaExceeded() || isMigratingPhotos) return;
    setIsMigratingPhotos(true);
    setIsSyncing(true);
    setIsSyncOverlay(true);
    setSyncMessage('Очищення важких фото в базі Firebase...');
    setSyncSubMessage('Зменшення розміру хмарної бази для економії денного ліміту');
    try {
      const res = await stripLegacyPhotosInCloud((done, total) => {
        setSyncSubMessage(`Оброблено ${done} із ${total} аудитів...`);
      });
      setPhotoMigrationNotice(
        res.cleanedCount > 0
          ? `Очищено ${res.cleanedCount} аудитів у Firebase (полегшено на ~${(res.savedKb / 1024).toFixed(1)} МБ).`
          : 'Усі аудити у Firebase вже легкі — важких вбудованих фото не знайдено.'
      );
      setTimeout(() => setPhotoMigrationNotice(null), 8000);
    } catch (err) {
      console.warn('Failed to clean legacy cloud photos:', err);
    } finally {
      setIsMigratingPhotos(false);
      setTimeout(() => {
        setIsSyncing(false);
        setIsSyncOverlay(false);
        setSyncSubMessage(undefined);
      }, 500);
    }
  };

  const handleOpenAdminModal = (onSuccessAction?: () => void, description?: string) => {
    if (isAdmin) {
      if (onSuccessAction) onSuccessAction();
      return;
    }
    setPendingAuditorAuth(null);
    if (onSuccessAction) {
      setPendingAdminAction({
        action: onSuccessAction,
        description: description || 'Для виконання адміністративної дії',
      });
    } else {
      setPendingAdminAction({
        action: () => setActiveTab('settings'),
        description: 'Для доступу до налаштувань мережі',
      });
    }
    setIsAdminModalOpen(true);
  };

  const handleAdminSuccess = () => {
    setIsAdmin(true);
    setIsOwnerAuthorized(true);
    setDeviceAuthorizedForProtectedAuditor(true);
    sessionStorage.setItem('retail_audit_admin', 'true');
    setIsAdminModalOpen(false);

    if (pendingAuditorAuth) {
      if (pendingAuditorAuth.onSuccess) {
        pendingAuditorAuth.onSuccess();
      } else {
        handleSetDeviceAuditor(pendingAuditorAuth.targetName);
      }
      setPendingAuditorAuth(null);
    } else if (pendingAdminAction) {
      pendingAdminAction.action();
      setPendingAdminAction(null);
    }
  };

  const handleAdminLogout = () => {
    setIsAdmin(false);
    sessionStorage.removeItem('retail_audit_admin');
    if (activeTab === 'settings') {
      setActiveTab('table');
    }
  };

  const handleChangeAdminPin = async (newPin: string) => {
    setAdminPin(newPin);
    localStorage.setItem('retail_audit_admin_pin', newPin);
    await saveAdminPinToCloud(newPin);
  };

  // Also sync to local storage & IndexedDB as offline cache
  useEffect(() => {
    saveAuditsToStorage(audits);
  }, [audits]);

  // Mobile offline network status & automatic sync upon reconnection
  useEffect(() => {
    const cleanup = initOfflineSyncListeners((syncedCount) => {
      console.log(`[OfflineSync] Automatically synced ${syncedCount} audits upon reconnection`);
      setAudits(loadAuditsFromStorage());
    });
    return cleanup;
  }, []);

  // Automatic Scheduled Backup check (runs on mount or once a day)
  useEffect(() => {
    const backupCfg = getBackupSettings();
    if (backupCfg.autoBackupEnabled && audits.length > 0) {
      const lastTs = backupCfg.lastAutoBackupTimestamp
        ? new Date(backupCfg.lastAutoBackupTimestamp).getTime()
        : 0;
      const hoursSince = (Date.now() - lastTs) / (1000 * 60 * 60);
      if (hoursSince >= backupCfg.autoBackupIntervalHours || !lastTs) {
        createBackupSnapshot(
          'auto',
          `Авто-бекап за розкладом (${audits.length} чек-листів)`,
          audits,
          checklistTemplate,
          customStores,
          auditors
        );
      }
    }
  }, []);

  const handleNewAudit = () => {
    setEditingAudit(null);
    setActiveTab('form');
  };

  const handleEditAudit = (audit: AuditRecord) => {
    setEditingAudit(audit);
    setActiveTab('form');
  };

  const handleSaveAudit = async (audit: AuditRecord) => {
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const recordToSave: AuditRecord = {
      ...audit,
      syncStatus: isOnline ? 'synced' : 'pending',
      lastSyncedAt: isOnline ? new Date().toISOString() : undefined,
      updatedAt: new Date().toISOString(),
    };

    // 1. Immediate local persistence
    setAudits((prev) => {
      const exists = prev.some((a) => a.id === recordToSave.id);
      return exists ? prev.map((a) => (a.id === recordToSave.id ? recordToSave : a)) : [recordToSave, ...prev];
    });

    // Auto-update GPS coordinates of the current retail outlet in the store directory
    if (typeof recordToSave.latitude === 'number' && typeof recordToSave.longitude === 'number') {
      setCustomStores((prevStores) => {
        const cleanName = recordToSave.storeName.trim().toLowerCase();
        const cleanNum = recordToSave.storeNumber?.trim().toLowerCase();
        const matchIdx = prevStores.findIndex(
          (s) =>
            s.factory === recordToSave.factory &&
            (s.storeName.toLowerCase() === cleanName || (cleanNum && s.storeNumber?.toLowerCase() === cleanNum))
        );

        if (matchIdx >= 0) {
          const existingStore = prevStores[matchIdx];
          const latDiff = Math.abs((existingStore.latitude ?? 0) - recordToSave.latitude!);
          const lngDiff = Math.abs((existingStore.longitude ?? 0) - recordToSave.longitude!);
          // Skip redundant cloud write if GPS coordinates are already saved within ~15m
          if (
            typeof existingStore.latitude === 'number' &&
            typeof existingStore.longitude === 'number' &&
            latDiff < 0.00015 &&
            lngDiff < 0.00015
          ) {
            return prevStores;
          }
          const updatedStore: StoreDirectoryItem = {
            ...existingStore,
            latitude: recordToSave.latitude,
            longitude: recordToSave.longitude,
            gpsAccuracy: recordToSave.gpsAccuracy,
            gpsUpdatedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          const nextList = [...prevStores];
          nextList[matchIdx] = updatedStore;
          saveCustomStoresToStorage(nextList);
          saveCustomStoreToCloud(updatedStore).catch(() => {});
          return nextList;
        } else {
          const newStoreEntry: StoreDirectoryItem = {
            id: `store_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            factory: recordToSave.factory || 'ТОВ "Перший столичний хлібозавод"',
            storeName: recordToSave.storeName,
            storeNumber: recordToSave.storeNumber,
            city: recordToSave.city,
            address: recordToSave.address,
            latitude: recordToSave.latitude,
            longitude: recordToSave.longitude,
            gpsAccuracy: recordToSave.gpsAccuracy,
            gpsUpdatedAt: new Date().toISOString(),
            isCustom: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          const nextList = [newStoreEntry, ...prevStores];
          saveCustomStoresToStorage(nextList);
          saveCustomStoreToCloud(newStoreEntry).catch(() => {});
          return nextList;
        }
      });
    }

    clearAuditDraft();
    setEditingAudit(null);
    setActiveTab('table');

    // 2. If offline, enqueue for background sync
    if (!isOnline) {
      enqueueAuditForSync(recordToSave);
      setSyncMessage('Збережено на телефоні (Офлайн)');
      setSyncSubMessage('Дані буде автоматично передано при появі зв’язку');
      // Automatic Back Copy (Snapshot) trigger on form save/submit
      const backupCfg = getBackupSettings();
      if (backupCfg.autoBackupEnabled && backupCfg.autoBackupOnFormSubmit) {
        setTimeout(() => {
          setAudits((currentList) => {
            createBackupSnapshot(
              'auto',
              `Офлайн-бекап ТТ №${audit.storeNumber} (${audit.storeName})`,
              currentList,
              checklistTemplate,
              customStores,
              auditors
            );
            return currentList;
          });
        }, 600);
      }
      return;
    }

    // 3. Save to Firestore central cloud
    setIsSyncing(true);
    setSyncMessage('Збереження перевірки в Firebase...');
    setSyncSubMessage(`${audit.storeName} (${audit.storeNumber})`);
    setIsSyncOverlay(false);
    try {
      await saveAuditToCloud(recordToSave);
    } catch (err) {
      console.warn('Network issue while saving to cloud. Enqueuing for offline sync:', err);
      enqueueAuditForSync(recordToSave);
      setSyncMessage('Збережено локально (Офлайн)');
      setSyncSubMessage('Зв’язок перервано. Чек-лист буде передано при відновленні мережі');
    } finally {
      setTimeout(() => {
        setIsSyncing(false);
        setSyncSubMessage(undefined);
      }, 700);
    }

    // 3. Automatic Back Copy (Snapshot) trigger on form save/submit
    const backupCfg = getBackupSettings();
    if (backupCfg.autoBackupEnabled && backupCfg.autoBackupOnFormSubmit) {
      setTimeout(() => {
        setAudits((currentList) => {
          createBackupSnapshot(
            'auto',
            `Авто-бекап після збереження ТТ №${audit.storeNumber} (${audit.storeName})`,
            currentList,
            checklistTemplate,
            customStores,
            auditors
          );
          return currentList;
        });
      }, 600);
    }
  };

  const handleRollbackAudits = async (targetAudits: AuditRecord[], mode: 'replace' | 'merge') => {
    setIsSyncing(true);
    setSyncMessage(mode === 'replace' ? 'Виконання повного відкату бази...' : 'Об’єднання з копією бази...');
    setSyncSubMessage(`${targetAudits.length} чек-листів`);
    setIsSyncOverlay(true);

    try {
      let finalAudits: AuditRecord[];
      if (mode === 'replace') {
        finalAudits = targetAudits;
        // Rollback cloud database: delete non-target and write target
        await rollbackCloudDatabase(targetAudits);
      } else {
        const map = new Map<string, AuditRecord>();
        audits.forEach((a) => map.set(a.id, a));
        targetAudits.forEach((a) => map.set(a.id, a));
        finalAudits = Array.from(map.values()).sort((a, b) => {
          const timeA = new Date(`${a.date}T${a.time || '00:00'}`).getTime();
          const timeB = new Date(`${b.date}T${b.time || '00:00'}`).getTime();
          return timeB - timeA;
        });
        await saveMultipleAuditsToCloud(targetAudits);
      }

      setAudits(finalAudits);
      saveAuditsToStorage(finalAudits);
    } catch (err) {
      console.warn('Failed to rollback audits in cloud (preserved locally):', err);
    } finally {
      setTimeout(() => {
        setIsSyncing(false);
        setIsSyncOverlay(false);
        setSyncSubMessage(undefined);
      }, 800);
    }
  };

  const handleImportAudits = async (importedList: AuditRecord[]) => {
    if (!importedList || importedList.length === 0) return;
    
    // Show full-screen sync overlay during bulk import
    setIsSyncing(true);
    setIsSyncOverlay(true);
    setSyncMessage('Імпорт даних у Firebase...');
    setSyncSubMessage(`Збереження ${importedList.length} перевірок у центральну хмару`);

    // Merge into local list (avoiding duplicate IDs)
    setAudits((prev) => {
      const map = new Map<string, AuditRecord>();
      prev.forEach((a) => map.set(a.id, a));
      importedList.forEach((a) => map.set(a.id, a));
      const merged = Array.from(map.values()).sort((a, b) => {
        const timeA = new Date(`${a.date}T${a.time || '00:00'}`).getTime();
        const timeB = new Date(`${b.date}T${b.time || '00:00'}`).getTime();
        return timeB - timeA;
      });
      return merged;
    });

    // Sync all imported records to central cloud
    try {
      await saveMultipleAuditsToCloud(importedList);
    } catch (err) {
      console.warn('Failed to sync imported audits to cloud (saved locally):', err);
    } finally {
      setTimeout(() => {
        setIsSyncing(false);
        setIsSyncOverlay(false);
        setSyncSubMessage(undefined);
      }, 1000);
    }
  };

  const handleDeleteAudit = async (auditId: string) => {
    recordDeletedAuditIds([auditId]);
    deleteAuditsFromIndexedDB([auditId]).catch(() => {});
    setAudits((prev) => prev.filter((a) => a.id !== auditId));
    if (viewingAudit?.id === auditId) {
      setViewingAudit(null);
    }

    setIsSyncing(true);
    setSyncMessage('Видалення з Firebase...');
    setSyncSubMessage(undefined);
    setIsSyncOverlay(false);
    try {
      await deleteAuditFromCloud(auditId);
    } catch (err) {
      console.warn('Failed to delete audit from cloud database (deleted locally):', err);
    } finally {
      setTimeout(() => setIsSyncing(false), 600);
    }
  };

  const handleDeleteMultipleAudits = async (auditIds: string[]) => {
    if (!auditIds || auditIds.length === 0) return;
    recordDeletedAuditIds(auditIds);
    deleteAuditsFromIndexedDB(auditIds).catch(() => {});
    setAudits((prev) => prev.filter((a) => !auditIds.includes(a.id)));
    if (viewingAudit && auditIds.includes(viewingAudit.id)) {
      setViewingAudit(null);
    }

    setIsSyncing(true);
    setSyncMessage(`Видалення ${auditIds.length} перевірок з Firebase...`);
    setIsSyncOverlay(false);
    try {
      await deleteMultipleAuditsFromCloud(auditIds);
    } catch (err) {
      console.warn('Failed to delete multiple audits from cloud (deleted locally):', err);
    } finally {
      setTimeout(() => setIsSyncing(false), 800);
    }
  };

  const testAudits = React.useMemo(() => audits.filter((a) => isTestAudit(a)), [audits]);
  const testAuditsCount = testAudits.length;

  const handleOpenClearTestModal = () => {
    if (isAdmin) {
      setIsClearTestModalOpen(true);
    } else {
      handleOpenAdminModal(
        () => setIsClearTestModalOpen(true),
        'Для очищення тестових перевірок потрібні права адміністратора'
      );
    }
  };

  const handleDeleteTestAudits = async () => {
    if (testAudits.length === 0) {
      return;
    }
    await handleDeleteMultipleAudits(testAudits.map((a) => a.id));
    setIsClearTestModalOpen(false);
  };

  const handleResetDemo = async () => {
    // 1. Clear deleted markers so none of the 62 mock audits are filtered out
    try {
      localStorage.removeItem(DELETED_AUDIT_IDS_KEY);
      localStorage.setItem('retail_audit_app_initialized_v2', 'true');
    } catch {}

    // 2. Load demo audits and set React state immediately
    const demo = resetAuditsToDemo();
    setAudits(demo);

    setIsSyncing(true);
    setSyncMessage('Відновлення 62 перевірок...');
    setSyncSubMessage('Збереження в локальній базі та синхронізація');

    // 3. Save to IndexedDB
    try {
      await saveAuditsToIndexedDB(demo);
    } catch (e) {
      console.warn('Failed to save demo audits to IndexedDB:', e);
    }

    // 4. Batch sync to Firestore cloud (if connected)
    try {
      await saveMultipleAuditsToCloud(demo);
    } catch (e) {
      console.warn('Cloud sync skipped (saved locally):', e);
    } finally {
      setTimeout(() => setIsSyncing(false), 500);
    }
  };

  // Checklist template handlers
  const handleSaveChecklistTemplate = async (newBlocks: AuditBlock[]) => {
    setChecklistTemplate(newBlocks);
    saveChecklistTemplateToStorage(newBlocks);
    setIsSyncing(true);
    setSyncMessage('Оновлення чек-листа в Firebase...');
    setIsSyncOverlay(false);
    try {
      await saveChecklistTemplateToCloud(newBlocks);
    } catch (err) {
      console.error('Failed to save checklist template to cloud:', err);
    } finally {
      setTimeout(() => setIsSyncing(false), 700);
    }
  };

  const handleResetChecklistTemplate = async () => {
    const defaultTpl = resetChecklistTemplateToDefault();
    setChecklistTemplate(defaultTpl);
    setIsSyncing(true);
    setSyncMessage('Скидання чек-листа в Firebase...');
    try {
      await saveChecklistTemplateToCloud(defaultTpl);
    } catch (err) {
      console.error('Failed to reset checklist template in cloud:', err);
    } finally {
      setTimeout(() => setIsSyncing(false), 700);
    }
  };

  // Custom stores handlers
  const handleOpenStoresDirectory = (storeToEdit?: StoreDirectoryItem | null) => {
    setStoreToEditInModal(storeToEdit || null);
    if (!isAdmin) {
      handleOpenAdminModal(
        () => {
          setIsStoresModalOpen(true);
        },
        'Для редагування довідника ТТ та проставлення номерів потрібні права адміністратора'
      );
    } else {
      setIsStoresModalOpen(true);
    }
  };

  const handleSaveStore = async (store: StoreDirectoryItem) => {
    const id = store.id || `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const storeToSave = { ...store, id };
    const existingIndex = customStores.findIndex((s) => s.id === id);
    let updated: StoreDirectoryItem[];
    if (existingIndex >= 0) {
      updated = [...customStores];
      updated[existingIndex] = storeToSave;
    } else {
      updated = [storeToSave, ...customStores];
    }
    setCustomStores(updated);
    saveCustomStoresToStorage(updated);
    try {
      await saveCustomStoreToCloud(storeToSave);
    } catch (err) {
      console.error('Failed to save store to cloud:', err);
    }
  };

  const handleAddCustomStore = async (store: StoreDirectoryItem) => {
    await handleSaveStore(store);
  };

  const handleDeleteCustomStore = async (storeId: string) => {
    const updated = customStores.filter((s) => s.id !== storeId);
    setCustomStores(updated);
    saveCustomStoresToStorage(updated);
    try {
      await deleteCustomStoreFromCloud(storeId);
    } catch (err) {
      console.error('Failed to delete store from cloud:', err);
    }
  };

  const handleExportCSV = () => {
    exportAuditsToExcel(audits);
  };

  const handlePrintAudit = (audit: AuditRecord) => {
    handleViewAudit(audit);
    setTimeout(() => {
      window.print();
    }, 350);
  };

  const handleOpenMotivationReport = () => {
    if (isAdmin) {
      setIsMotivationReportOpen(true);
    } else {
      handleOpenAdminModal(
        () => setIsMotivationReportOpen(true),
        'Для доступу до звіту мотивації ТТ потрібні права адміністратора'
      );
    }
  };

  // Current month coverage progress badge for Main Menu
  const currentMonthCoverageProgress = useMemo(() => {
    const now = new Date();
    const startStr = formatDateToISO(new Date(now.getFullYear(), now.getMonth(), 1));
    const endStr = formatDateToISO(now);
    const data = calculateFactoryAuditCoverage(audits, customStores, startStr, endStr);
    return {
      audited: data.totalAuditedStores,
      total: data.totalStores,
    };
  }, [audits, customStores]);

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans relative selection:bg-blue-500 selection:text-white">
      {/* iOS Ambient Background Lighting for Glassmorphism Depth */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0 no-print" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-blue-400/15 rounded-full blur-3xl" />
        <div className="absolute top-1/4 -right-24 w-[450px] h-[450px] bg-indigo-300/15 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-1/3 w-[520px] h-[520px] bg-sky-200/25 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onNewAudit={handleNewAudit}
        onExportCSV={handleExportCSV}
        onOpenBackup={() => setIsBackupModalOpen(true)}
        onResetDemo={handleResetDemo}
        auditCount={audits.length}
        isCloudConnected={isCloudConnected}
        isSyncing={isSyncing}
        isAdmin={isAdmin}
        onOpenAdminModal={(action, desc) => handleOpenAdminModal(action, desc)}
        onAdminLogout={handleAdminLogout}
        deviceAuditor={deviceAuditor}
        onSelectDeviceAuditor={handleRequestSetAuditor}
        auditorsList={auditors}
        onOpenAuditorsModal={() => setIsAuditorsModalOpen(true)}
        onOpenStoresDirectory={() => handleOpenStoresDirectory()}
        onOpenDynamicsReport={() => setIsDynamicsReportOpen(true)}
        onOpenGrowthReport={() => setIsGrowthReportOpen(true)}
        onOpenCoverageReport={() => setIsCoverageReportOpen(true)}
        coverageProgress={currentMonthCoverageProgress}
        onOpenMotivationReport={handleOpenMotivationReport}
        onOpenStoresMap={() => setIsStoresMapOpen(true)}
        isOwnerAuthorized={isOwnerAuthorized}
        onDeauthorizeOwner={handleDeauthorizeOwner}
        isMainMenuOpen={isMainMenuOpen}
        setIsMainMenuOpen={setIsMainMenuOpen}
        testAuditsCount={testAuditsCount}
        onOpenClearTestModal={handleOpenClearTestModal}
        onSyncNow={() => runZeroScanSync({ forceDirectories: false, showOverlay: false, manualTrigger: true })}
        onOptimizeCloudPhotos={handleOptimizeCloudPhotos}
        isMigratingPhotos={isMigratingPhotos}
      />

      {photoMigrationNotice && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-3 sm:px-4 py-2 text-emerald-900 text-xs font-medium text-center">
          {photoMigrationNotice}
        </div>
      )}

      {/* Real-time Mobile Offline Mode & Auto-Sync Alert Banner */}
      <OfflineSyncBanner
        onSyncSuccess={() => {
          setAudits(loadAuditsFromStorage());
        }}
      />

      {/* Firebase Free Tier Quota Exceeded Notification Banner */}
      {isQuotaExceeded && !isQuotaBannerDismissed && (
        <div className="bg-amber-50 border-b border-amber-300 px-3 sm:px-4 py-2 sm:py-3 text-amber-950 transition-all shadow-xs animate-in fade-in duration-300">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-start gap-2.5">
              <span className="p-1 sm:p-1.5 rounded-lg bg-amber-500 text-white shrink-0 mt-0.5">
                <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="font-bold text-xs sm:text-sm text-amber-950">
                    Денний ліміт Firebase вичерпано на сьогодні
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-3xs sm:text-2xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Автономний режим активний
                  </span>
                </div>
                <p className="text-2xs sm:text-xs text-amber-900 mt-0.5 leading-relaxed">
                  Додаток продовжує працювати на 100% автономно на цьому пристрої. Усі ваші аудити, фото та розрахунки надійно зберігаються локально (IndexedDB). Безкоштовна щоденна квота (Spark) скидається о 00:00 PST.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end pt-1 md:pt-0">
              <a
                href="https://console.firebase.google.com/project/predictive-caldron-w9v0l/firestore/databases/ai-studio-f2d45bb1-776b-4b99-a602-0912e8ebd33e/data?openUpgradeDialog=true"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer min-h-[36px]"
              >
                <span>Консоль Firebase (Оновити план)</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setIsQuotaBannerDismissed(true)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-amber-800 hover:text-amber-950 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer text-xs font-bold px-2"
                title="Згорнути сповіщення"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-6">
        {activeTab === 'table' && (
          <ConsolidatedTable
            audits={audits}
            checklistTemplate={checklistTemplate}
            periodType={periodType}
            customStartDate={customStartDate}
            customEndDate={customEndDate}
            onSelectAudit={handleViewAudit}
            onEditAudit={handleEditAudit}
            onDeleteAudit={handleDeleteAudit}
            onDeleteMultipleAudits={handleDeleteMultipleAudits}
            onDeleteTestAudits={handleDeleteTestAudits}
            onNewAudit={handleNewAudit}
            onPrintAudit={handlePrintAudit}
            isAdmin={isAdmin}
            onRequestAdminPin={(action, desc) => handleOpenAdminModal(action, desc)}
            onImportAudits={handleImportAudits}
            onOpenDynamicsReport={() => setIsDynamicsReportOpen(true)}
            onOpenStoresMap={() => setIsStoresMapOpen(true)}
            onResetDemo={handleResetDemo}
            onOpenBackup={() => setIsBackupModalOpen(true)}
          />
        )}

        {activeTab === 'form' && (
          <AuditForm
            initialAudit={editingAudit}
            checklistTemplate={checklistTemplate}
            customStores={customStores}
            auditors={auditors}
            isAdmin={isAdmin}
            isOwnerAuthorized={isOwnerAuthorized}
            onRequestAdminPin={(action, desc) => handleOpenAdminModal(action, desc)}
            onSave={handleSaveAudit}
            onRegisterAuditor={handleRegisterAuditor}
            onOpenStoresDirectory={(storeToEdit) => handleOpenStoresDirectory(storeToEdit)}
            onCancel={() => {
              setEditingAudit(null);
              setActiveTab('table');
            }}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            audits={audits}
            onSelectAudit={handleViewAudit}
            onOpenDynamicsReport={() => setIsDynamicsReportOpen(true)}
            onOpenGrowthReport={() => setIsGrowthReportOpen(true)}
            onOpenStoresMap={() => setIsStoresMapOpen(true)}
          />
        )}

        {activeTab === 'settings' && (
          isAdmin ? (
            <SettingsView
              checklistTemplate={checklistTemplate}
              onSaveChecklistTemplate={handleSaveChecklistTemplate}
              onResetChecklistTemplate={handleResetChecklistTemplate}
              customStores={customStores}
              onAddCustomStore={handleAddCustomStore}
              onDeleteCustomStore={handleDeleteCustomStore}
              onOpenStoresDirectory={() => handleOpenStoresDirectory()}
              adminPin={adminPin}
              onChangeAdminPin={handleChangeAdminPin}
              audits={audits}
              onImportAudits={handleImportAudits}
              onOpenBackup={() => setIsBackupModalOpen(true)}
              periodType={periodType}
              setPeriodType={setPeriodType}
              customStartDate={customStartDate}
              setCustomStartDate={setCustomStartDate}
              customEndDate={customEndDate}
              setCustomEndDate={setCustomEndDate}
              onDeleteTestAudits={handleDeleteTestAudits}
              auditors={auditors}
              onSaveAuditors={handleSaveAuditors}
              deviceAuditor={deviceAuditor}
              onSetDeviceAuditor={handleRequestSetAuditor}
              isAdmin={isAdmin}
              isOwnerAuthorized={isOwnerAuthorized}
              onDeauthorizeOwner={handleDeauthorizeOwner}
              onRequestAdminPin={(action, desc) => handleOpenAdminModal(action, desc)}
            />
          ) : (
            <div className="ios-glass-card p-8 rounded-3xl border border-white/80 text-center max-w-md mx-auto my-12 space-y-4 shadow-[0_16px_40px_-8px_rgba(15,23,42,0.08),inset_0_1.5px_1px_#fff]">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-950">Потрібен вхід адміністратора</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Меню налаштувань мережі та конструктор чек-листа захищені системним PIN-кодом.
              </p>
              <button
                type="button"
                onClick={() => handleOpenAdminModal()}
                className="ios-glass-btn-primary px-5 py-2.5 text-xs font-semibold rounded-2xl inline-flex items-center gap-2"
              >
                <Lock className="w-4 h-4" />
                Ввести PIN-код адміністратора
              </button>
            </div>
          )
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (Постійно видиме мобільне меню з safe-area) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-xl border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] px-2 flex items-center justify-around no-print select-none touch-manipulation">
        <button
          type="button"
          onClick={() => setActiveTab('table')}
          className={`min-w-[48px] min-h-[48px] flex flex-col items-center justify-center py-1 px-1.5 rounded-xl text-2xs transition-all relative cursor-pointer active:scale-95 ${
            activeTab === 'table'
              ? 'text-blue-600 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
        >
          <div className="relative">
            <Table className="w-5 h-5" />
            <span className="absolute -top-1 -right-2 px-1 py-0.2 rounded-full bg-slate-200 text-slate-800 text-3xs font-mono font-bold leading-none">
              {audits.length}
            </span>
          </div>
          <span className="mt-1 leading-none">Чек-листи</span>
        </button>

        <button
          type="button"
          onClick={handleNewAudit}
          className={`min-w-[52px] min-h-[48px] flex flex-col items-center justify-center py-0.5 px-2 rounded-xl text-2xs font-bold transition-all cursor-pointer active:scale-95 ${
            activeTab === 'form'
              ? 'text-blue-600'
              : 'text-slate-600 hover:text-blue-600'
          }`}
        >
          <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md active:scale-90 transition-transform">
            <PlusCircle className="w-5 h-5" />
          </div>
          <span className="mt-0.5 leading-none">+ Новий</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`min-w-[48px] min-h-[48px] flex flex-col items-center justify-center py-1 px-1.5 rounded-xl text-2xs transition-all cursor-pointer active:scale-95 ${
            activeTab === 'analytics'
              ? 'text-emerald-600 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          <span className="mt-1 leading-none">Аналітика</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isAdmin) {
              setActiveTab('settings');
            } else {
              handleOpenAdminModal();
            }
          }}
          className={`min-w-[48px] min-h-[48px] flex flex-col items-center justify-center py-1 px-1.5 rounded-xl text-2xs transition-all cursor-pointer active:scale-95 ${
            activeTab === 'settings'
              ? 'text-blue-600 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
        >
          <div className="relative">
            <Settings className="w-5 h-5" />
            {!isAdmin && (
              <Lock className="w-2.5 h-2.5 text-slate-400 absolute -bottom-0.5 -right-1" />
            )}
          </div>
          <span className="mt-1 leading-none">Налаштув.</span>
        </button>

        <button
          type="button"
          onClick={() => setIsStoresMapOpen(true)}
          className="min-w-[48px] min-h-[48px] flex flex-col items-center justify-center py-1 px-1.5 rounded-xl text-2xs transition-all cursor-pointer text-slate-500 hover:text-blue-600 font-medium active:scale-95"
        >
          <MapPin className="w-5 h-5 text-blue-600" />
          <span className="mt-1 leading-none">Карта ТТ</span>
        </button>

        <button
          type="button"
          onClick={() => setIsMainMenuOpen(true)}
          className="min-w-[48px] min-h-[48px] flex flex-col items-center justify-center py-1 px-1.5 rounded-xl text-2xs font-semibold text-slate-700 hover:text-slate-950 transition-all cursor-pointer active:scale-95"
        >
          <Menu className="w-5 h-5 text-slate-700" />
          <span className="mt-1 leading-none">Меню</span>
        </button>
      </nav>

      {/* Audit Detail & Printable Modal */}
      {viewingAudit && (
        <AuditDetailModal
          audit={viewingAudit}
          onClose={() => setViewingAudit(null)}
          onEdit={(audit) => {
            setViewingAudit(null);
            handleEditAudit(audit);
          }}
          onDeleteAudit={(audit) => {
            handleDeleteAudit(audit.id);
          }}
          customStores={customStores}
          onOpenAllStoresMap={() => {
            setViewingAudit(null);
            setIsStoresMapOpen(true);
          }}
        />
      )}

      {/* Admin Security PIN & Owner Login Modal */}
      <AdminPinModal
        isOpen={isAdminModalOpen}
        onClose={() => {
          setIsAdminModalOpen(false);
          setPendingAdminAction(null);
          setPendingAuditorAuth(null);
        }}
        onSuccess={handleAdminSuccess}
        correctPin={adminPin}
        title={
          pendingAuditorAuth
            ? 'Вхід до захищеного акаунту'
            : pendingAdminAction?.action
            ? 'Підтвердження дії'
            : 'Вхід адміністратора'
        }
        subtitle={
          pendingAuditorAuth
            ? `Обліковий запис «${pendingAuditorAuth.targetName}»`
            : 'Захист системи аудиту'
        }
        badgeText={pendingAuditorAuth ? 'Власник' : undefined}
        actionDescription={
          pendingAuditorAuth
            ? `Обліковий запис «${pendingAuditorAuth.targetName}» закріплено виключно за автором системи. Для входу на цьому пристрої введіть персональний PIN-код:`
            : pendingAdminAction?.description || 'Для доступу до налаштувань мережі'
        }
      />

      {/* Auditors Directory Management Modal (Admin Access) */}
      {isAuditorsModalOpen && (
        <AuditorsDirectoryModal
          isOpen={isAuditorsModalOpen}
          onClose={() => setIsAuditorsModalOpen(false)}
          auditors={auditors}
          onSaveAuditors={handleSaveAuditors}
          deviceAuditor={deviceAuditor}
          onSetDeviceAuditor={handleRequestSetAuditor}
          isAdmin={isAdmin}
          isOwnerAuthorized={isOwnerAuthorized}
          onRequestAdminPin={(action, desc) => handleOpenAdminModal(action, desc)}
        />
      )}

      {/* Stores Directory Management Modal (Admin Access) */}
      {isStoresModalOpen && (
        <StoresDirectoryModal
          isOpen={isStoresModalOpen}
          onClose={() => {
            setIsStoresModalOpen(false);
            setStoreToEditInModal(null);
          }}
          customStores={customStores}
          onSaveStore={handleSaveStore}
          onDeleteCustomStore={handleDeleteCustomStore}
          isAdmin={isAdmin}
          onRequestAdminPin={(action, desc) => handleOpenAdminModal(action, desc)}
          initialStoreToEdit={storeToEditInModal}
        />
      )}

      {/* Interactive Stores Map Modal */}
      {isStoresMapOpen && (
        <InteractiveStoresMapModal
          isOpen={isStoresMapOpen}
          onClose={() => setIsStoresMapOpen(false)}
          audits={audits}
          customStores={customStores}
          onOpenAuditDetail={(audit) => {
            setIsStoresMapOpen(false);
            handleViewAudit(audit);
          }}
        />
      )}

      {/* Complete Backup & Rollback Center Modal */}
      <BackupRestoreModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
        audits={audits}
        checklistTemplate={checklistTemplate}
        customStores={customStores}
        auditors={auditors}
        onRollbackAudits={handleRollbackAudits}
        onSaveChecklistTemplate={handleSaveChecklistTemplate}
        onSaveAuditors={handleSaveAuditors}
      />

      {/* Clear Test Audits Modal (Admin Access) */}
      <ClearTestAuditsModal
        isOpen={isClearTestModalOpen}
        onClose={() => setIsClearTestModalOpen(false)}
        testAudits={testAudits}
        onConfirmDelete={handleDeleteTestAudits}
      />

      {/* Audit Dynamics & Stagnation Report Modal */}
      <AuditDynamicsReportModal
        isOpen={isDynamicsReportOpen}
        onClose={() => setIsDynamicsReportOpen(false)}
        audits={audits}
        onSelectAudit={(audit) => {
          setIsDynamicsReportOpen(false);
          handleViewAudit(audit);
        }}
      />

      {/* Audit Growth & Improvement Report Modal */}
      <AuditGrowthReportModal
        isOpen={isGrowthReportOpen}
        onClose={() => setIsGrowthReportOpen(false)}
        audits={audits}
        onSelectAudit={(audit) => {
          setIsGrowthReportOpen(false);
          handleViewAudit(audit);
        }}
      />

      {/* Store Motivation Calculation Report Modal (Admin Access) */}
      <StoreMotivationReportModal
        isOpen={isMotivationReportOpen}
        onClose={() => setIsMotivationReportOpen(false)}
        audits={audits}
        onSelectAudit={(audit) => {
          setIsMotivationReportOpen(false);
          handleViewAudit(audit);
        }}
      />

      {/* Factory Audit Coverage Report Modal (All Users) */}
      <AuditCoverageReportModal
        isOpen={isCoverageReportOpen}
        onClose={() => setIsCoverageReportOpen(false)}
        audits={audits}
        customStores={customStores}
        onSelectAudit={(audit) => {
          setIsCoverageReportOpen(false);
          handleViewAudit(audit);
        }}
      />

      {/* Cloud & Data Import Loading Spinner */}
      <LoadingSpinner
        isLoading={isSyncing}
        message={syncMessage}
        subMessage={syncSubMessage}
        isOverlay={isSyncOverlay}
      />
      </div>
    </div>
  );
}
