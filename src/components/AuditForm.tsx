import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Save,
  CheckCircle2,
  AlertCircle,
  Building,
  User,
  UserPlus,
  Calendar,
  Clock,
  MapPin,
  Camera,
  X,
  Sparkles,
  ArrowLeft,
  FileCheck,
  Search,
  Factory,
  Check,
  ShieldCheck,
  Lock,
  RotateCcw,
  Image as ImageIcon,
  Download,
  Trash2,
  AlertTriangle,
  WifiOff,
  CloudOff,
  Store,
  Edit2,
  Navigation,
  Crosshair,
  ExternalLink,
  Loader2,
  Table as TableIcon,
  Smartphone,
} from 'lucide-react';
import { AuditRecord, AuditBlock, ChecklistItem, AuditorProfile } from '../types/audit';
import {
  isGeolocationSupported,
  getCurrentCoordinates,
  formatCoordinates,
  formatGpsAccuracy,
  getGoogleMapsUrl,
  GeoLocationCoordinates,
  geocodeAddress,
} from '../utils/geolocation';
import { RegisterAuditorModal } from './RegisterAuditorModal';
import {
  createEmptyChecklist,
  calculateAuditTotals,
  getGradeTier,
  KIOSK_RULES,
  itemMatchesKioskKey,
  isStoreFormatKiosk,
} from '../data/defaultChecklist';
import { FACTORIES, parseStoreAddress, StoreDirectoryItem, getMergedStores } from '../data/storesDirectory';
import { ALL_DIRECTORY_STORES } from '../data/storesList';
import { DEFAULT_AUDITORS } from '../data/defaultAuditors';
import {
  saveAuditDraft,
  loadAuditDraft,
  clearAuditDraft,
  AuditDraftData,
  getSavedDeviceAuditor,
  setSavedDeviceAuditor,
  isProtectedAuditorName,
  saveAuditorsToStorage,
  getAllowSaveWithoutGps,
  setAllowSaveWithoutGps,
  getAutoGeocodeByAddress,
  setAutoGeocodeByAddress,
  deduplicateAuditors,
} from '../utils/storage';
import { compressImage, downloadPhotoToDevice } from '../utils/imageCompressor';

/**
 * Dynamically computes intuitive score chips matching the question's actual maxScore.
 * If maxScore is 4 -> returns [0, 1, 2, 3, 4] instead of hardcoded [0, 5, 8, 10]!
 */
export function getQuickScoreOptions(maxScore: number): number[] {
  const max = Math.max(0, Math.round(Number(maxScore) || 0));
  if (max <= 0) return [0];
  if (max === 1) return [0, 1];
  if (max === 2) return [0, 1, 2];
  if (max === 3) return [0, 1, 2, 3];
  if (max === 4) return [0, 1, 2, 3, 4];
  if (max === 5) return [0, 2, 3, 4, 5];
  if (max <= 8) return [0, Math.round(max * 0.5), max - 1, max];
  if (max <= 10) return [0, 5, 8, 10];
  if (max <= 15) return [0, 5, 10, 15];
  if (max <= 20) return [0, 10, 15, 20];
  if (max <= 25) return [0, 10, 20, 25];
  if (max <= 30) return [0, 15, 25, 30];
  return Array.from(new Set([0, Math.round(max * 0.5), Math.round(max * 0.8), max])).sort((a, b) => a - b);
}

interface AuditFormProps {
  initialAudit?: AuditRecord | null;
  checklistTemplate?: AuditBlock[];
  customStores?: StoreDirectoryItem[];
  auditors?: AuditorProfile[];
  isAdmin?: boolean;
  isOwnerAuthorized?: boolean;
  onRequestAdminPin?: (onSuccess: () => void, description?: string) => void;
  onSave: (audit: AuditRecord) => void;
  onCancel: () => void;
  onRegisterAuditor?: (newAuditor: AuditorProfile, setAsDevice: boolean) => void;
  onOpenStoresDirectory?: (storeToEdit?: StoreDirectoryItem | null) => void;
}

export const AuditForm: React.FC<AuditFormProps> = ({
  initialAudit,
  checklistTemplate,
  customStores = [],
  auditors = DEFAULT_AUDITORS,
  isAdmin = false,
  isOwnerAuthorized = false,
  onRequestAdminPin,
  onSave,
  onCancel,
  onRegisterAuditor,
  onOpenStoresDirectory,
}) => {
  // Combine official factory list with any user-added or admin-edited stores from cloud
  const allStores = useMemo(() => {
    return getMergedStores(ALL_DIRECTORY_STORES, customStores);
  }, [customStores]);

  // Ensure unique and deduplicated auditors list
  const cleanAuditors = useMemo(() => {
    return deduplicateAuditors(auditors);
  }, [auditors]);

  // Check if an in-progress draft exists in local storage
  const [savedDraft] = useState<AuditDraftData | null>(() => {
    const draft = loadAuditDraft();
    if (!draft) return null;
    // If editing a specific audit, only restore draft matching this audit ID
    if (initialAudit?.id) {
      return draft.editingAuditId === initialAudit.id ? draft : null;
    }
    // If filling a new audit, restore if draft was for a new audit
    return !draft.editingAuditId ? draft : null;
  });

  const [hasRestoredDraft, setHasRestoredDraft] = useState(() => !!savedDraft);
  const [lastSavedTime, setLastSavedTime] = useState<string>(() => {
    if (savedDraft?.savedAt) {
      try {
        return new Date(savedDraft.savedAt).toLocaleTimeString('uk-UA', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
      } catch {
        return '';
      }
    }
    return '';
  });

  // Metadata state
  const [factory, setFactory] = useState(savedDraft?.factory || initialAudit?.factory || FACTORIES[0]);
  const [storeNumber, setStoreNumber] = useState(
    savedDraft?.storeNumber === 'ТТ №' || savedDraft?.storeNumber === 'ТТ'
      ? ''
      : savedDraft?.storeNumber || initialAudit?.storeNumber || ''
  );
  const [storeName, setStoreName] = useState(savedDraft?.storeName || initialAudit?.storeName || '');
  const [city, setCity] = useState(() => {
    if (savedDraft?.city) return savedDraft.city;
    if (initialAudit?.city) return initialAudit.city;
    const initialFactory = savedDraft?.factory || initialAudit?.factory || FACTORIES[0];
    const initialName = savedDraft?.storeName || initialAudit?.storeName || '';
    const parsed = parseStoreAddress(initialName, initialFactory);
    return parsed.city || '';
  });
  const [address, setAddress] = useState(savedDraft?.address || initialAudit?.address || '');
  const [auditorName, setAuditorName] = useState(() => {
    if (savedDraft?.auditorName) {
      if (isProtectedAuditorName(savedDraft.auditorName) && !isOwnerAuthorized && !isAdmin) {
        return '';
      }
      return savedDraft.auditorName;
    }
    if (initialAudit?.auditorName) {
      if (isProtectedAuditorName(initialAudit.auditorName) && !isOwnerAuthorized && !isAdmin) {
        return '';
      }
      return initialAudit.auditorName;
    }
    const deviceAuditor = getSavedDeviceAuditor();
    if (deviceAuditor) {
      if (isProtectedAuditorName(deviceAuditor) && !isOwnerAuthorized && !isAdmin) {
        return '';
      }
      return deviceAuditor;
    }
    try {
      const tgUser = (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { first_name?: string; last_name?: string } } } } })?.Telegram?.WebApp?.initDataUnsafe?.user;
      if (tgUser?.first_name) {
        const tgName = `${tgUser.first_name} ${tgUser.last_name || ''}`.trim();
        if (!isProtectedAuditorName(tgName)) {
          return tgName;
        }
      }
    } catch {
      // outside telegram
    }
    return '';
  });

  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);

  // View mode for checklist items: defaults to 'cards' on mobile (< 768px), 'table' on desktop
  const [checklistViewMode, setChecklistViewMode] = useState<'cards' | 'table'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'cards';
    }
    return 'table';
  });

  // If unauthorized, ensure protected login is never kept in state
  useEffect(() => {
    if (isProtectedAuditorName(auditorName) && !isOwnerAuthorized && !isAdmin) {
      setAuditorName('');
    }
  }, [auditorName, isOwnerAuthorized, isAdmin]);

  // When opening the checklist, if the auditor is not identified/authorized, proactively invite them to register or select their profile
  useEffect(() => {
    if (!isOwnerAuthorized && !isAdmin) {
      if (!auditorName || isProtectedAuditorName(auditorName)) {
        const timer = setTimeout(() => {
          setIsRegisterModalOpen(true);
        }, 300);
        return () => clearTimeout(timer);
      }
    }
  }, []);

  const handleAuditorRegistered = (newAuditor: AuditorProfile, setAsDevice: boolean) => {
    if (onRegisterAuditor) {
      onRegisterAuditor(newAuditor, setAsDevice);
    } else {
      const exists = auditors.some((a) => a.id === newAuditor.id);
      const updated = exists ? auditors : [...auditors, newAuditor];
      saveAuditorsToStorage(updated);
    }
    setAuditorName(newAuditor.fullName);
    if (setAsDevice) {
      setSavedDeviceAuditor(newAuditor.fullName);
    }
    setFormError(null);
    setIsRegisterModalOpen(false);
  };
  const [managerName, setManagerName] = useState(savedDraft?.managerName || initialAudit?.managerName || '');
  const [date, setDate] = useState(savedDraft?.date || initialAudit?.date || new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(
    savedDraft?.time ||
      initialAudit?.time ||
      new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', hour12: false })
  );
  const [generalComment, setGeneralComment] = useState(savedDraft?.generalComment || initialAudit?.generalComment || '');
  const [correctiveActions, setCorrectiveActions] = useState(savedDraft?.correctiveActions || initialAudit?.correctiveActions || '');

  // GPS Geolocation state (automatically detects & records GPS coordinates of retail outlet)
  const [autoGpsEnabled, setAutoGpsEnabled] = useState<boolean>(() => {
    if (typeof savedDraft?.autoGpsEnabled === 'boolean') return savedDraft.autoGpsEnabled;
    return true; // Enabled by default for automatic detection
  });
  const [allowSaveWithoutGps, setAllowSaveWithoutGpsState] = useState<boolean>(() => {
    if (typeof savedDraft?.allowSaveWithoutGps === 'boolean') return savedDraft.allowSaveWithoutGps;
    return getAllowSaveWithoutGps();
  });
  const [autoGeocodeByAddress, setAutoGeocodeByAddressState] = useState<boolean>(() => {
    return getAutoGeocodeByAddress();
  });
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  const handleToggleAllowWithoutGps = (allowed: boolean) => {
    setAllowSaveWithoutGpsState(allowed);
    setAllowSaveWithoutGps(allowed);
  };

  const handleToggleAutoGeocode = (enabled: boolean) => {
    setAutoGeocodeByAddressState(enabled);
    setAutoGeocodeByAddress(enabled);
  };

  const [gpsCoordinates, setGpsCoordinates] = useState<GeoLocationCoordinates | null>(() => {
    if (savedDraft?.geolocation) return savedDraft.geolocation;
    if (initialAudit?.geolocation) return initialAudit.geolocation;
    if (typeof initialAudit?.latitude === 'number' && typeof initialAudit?.longitude === 'number') {
      return {
        latitude: initialAudit.latitude,
        longitude: initialAudit.longitude,
        accuracy: initialAudit.gpsAccuracy,
        timestamp: initialAudit.gpsRecordedAt,
        source: initialAudit.gpsSource || 'device',
      };
    }
    return null;
  });
  const [isGpsLoading, setIsGpsLoading] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsSuccessNotice, setGpsSuccessNotice] = useState<string | null>(null);

  const handleFetchGps = async (isManualClick = false) => {
    if (!isGeolocationSupported()) {
      setGpsError('Геолокація не підтримується цим браузером чи пристроєм');
      return null;
    }

    setIsGpsLoading(true);
    setGpsError(null);
    setGpsSuccessNotice(null);

    try {
      const coords = await getCurrentCoordinates({
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: isManualClick ? 0 : 60000,
      });
      coords.source = 'device';
      setGpsCoordinates(coords);
      setGpsSuccessNotice(
        `GPS точку з супутників зафіксовано (${formatCoordinates(coords.latitude, coords.longitude)}, ${formatGpsAccuracy(coords.accuracy)})`
      );
      setTimeout(() => setGpsSuccessNotice(null), 4000);
      return coords;
    } catch (err: unknown) {
      console.warn('GPS detection issue:', err);
      const msg = (err as Error)?.message || 'Не вдалося визначити GPS координати';
      setGpsError(msg);
      return null;
    } finally {
      setIsGpsLoading(false);
    }
  };

  // Automatically geocode location using store address / city / storeName
  const handleGeocodeFromAddress = async (silent = false): Promise<GeoLocationCoordinates | null> => {
    const targetAddr = (address || storeName || '').trim();
    const targetCity = (city || '').trim();
    if (!targetAddr && !targetCity) {
      if (!silent) setGpsError('Вкажіть адресу або оберіть ТТ для геокодування');
      return null;
    }

    setIsGeocoding(true);
    if (!silent) {
      setGpsError(null);
      setGpsSuccessNotice(null);
    }

    try {
      // 1. First check if a matching store in allStores has saved coordinates
      const matchedStore = allStores.find(
        (s) =>
          typeof s.latitude === 'number' &&
          typeof s.longitude === 'number' &&
          ((s.storeName && s.storeName.toLowerCase() === (storeName || '').toLowerCase().trim()) ||
            (s.storeNumber && storeNumber && s.storeNumber.toLowerCase().trim() === storeNumber.toLowerCase().trim()))
      );

      if (matchedStore && typeof matchedStore.latitude === 'number' && typeof matchedStore.longitude === 'number') {
        const coords: GeoLocationCoordinates = {
          latitude: matchedStore.latitude,
          longitude: matchedStore.longitude,
          accuracy: matchedStore.gpsAccuracy || 50,
          timestamp: matchedStore.gpsUpdatedAt || new Date().toISOString(),
          source: 'directory',
        };
        setGpsCoordinates(coords);
        setGpsSuccessNotice(`Геомітку підтягнуто з довідника ТТ (${formatCoordinates(coords.latitude, coords.longitude)})`);
        setTimeout(() => setGpsSuccessNotice(null), 4000);
        return coords;
      }

      // 2. Geocode address via OpenStreetMap Nominatim or offline regional town database
      const coords = await geocodeAddress(targetAddr, targetCity, storeName);
      if (coords) {
        coords.source = 'address';
        setGpsCoordinates(coords);
        setGpsSuccessNotice(
          `Геомітку встановлено за адресою ТТ (${formatCoordinates(coords.latitude, coords.longitude)})`
        );
        setTimeout(() => setGpsSuccessNotice(null), 4000);
        return coords;
      } else {
        if (!silent) setGpsError('Не вдалося визначити координати за цією адресою. Перевірте назву населеного пункту.');
        return null;
      }
    } catch (err) {
      console.warn('Address geocoding error:', err);
      if (!silent) setGpsError('Помилка при зв\'язку з картографічним сервісом');
      return null;
    } finally {
      setIsGeocoding(false);
    }
  };

  // Auto-detect GPS coordinates in background on form open
  useEffect(() => {
    if (autoGpsEnabled && !gpsCoordinates && isGeolocationSupported()) {
      handleFetchGps(false);
    }
  }, []);

  // UI state for form errors, photo notifications and saving spinner
  const [formError, setFormError] = useState<string | null>(null);
  const [photoToast, setPhotoToast] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Quick picker search state
  const [pickerSearch, setPickerSearch] = useState('');
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [selectedFromDirectory, setSelectedFromDirectory] = useState<string | null>(null);

  // In-app confirmation dialogs for Cancel and Discard Draft (replaces blocked window.confirm)
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isDiscardModalOpen, setIsDiscardModalOpen] = useState(false);

  // Network connection state
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Kiosk format state
  const initialIsKiosk = useMemo(() => {
    if (typeof savedDraft?.isKioskFormat === 'boolean') return savedDraft.isKioskFormat;
    if (typeof initialAudit?.isKioskFormat === 'boolean') return initialAudit.isKioskFormat;
    return (
      isStoreFormatKiosk(savedDraft?.storeNumber || initialAudit?.storeNumber || storeNumber) ||
      isStoreFormatKiosk(savedDraft?.storeName || initialAudit?.storeName || storeName)
    );
  }, [savedDraft, initialAudit, storeNumber, storeName]);

  const [isKioskFormat, setIsKioskFormat] = useState<boolean>(initialIsKiosk);
  const [kioskExcludedKeys, setKioskExcludedKeys] = useState<string[]>(() => {
    if (Array.isArray(savedDraft?.kioskExcludedKeys)) return savedDraft.kioskExcludedKeys;
    if (Array.isArray(initialAudit?.kioskExcludedKeys)) return initialAudit.kioskExcludedKeys;
    return initialIsKiosk ? ['signage', 'coffee_machine', 'fridge', 'backroom'] : [];
  });

  // Blocks & Items state (retains filled draft if restored)
  const [blocks, setBlocks] = useState<AuditBlock[]>(() => {
    if (savedDraft?.blocks && savedDraft.blocks.length > 0) {
      return savedDraft.blocks;
    }
    if (initialAudit?.blocks) {
      return JSON.parse(JSON.stringify(initialAudit.blocks));
    }
    const empty = createEmptyChecklist(checklistTemplate);
    if (initialIsKiosk) {
      const defaultKeys = ['signage', 'coffee_machine', 'fridge', 'backroom'];
      return empty.map((b) => ({
        ...b,
        items: b.items.map((it) => {
          if (defaultKeys.some((k) => itemMatchesKioskKey(it, k))) {
            return {
              ...it,
              isExcluded: true,
              score: 0,
              excludeReason: 'Формат ТТ: Кіоск (не оцінюється)',
            };
          }
          return it;
        }),
      }));
    }
    return empty;
  });

  // Ref to always hold latest draft state for instant synchronous flushes without listener churn
  const latestDraftRef = useRef<AuditDraftData | null>(null);

  latestDraftRef.current = {
    factory,
    storeNumber,
    storeName,
    city,
    address,
    isKioskFormat,
    kioskExcludedKeys,
    auditorName,
    managerName,
    date,
    time,
    generalComment,
    correctiveActions,
    blocks,
    editingAuditId: initialAudit?.id || null,
    geolocation: gpsCoordinates || undefined,
    autoGpsEnabled,
    allowSaveWithoutGps,
    savedAt: new Date().toISOString(),
  };

  // Debounced auto-save to localStorage (400ms) to ensure smooth 60fps typing on mobile devices
  useEffect(() => {
    const timer = setTimeout(() => {
      if (latestDraftRef.current) {
        saveAuditDraft(latestDraftRef.current);
        setLastSavedTime(
          new Date().toLocaleTimeString('uk-UA', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [
    factory,
    storeNumber,
    storeName,
    city,
    address,
    isKioskFormat,
    kioskExcludedKeys,
    auditorName,
    managerName,
    date,
    time,
    generalComment,
    correctiveActions,
    blocks,
    gpsCoordinates,
    autoGpsEnabled,
    initialAudit?.id,
  ]);

  // Immediate synchronous save on visibility change, pagehide or window blur (incoming call)
  useEffect(() => {
    const handleImmediateSave = () => {
      if (latestDraftRef.current) {
        saveAuditDraft(latestDraftRef.current);
      }
    };

    document.addEventListener('visibilitychange', handleImmediateSave);
    window.addEventListener('pagehide', handleImmediateSave);
    window.addEventListener('beforeunload', handleImmediateSave);
    window.addEventListener('blur', handleImmediateSave);

    return () => {
      document.removeEventListener('visibilitychange', handleImmediateSave);
      window.removeEventListener('pagehide', handleImmediateSave);
      window.removeEventListener('beforeunload', handleImmediateSave);
      window.removeEventListener('blur', handleImmediateSave);
    };
  }, []);

  // Handlers for Kiosk format and excluded keys (Admin restricted)
  const applyToggleKioskFormat = (enabled: boolean) => {
    setIsKioskFormat(enabled);
    if (enabled) {
      const defaultKeys = ['signage', 'coffee_machine', 'fridge', 'backroom'];
      setKioskExcludedKeys(defaultKeys);
      setBlocks((prev) =>
        prev.map((b) => ({
          ...b,
          items: b.items.map((it) => {
            if (defaultKeys.some((k) => itemMatchesKioskKey(it, k))) {
              return {
                ...it,
                isExcluded: true,
                score: 0,
                excludeReason: 'Формат ТТ: Кіоск (не оцінюється)',
              };
            }
            return it;
          }),
        }))
      );
    } else {
      setKioskExcludedKeys([]);
      setBlocks((prev) =>
        prev.map((b) => ({
          ...b,
          items: b.items.map((it) => {
            if (it.isExcluded && (it.excludeReason?.includes('Кіоск') || !it.excludeReason)) {
              return {
                ...it,
                isExcluded: false,
                score: it.maxScore,
                excludeReason: undefined,
              };
            }
            return it;
          }),
        }))
      );
    }
  };

  const handleToggleKioskFormat = (enabled: boolean) => {
    if (!isAdmin) {
      if (onRequestAdminPin) {
        onRequestAdminPin(
          () => applyToggleKioskFormat(enabled),
          'Для зміни формату ТТ (Кіоск) та відміни пунктів оцінювання потрібні права адміністратора'
        );
      }
      return;
    }
    applyToggleKioskFormat(enabled);
  };

  const applyToggleKioskKey = (key: string) => {
    const isCurrentlyExcluded = kioskExcludedKeys.includes(key);
    const nextKeys = isCurrentlyExcluded
      ? kioskExcludedKeys.filter((k) => k !== key)
      : [...kioskExcludedKeys, key];
    setKioskExcludedKeys(nextKeys);

    setBlocks((prev) =>
      prev.map((b) => ({
        ...b,
        items: b.items.map((it) => {
          if (itemMatchesKioskKey(it, key)) {
            if (!isCurrentlyExcluded) {
              return {
                ...it,
                isExcluded: true,
                score: 0,
                excludeReason: 'Формат ТТ: Кіоск (не оцінюється)',
              };
            } else {
              return {
                ...it,
                isExcluded: false,
                score: it.maxScore,
                excludeReason: undefined,
              };
            }
          }
          return it;
        }),
      }))
    );
  };

  const handleToggleKioskKey = (key: string) => {
    if (!isAdmin) {
      if (onRequestAdminPin) {
        const ruleName = KIOSK_RULES.find((r) => r.key === key)?.title || key;
        onRequestAdminPin(
          () => applyToggleKioskKey(key),
          `Для зміни пункту «${ruleName}» потрібні права адміністратора системи`
        );
      }
      return;
    }
    applyToggleKioskKey(key);
  };

  const applyAllKioskExclusions = (excludeAll: boolean) => {
    const allKeys = ['signage', 'coffee_machine', 'fridge', 'backroom'];
    const nextKeys = excludeAll ? allKeys : [];
    setKioskExcludedKeys(nextKeys);

    setBlocks((prev) =>
      prev.map((b) => ({
        ...b,
        items: b.items.map((it) => {
          if (allKeys.some((k) => itemMatchesKioskKey(it, k))) {
            if (excludeAll) {
              return {
                ...it,
                isExcluded: true,
                score: 0,
                excludeReason: 'Формат ТТ: Кіоск (не оцінюється)',
              };
            } else {
              return {
                ...it,
                isExcluded: false,
                score: it.maxScore,
                excludeReason: undefined,
              };
            }
          }
          return it;
        }),
      }))
    );
  };

  const handleApplyAllKioskExclusions = (excludeAll: boolean) => {
    if (!isAdmin) {
      if (onRequestAdminPin) {
        onRequestAdminPin(
          () => applyAllKioskExclusions(excludeAll),
          'Для масової зміни пунктів оцінювання потрібні права адміністратора системи'
        );
      }
      return;
    }
    applyAllKioskExclusions(excludeAll);
  };

  const applyToggleItemExclusion = (blockId: number, itemId: string) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        return {
          ...b,
          items: b.items.map((it) => {
            if (it.id !== itemId) return it;
            const nextExcluded = !it.isExcluded;
            return {
              ...it,
              isExcluded: nextExcluded,
              score: nextExcluded ? 0 : it.maxScore,
              excludeReason: nextExcluded ? 'Відмінено адміністратором (не оцінюється)' : undefined,
            };
          }),
        };
      })
    );
  };

  const handleToggleItemExclusion = (blockId: number, itemId: string) => {
    if (!isAdmin) {
      if (onRequestAdminPin) {
        onRequestAdminPin(
          () => applyToggleItemExclusion(blockId, itemId),
          'Для виключення/повернення цього пункту з оцінювання потрібні права адміністратора системи'
        );
      }
      return;
    }
    applyToggleItemExclusion(blockId, itemId);
  };

  const totals = useMemo(() => calculateAuditTotals(blocks), [blocks]);
  const tier = useMemo(() => getGradeTier(totals.percentage), [totals.percentage]);

  // Score updater
  const handleScoreChange = (blockId: number, itemId: string, score: number) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        return {
          ...b,
          items: b.items.map((it) => {
            if (it.id !== itemId) return it;
            const validScore = Math.max(0, Math.min(it.maxScore, Number(score) || 0));
            return { ...it, score: validScore };
          }),
        };
      })
    );
  };

  // Comment updater
  const handleCommentChange = (blockId: number, itemId: string, comment: string) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        return {
          ...b,
          items: b.items.map((it) => {
            if (it.id !== itemId) return it;
            return { ...it, comment };
          }),
        };
      })
    );
  };

  // Photo attachment handler with automatic canvas compression & phone gallery auto-save
  const handleAddPhoto = async (
    blockId: number,
    itemId: string,
    e: React.ChangeEvent<HTMLInputElement>,
    isFromCamera = false
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so user can take another photo of the same scene if needed
    e.target.value = '';

    try {
      // 1. Compress image to ~40-70KB for minimal Firestore read units and 1MB compliance
      const compressedDataUrl = await compressImage(file, 960, 960, 0.58);

      // 2. Add to checklist state
      setBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== blockId) return b;
          return {
            ...b,
            items: b.items.map((it) => {
              if (it.id !== itemId) return it;
              const photos = it.photos ? [...it.photos, compressedDataUrl] : [compressedDataUrl];
              return { ...it, photos };
            }),
          };
        })
      );

      // 3. Save copy to phone gallery / downloads
      const filename = `Audit_${(storeNumber || 'TT').replace(/[^a-zA-Z0-9_-]/g, '_')}_${blockId}_${itemId}_${Date.now()}.jpg`;
      downloadPhotoToDevice(compressedDataUrl, filename);

      setPhotoToast(
        isFromCamera
          ? '📸 Фото збережено локально на пристрої та в галереї (у Firebase не вивантажується для економії ліміту).'
          : '🖼️ Фото додано локально та збережено в галерею пристрою (без витрати ліміту Firebase).'
      );
      setTimeout(() => setPhotoToast(null), 3500);
    } catch (err) {
      console.error('Failed to process and compress photo:', err);
    }
  };

  const handleRemovePhoto = (blockId: number, itemId: string, photoIdx: number) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        return {
          ...b,
          items: b.items.map((it) => {
            if (it.id !== itemId) return it;
            const photos = (it.photos || []).filter((_, idx) => idx !== photoIdx);
            return { ...it, photos };
          }),
        };
      })
    );
  };

  // Quick fill helper: set all items to maximum score
  const handleFillAllMax = () => {
    setBlocks((prev) =>
      prev.map((b) => ({
        ...b,
        items: b.items.map((it) => ({
          ...it,
          score: it.maxScore,
        })),
      }))
    );
  };

  // Quick reset to 0
  const handleResetScores = () => {
    setBlocks((prev) =>
      prev.map((b) => ({
        ...b,
        items: b.items.map((it) => ({
          ...it,
          score: 0,
        })),
      }))
    );
  };

  // Auto-generate conclusion and corrective actions from detected violations
  const handleAutoGenerateSummary = () => {
    const deducted: { number: string; text: string; score: number; maxScore: number; comment?: string }[] = [];
    blocks.forEach((b) => {
      b.items.forEach((it) => {
        if (it.isActive !== false && it.score < it.maxScore) {
          deducted.push({
            number: it.number,
            text: it.text,
            score: it.score,
            maxScore: it.maxScore,
            comment: it.comment,
          });
        }
      });
    });

    if (deducted.length === 0) {
      setGeneralComment('Зауважень немає. Стандарти мережі дотримано в повному обсязі (100%). Відмінна робота зміни.');
      setCorrectiveActions('Усунення невідповідностей не вимагається.');
      return;
    }

    const itemsText = deducted
      .map(
        (d) =>
          `• п. ${d.number} ${d.text} (${d.score}/${d.maxScore} б.)${d.comment ? ` — «${d.comment}»` : ''}`
      )
      .join('\n');

    setGeneralComment(
      `Зафіксовано відхилення від стандартів мережі (${deducted.length} ${
        deducted.length === 1 ? 'невідповідність' : deducted.length <= 4 ? 'невідповідності' : 'невідповідностей'
      }, підсумковий бал: ${totals.totalScore}/100, ${totals.percentage}%):\n${itemsText}`
    );

    setCorrectiveActions(
      `Керуючому ТТ та персоналу зміни терміново усунути зафіксовані порушення. Рекомендований термін контрольного аудиту: 3–5 робочих днів.`
    );
  };

  // Filter stores from directory
  const filteredDirectoryStores = useMemo(() => {
    let list = allStores;
    if (factory && factory !== 'all') {
      list = list.filter((item) => item.factory === factory);
    }
    if (pickerSearch.trim()) {
      const q = pickerSearch.toLowerCase();
      list = list.filter(
        (item) => item.storeName.toLowerCase().includes(q) || item.factory.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allStores, factory, pickerSearch]);

  const handleSelectStore = (item: StoreDirectoryItem) => {
    setFactory(item.factory);
    const parsed = parseStoreAddress(item.storeName, item.factory);
    const resolvedNumber = item.storeNumber || parsed.storeNumber || '';
    setStoreNumber(resolvedNumber);
    setStoreName(item.storeName);
    const resolvedCity = item.city || parsed.city;
    if (resolvedCity) {
      setCity(resolvedCity);
    }
    setAddress(item.address || parsed.address || item.storeName);
    setSelectedFromDirectory(item.storeName);
    setIsPickerOpen(false);
    setPickerSearch('');

    const isKiosk = isStoreFormatKiosk(item.storeName) || isStoreFormatKiosk(resolvedNumber);
    if (isKiosk && !isKioskFormat) {
      applyToggleKioskFormat(true);
    }

    // If the directory store has saved GPS coordinates and no live GPS coordinate has been fixed yet
    if (typeof item.latitude === 'number' && typeof item.longitude === 'number' && !gpsCoordinates) {
      setGpsCoordinates({
        latitude: item.latitude,
        longitude: item.longitude,
        accuracy: item.gpsAccuracy || 50,
        timestamp: item.gpsUpdatedAt,
        source: 'directory',
      });
    } else if (!gpsCoordinates && autoGeocodeByAddress) {
      // If store doesn't have coordinates in directory, automatically resolve geotag via store address
      setTimeout(() => {
        handleGeocodeFromAddress(true);
      }, 100);
    }
  };

  // Submission
  const handleSubmit = async (status: 'completed' | 'draft') => {
    setFormError(null);

    // storeNumber is optional and does not block checklist submission
    const rawNumber = storeNumber.trim();
    const cleanNumber = rawNumber === 'ТТ' || rawNumber === 'ТТ №' ? '' : rawNumber;

    const cleanAuditor = auditorName.trim();
    if (!cleanAuditor) {
      setFormError('Будь ласка, вкажіть ваше ім\'я або внесіть себе в довідник аудиторів перед фіксацією акта');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsRegisterModalOpen(true);
      return;
    }

    if (isProtectedAuditorName(cleanAuditor) && !isOwnerAuthorized && !isAdmin) {
      setFormError('Ім\'я «Мольченко Віктор» закріплено за автором системи. Будь ласка, внесіть себе в довідник або оберіть свій профіль.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsRegisterModalOpen(true);
      return;
    }

    const cleanName = storeName.trim() || cleanNumber || 'Торгова точка';

    setIsSubmitting(true);

    try {
      // 1. Auto-detect GPS coordinates from sensor if autoGpsEnabled and not yet acquired
      let finalGps = gpsCoordinates;
      if (!finalGps && autoGpsEnabled && isGeolocationSupported()) {
        try {
          finalGps = await getCurrentCoordinates({
            enableHighAccuracy: true,
            timeout: 4000,
            maximumAge: 120000,
          });
          if (finalGps) {
            finalGps.source = 'device';
            setGpsCoordinates(finalGps);
          }
        } catch (geoErr) {
          console.warn('GPS auto-detection skipped on submit:', geoErr);
        }
      }

      // 2. If no GPS signal from sensor, and autoGeocodeByAddress is enabled, automatically resolve geotag from store address
      if (!finalGps && autoGeocodeByAddress) {
        try {
          finalGps = await handleGeocodeFromAddress(true);
        } catch (addrErr) {
          console.warn('Address geocoding fallback on submit:', addrErr);
        }
      }

      // 3. Check if closing without GPS signal is allowed (optional setting)
      if (!finalGps && status === 'completed' && !allowSaveWithoutGps) {
        setFormError(
          'Сигнал GPS на локації не виявлено. Ви можете увімкнути опцію «Дозволити закривати чек-лист при відсутності сигналу GPS» у блоці GPS нижче, або встановити геомітку за адресою ТТ.'
        );
        setIsSubmitting(false);
        return;
      }

      // Prepare accurate generalComment and correctiveActions if left empty by the auditor
      const deductedItemsList: { number: string; text: string; score: number; maxScore: number; comment?: string }[] = [];
      blocks.forEach((b) => {
        b.items.forEach((it) => {
          if (it.isActive !== false && !it.isExcluded && it.score < it.maxScore) {
            deductedItemsList.push({
              number: it.number,
              text: it.text,
              score: it.score,
              maxScore: it.maxScore,
              comment: it.comment,
            });
          }
        });
      });

      let finalGeneralComment = generalComment.trim();
      let finalCorrectiveActions = correctiveActions.trim();

      if (!finalGeneralComment) {
        if (deductedItemsList.length === 0 && totals.percentage >= 100) {
          finalGeneralComment = 'Зауважень немає. Стандарти мережі дотримано в повному обсязі (100%).';
        } else {
          const breakdown = deductedItemsList
            .slice(0, 5)
            .map(
              (d) =>
                `• п. ${d.number} ${d.text} (${d.score}/${d.maxScore} б.)${
                  d.comment ? ` — «${d.comment}»` : ''
                }`
            )
            .join('\n');
          finalGeneralComment = `Зафіксовано відхилення від стандартів мережі (виявлено ${
            deductedItemsList.length
          } невідповідностей, результат: ${totals.totalScore}/${totals.totalMax} б., ${totals.percentage}%).\n${breakdown}`;
        }
      }

      if (!finalCorrectiveActions) {
        if (deductedItemsList.length === 0 && totals.percentage >= 100) {
          finalCorrectiveActions = 'Усунення невідповідностей не вимагається.';
        } else {
          finalCorrectiveActions =
            'Керуючому ТТ та персоналу зміни усунути зафіксовані невідповідності. Термін виконання: 3–5 робочих днів.';
        }
      }

      const newAudit: AuditRecord = {
        id: initialAudit?.id || `audit-${Date.now()}`,
        factory: factory.trim() || FACTORIES[0],
        storeNumber: cleanNumber,
        storeName: cleanName,
        city: city.trim(),
        address: address.trim() || cleanName,
        // Automatic GPS Geolocation of retail outlet
        latitude: finalGps?.latitude,
        longitude: finalGps?.longitude,
        gpsAccuracy: finalGps?.accuracy,
        gpsRecordedAt: finalGps?.timestamp || (finalGps ? new Date().toISOString() : undefined),
        geolocation: finalGps || undefined,
        gpsSource: finalGps?.source || (finalGps ? 'device' : undefined),
        isKioskFormat,
        kioskExcludedKeys,
        auditorName: auditorName.trim() || 'Аудитор',
        managerName: managerName.trim() || 'Не вказано',
        date,
        time,
        status,
        blocks,
        totalScore: totals.totalScore,
        totalMax: totals.totalMax,
        percentage: totals.percentage,
        generalComment: finalGeneralComment,
        correctiveActions: finalCorrectiveActions,
        syncStatus: isOnline ? 'synced' : 'pending',
        lastSyncedAt: isOnline ? new Date().toISOString() : undefined,
        createdAt: initialAudit?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Clear draft on successful completion
      clearAuditDraft();

      await onSave(newAudit);
    } catch (err) {
      console.error('Failed to submit audit:', err);
      setFormError('Помилка при збереженні аудиту. Будь ласка, спробуйте ще раз.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDiscardDraft = () => {
    setIsDiscardModalOpen(true);
  };

  const confirmDiscardDraft = () => {
    clearAuditDraft();
    setHasRestoredDraft(false);
    setBlocks(createEmptyChecklist(checklistTemplate));
    setStoreNumber('');
    setStoreName('');
    setCity('');
    setAddress('');
    setGeneralComment('');
    setCorrectiveActions('');
    setSelectedFromDirectory(null);
    setIsDiscardModalOpen(false);
  };

  const handleCancelClick = () => {
    setIsCancelModalOpen(true);
  };

  const confirmCancelKeepDraft = () => {
    setIsCancelModalOpen(false);
    onCancel();
  };

  const confirmCancelDiscardDraft = () => {
    clearAuditDraft();
    setIsCancelModalOpen(false);
    onCancel();
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Offline Mode Banner */}
      {!isOnline && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 p-4 rounded-xl text-xs flex items-center justify-between gap-3 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
              <WifiOff className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-amber-950 block">Офлайн-режим (інтернет відсутній)</span>
              <span className="text-amber-800">
                Ви можете повноцінно заповнити чек-лист, зафіксувати оцінки та додати фотографії. Аудит збережеться локально на телефоні і буде автоматично переданий до хмарної бази при появі зв'язку.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Visual Form Error Alert */}
      {formError && (
        <div className="bg-rose-50 border border-rose-300 text-rose-950 p-4 rounded-xl text-xs flex items-center justify-between gap-3 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span className="font-bold">{formError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="text-rose-500 hover:text-rose-800 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Visual Photo Added / Saved to Gallery Toast */}
      {photoToast && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 p-3.5 rounded-xl text-xs flex items-center justify-between gap-3 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-bold">{photoToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setPhotoToast(null)}
            className="text-emerald-600 hover:text-emerald-900 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Back and Title Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 ios-glass-card p-5 rounded-3xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleCancelClick}
            className="ios-glass-btn p-2.5 text-slate-600 hover:text-slate-900 rounded-2xl cursor-pointer"
            title="Повернутися назад"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">
                {initialAudit ? `Редагування оцінки: ${initialAudit.storeNumber}` : 'Нова оцінка торгової точки'}
              </h1>
              {lastSavedTime && (
                <span className="hidden sm:inline-flex items-center gap-1 text-2xs font-medium text-emerald-700 bg-emerald-50/80 px-2.5 py-0.5 rounded-full border border-emerald-200/80 shadow-2xs">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                  <span>Автозбережено {lastSavedTime}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Заповніть критерії чек-листа відповідно до стандартів мережі
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {lastSavedTime && (
            <span className="sm:hidden inline-flex items-center gap-1 text-2xs font-medium text-emerald-700 bg-emerald-50/80 px-2.5 py-0.5 rounded-full border border-emerald-200/80 shadow-2xs">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              <span>Збережено {lastSavedTime}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleFillAllMax}
            className="ios-glass-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 rounded-2xl cursor-pointer active:scale-95"
            title="Заповнити всі критерії максимальними балами"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Поставити 100% (max)</span>
          </button>
          <button
            type="button"
            onClick={handleResetScores}
            className="ios-glass-btn px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-2xl cursor-pointer active:scale-95"
          >
            Скинути в 0
          </button>
        </div>
      </div>

      {/* Draft Restored Notification Banner */}
      {hasRestoredDraft && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-950 p-3.5 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-700 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-emerald-950">
                Дані автоматично відновлено після дзвінка або виходу
              </div>
              <div className="text-2xs text-emerald-700 mt-0.5">
                Усі ваші заповнені бали, примітки та фото збережено. Ви можете продовжувати оцінку.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDiscardDraft}
            className="text-2xs font-semibold text-rose-700 hover:text-rose-900 underline self-start sm:self-auto cursor-pointer"
          >
            Очистити чернетку та почати спочатку
          </button>
        </div>
      )}

      {/* Store & Audit Metadata Form */}
      <div className="ios-glass-card p-5 sm:p-6 rounded-3xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/60">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Building className="w-5 h-5 text-blue-600" />
            <span>Дані про торгову точку та аудит</span>
          </h2>

          {selectedFromDirectory && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Обрано з офіційного списку</span>
              <button
                type="button"
                onClick={() => setSelectedFromDirectory(null)}
                className="text-emerald-800 hover:text-emerald-950 font-bold ml-1"
              >
                ×
              </button>
            </div>
          )}
        </div>

        {/* Directory Prompt / Autocomplete Box */}
        <div className="p-3.5 rounded-lg bg-blue-50/70 border border-blue-200/80 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-blue-900 flex items-center gap-1.5">
              <Factory className="w-3.5 h-3.5 text-blue-600" />
              <span>Підказка: Швидкий вибір торгової точки за довідником заводів</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-mono text-2xs">
                Всього в базі: {allStores.length} ТТ
              </span>
              {onOpenStoresDirectory && (
                <button
                  type="button"
                  onClick={() => {
                    const currentStoreObj = allStores.find(
                      (s) => s.storeName.toLowerCase() === storeName.toLowerCase().trim()
                    );
                    onOpenStoresDirectory(currentStoreObj);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-2xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-2xs transition-colors cursor-pointer active:scale-95"
                  title="Відкрити довідник ТТ для коригування та проставлення номерів під логіном адміна"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>Довідник ТТ (Коригувати номери)</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
            {/* Factory Selector */}
            <div className="md:col-span-5">
              <select
                value={factory}
                onChange={(e) => {
                  setFactory(e.target.value);
                  setIsPickerOpen(true);
                }}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-blue-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Усі заводи ({allStores.length} ТТ) --</option>
                {FACTORIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Search and Dropdown trigger */}
            <div className="md:col-span-7 relative">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={pickerSearch}
                  onFocus={() => setIsPickerOpen(true)}
                  onChange={(e) => {
                    setPickerSearch(e.target.value);
                    setIsPickerOpen(true);
                  }}
                  placeholder="Введіть для підказки (напр. Кіоск №7, Буча, Луцьк, Житомирська)..."
                  className="w-full pl-8 pr-8 py-2 text-xs bg-white border border-blue-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 text-slate-800 placeholder:text-slate-400"
                />
                {pickerSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setPickerSearch('');
                      setIsPickerOpen(false);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Suggestions Flyout Menu */}
              {isPickerOpen && (
                <div className="absolute left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white rounded-lg border border-slate-200 shadow-xl z-30 divide-y divide-slate-100 text-xs">
                  <div className="p-2 bg-slate-50 text-2xs text-slate-500 flex justify-between items-center font-medium sticky top-0 border-b border-slate-200">
                    <span>
                      Знайдено підказок: <strong>{filteredDirectoryStores.length}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsPickerOpen(false)}
                      className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
                    >
                      Закрити ✕
                    </button>
                  </div>

                  {filteredDirectoryStores.length === 0 ? (
                    <div className="p-4 text-center text-slate-400">
                      Не знайдено точок за цим запитом. Можна ввести вручну нижче.
                    </div>
                  ) : (
                    filteredDirectoryStores.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectStore(item)}
                        className="w-full text-left p-2.5 hover:bg-blue-50 transition-colors flex flex-col gap-1 border-b border-slate-100 last:border-0 cursor-pointer"
                      >
                        <div className="font-semibold text-slate-900 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {item.storeNumber ? (
                              <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-mono font-bold text-3xs border border-blue-200">
                                № {item.storeNumber}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 font-medium text-3xs border border-amber-200">
                                Без номера
                              </span>
                            )}
                            <span className="text-xs">{item.storeName}</span>
                          </div>
                          <span className="text-2xs text-blue-600 font-medium px-2 py-0.5 rounded bg-blue-50 shrink-0">
                            Обрати
                          </span>
                        </div>
                        <div className="text-2xs text-slate-500 flex items-center gap-1">
                          <Factory className="w-2.5 h-2.5 text-slate-400" />
                          <span>{item.factory}</span>
                          {item.city && (
                            <span className="text-slate-400">· м./с. {item.city}</span>
                          )}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Auditor Self-Identification Prompt Banner */}
        {(!auditorName || (isProtectedAuditorName(auditorName) && !isOwnerAuthorized && !isAdmin)) && (
          <div className="mb-4 p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-amber-50 border-2 border-blue-200 shadow-xs space-y-3 animate-in fade-in">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <UserPlus className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span>Хто проводить цей аудит?</span>
                  <span className="text-3xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                    Обов'язково
                  </span>
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Вхід під обліковими записами <strong>«Мольченко Віктор»</strong> та <strong>«Тестовий»</strong> закріплено виключно за автором системи (захищено PIN-кодом). Будь ласка, внесіть себе в довідник аудиторів або оберіть своє ім'я зі списку, щоб акт перевірки було зафіксовано від вашого імені.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-all cursor-pointer active:scale-98"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Внести себе в довідник аудиторів</span>
              </button>

              {auditors.filter((a) => !isProtectedAuditorName(a.fullName)).length > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-2xs text-slate-400 font-medium">або:</span>
                  <select
                    value={auditorName}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) {
                        setAuditorName(val);
                        setSavedDeviceAuditor(val);
                      }
                    }}
                    className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl text-slate-800 shadow-2xs cursor-pointer focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">📋 Обрати себе зі списку...</option>
                    {auditors
                      .filter((a) => !isProtectedAuditorName(a.fullName))
                      .map((a) => (
                        <option key={a.id} value={a.fullName}>
                          {a.fullName} {a.factory && a.factory !== 'all' ? `(${a.factory})` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Form Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-1">
          {/* Factory Input/Select */}
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Підприємство / Завод *</label>
            <select
              value={factory}
              onChange={(e) => {
                const newFactory = e.target.value;
                setFactory(newFactory);
                if (!city || city === 'Київ' || city === 'Бердичів' || city === 'Івано-Франківськ' || city === 'Луцьк') {
                  const autoCity = parseStoreAddress(storeName, newFactory).city;
                  if (autoCity) setCity(autoCity);
                }
              }}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white"
            >
              {FACTORIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
              <option value="Інший завод">Інше підприємство / завод</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">
                № Торгової Точки
                <span className="text-3xs text-slate-500 font-normal ml-1">(необов'язково)</span>
              </label>
              {onOpenStoresDirectory && (
                <button
                  type="button"
                  onClick={() => {
                    const currentStoreObj = allStores.find(
                      (s) => s.storeName.toLowerCase() === storeName.toLowerCase().trim()
                    );
                    onOpenStoresDirectory(currentStoreObj);
                  }}
                  className="text-3xs text-blue-600 hover:text-blue-800 font-semibold underline flex items-center gap-0.5 cursor-pointer"
                  title="Відкрити довідник ТТ під адміном для проставлення або коригування номера"
                >
                  <Edit2 className="w-2.5 h-2.5" />
                  <span>{storeNumber ? 'Коригувати в довіднику' : '+ Проставити номер'}</span>
                </button>
              )}
            </div>
            <input
              type="text"
              value={storeNumber}
              onChange={(e) => setStoreNumber(e.target.value)}
              placeholder="підтягується з довідника або введіть (напр. Кіоск №7)"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 font-medium"
            />
            {storeName && !storeNumber && (
              <div className="mt-1 text-3xs text-amber-700 bg-amber-50/90 border border-amber-200 rounded-md px-2 py-1 flex items-center justify-between gap-1">
                <span>У цієї ТТ номер не прописаний у довіднику (поле не обов'язкове).</span>
                {onOpenStoresDirectory && (
                  <button
                    type="button"
                    onClick={() => {
                      const currentStoreObj = allStores.find(
                        (s) => s.storeName.toLowerCase() === storeName.toLowerCase().trim()
                      );
                      onOpenStoresDirectory(currentStoreObj);
                    }}
                    className="font-bold underline text-blue-700 hover:text-blue-900 cursor-pointer shrink-0"
                  >
                    Проставити під адміном →
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Місто / Населений пункт
              <span className="text-3xs text-blue-600 font-normal ml-1">(підтягується з довідника)</span>
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Київ / Буча / Луцьк / Бердичів"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Назва / Адреса торгової точки * (працює підказка введення)
            </label>
            <input
              type="text"
              list="stores-datalist"
              value={storeName}
              onChange={(e) => {
                const val = e.target.value;
                setStoreName(val);
                const matched = allStores.find((it) => it.storeName.toLowerCase() === val.toLowerCase().trim());
                if (matched) {
                  handleSelectStore(matched);
                } else {
                  const parsed = parseStoreAddress(val, factory);
                  if (parsed.city) {
                    setCity(parsed.city);
                  }
                  if (parsed.storeNumber && !storeNumber) {
                    setStoreNumber(parsed.storeNumber);
                  }
                }
              }}
              placeholder="Почніть вводити назву або виберіть з випадаючого списку..."
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
            <datalist id="stores-datalist">
              {allStores.map((it, idx) => (
                <option key={idx} value={it.storeName}>
                  {it.storeNumber ? `[№ ${it.storeNumber}] ${it.factory}` : it.factory}
                </option>
              ))}
            </datalist>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Повна адреса ТТ</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="вул. Свято-Покровська, б/н"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          {/* Automatic GPS Geolocation of the point of sale (Dedicated full-width card) */}
          <div className="col-span-1 md:col-span-4 rounded-xl p-4 sm:p-5 border transition-all bg-white border-slate-200 shadow-2xs min-w-0">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              {/* Left Column: GPS Status, Coordinates & Action Buttons */}
              <div className="flex-1 min-w-0 space-y-3">
                {/* Header: Icon + Title + Status Badges */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`p-2 rounded-xl shrink-0 transition-colors ${
                        gpsCoordinates
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : isGpsLoading
                          ? 'bg-blue-100 text-blue-700 animate-pulse border border-blue-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {isGpsLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      ) : (
                        <Navigation className="w-4 h-4 text-blue-700" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>GPS та геомітка торгової точки</span>
                      </span>
                    </div>
                  </div>

                  {/* Status Badges */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {gpsCoordinates ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full status-success border shadow-2xs whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                          <span>Зафіксовано</span>
                        </span>
                        {gpsCoordinates.source === 'address' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full status-info border whitespace-nowrap">
                            🏢 За адресою ТТ
                          </span>
                        ) : gpsCoordinates.source === 'directory' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 whitespace-nowrap">
                            📋 З довідника ТТ
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full status-info border whitespace-nowrap">
                            🛰️ GPS супутники
                          </span>
                        )}
                      </>
                    ) : isGpsLoading ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full status-info border shadow-2xs whitespace-nowrap">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Пошук супутників...</span>
                      </span>
                    ) : isGeocoding ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full status-info border shadow-2xs whitespace-nowrap">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Геокодування адреси...</span>
                      </span>
                    ) : allowSaveWithoutGps ? (
                      <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full status-success border font-medium whitespace-nowrap">
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>Без GPS дозволено</span>
                      </span>
                    ) : (
                      <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-medium border border-slate-200 whitespace-nowrap">
                        Очікує збереження
                      </span>
                    )}
                  </div>
                </div>

                {/* Coordinates info box */}
                {gpsCoordinates ? (
                  <div className="flex items-center gap-2.5 text-xs text-slate-800 font-mono flex-wrap bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 tracking-tight text-sm">
                      {formatCoordinates(gpsCoordinates.latitude, gpsCoordinates.longitude, 6)}
                    </span>
                    {gpsCoordinates.accuracy && (
                      <span className="text-xs font-sans text-emerald-800 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 whitespace-nowrap">
                        точність {formatGpsAccuracy(gpsCoordinates.accuracy)}
                      </span>
                    )}
                    {gpsCoordinates.timestamp && (
                      <span className="text-xs font-sans text-slate-500 whitespace-nowrap sm:ml-auto">
                        ({new Date(gpsCoordinates.timestamp).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })})
                      </span>
                    )}
                  </div>
                ) : gpsError ? (
                  <div className="text-xs text-rose-600 flex items-center gap-2 bg-rose-50 px-3 py-2 rounded-lg border border-rose-200">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    <span>{gpsError}</span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Фіксує координати магазину для інтерактивної карти візитів (через GPS датчик або автоматично за адресою ТТ).
                  </p>
                )}

                {/* Action Buttons Toolbar - strictly contained */}
                <div className="flex items-center gap-2 flex-wrap pt-0.5">
                  <button
                    type="button"
                    disabled={isGpsLoading}
                    onClick={() => handleFetchGps(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50 active:scale-95"
                    title="Оновити координати через GPS датчик телефону"
                  >
                    {isGpsLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Crosshair className="w-3.5 h-3.5" />
                    )}
                    <span>{gpsCoordinates ? 'Оновити GPS' : 'GPS датчик'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isGeocoding}
                    onClick={() => handleGeocodeFromAddress(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-sky-300 shadow-2xs transition-all cursor-pointer disabled:opacity-50 active:scale-95"
                    title="Визначити координати точки за адресою ТТ (навіть при відсутності супутників GPS)"
                  >
                    {isGeocoding ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-sky-600" />
                    )}
                    <span>За адресою ТТ</span>
                  </button>

                  {gpsCoordinates && (
                    <a
                      href={getGoogleMapsUrl(gpsCoordinates.latitude, gpsCoordinates.longitude)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white hover:bg-slate-50 text-blue-700 border border-slate-300 shadow-2xs transition-colors cursor-pointer"
                      title="Переглянути торгову точку на картах"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>На карті</span>
                    </a>
                  )}

                  {gpsCoordinates && (
                    <button
                      type="button"
                      onClick={() => {
                        setGpsCoordinates(null);
                        setGpsError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
                      title="Скинути координати"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Скинути</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Configurable Toggles for GPS & Offline Closing */}
              <div className="lg:w-96 rounded-lg bg-slate-50/90 border border-slate-200/90 p-3 space-y-2.5 text-xs text-slate-700 shrink-0">
                <div className="font-bold text-slate-800 text-xs flex items-center justify-between pb-1 border-b border-slate-200">
                  <span>Опції геолокації</span>
                  {gpsSuccessNotice && (
                    <span className="text-emerald-700 font-semibold animate-in fade-in duration-200 text-3xs flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      <span>{gpsSuccessNotice}</span>
                    </span>
                  )}
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoGpsEnabled}
                    onChange={(e) => setAutoGpsEnabled(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 mt-0.5 cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-medium text-slate-700 leading-snug">
                    Автоматично визначати та записувати GPS з датчика при збереженні
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoGeocodeByAddress}
                    onChange={(e) => handleToggleAutoGeocode(e.target.checked)}
                    className="rounded text-sky-600 focus:ring-sky-500 w-4 h-4 mt-0.5 cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-medium text-slate-700 leading-snug">
                    Автоматично ставити геомітку за адресою ТТ, якщо сигнал GPS відсутній (для карти візитів)
                  </span>
                </label>

                <div className="pt-2 border-t border-slate-200">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allowSaveWithoutGps}
                      onChange={(e) => handleToggleAllowWithoutGps(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 mt-0.5 cursor-pointer shrink-0"
                    />
                    <div className="leading-snug">
                      <span className="text-xs font-medium text-slate-700">
                        Дозволити закривати чек-лист при відсутності сигналу GPS на локації
                      </span>
                      <span className="text-xs text-amber-700 font-bold ml-1">(Опціонально)</span>
                      <div className="text-3xs text-slate-400 italic mt-0.5">
                        (Для підвалів, ТЦ та місць без супутникового зв'язку)
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Dedicated Auditor Field Card */}
          <div className="col-span-1 md:col-span-2 rounded-xl p-4 sm:p-5 border transition-all bg-white border-slate-200 shadow-2xs min-w-0 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-blue-600" />
                  <span>Аудитор (ПІБ) <span className="text-rose-500">*</span></span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(true)}
                  className="text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer shrink-0"
                >
                  + Внести себе в довідник
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-7 relative min-w-0">
                  <input
                    type="text"
                    list="auditors-datalist"
                    value={auditorName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAuditorName(val);
                      if (val.trim() && !isProtectedAuditorName(val)) {
                        setSavedDeviceAuditor(val.trim());
                      }
                    }}
                    onBlur={() => {
                      const clean = auditorName.trim();
                      if (isProtectedAuditorName(clean) && !isOwnerAuthorized && !isAdmin) {
                        if (onRequestAdminPin) {
                          onRequestAdminPin(
                            () => {
                              setSavedDeviceAuditor(clean);
                            },
                            `Для входу під персональним обліковим записом «${clean}»`
                          );
                        }
                        setAuditorName('');
                        setIsRegisterModalOpen(true);
                      } else if (clean) {
                        setSavedDeviceAuditor(clean);
                      }
                    }}
                    placeholder="Вкажіть ваше ім'я..."
                    className="w-full px-3 py-2 text-base bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 font-medium min-h-[44px]"
                  />
                  <datalist id="auditors-datalist">
                    {cleanAuditors.map((a, idx) => (
                      <option key={`dl-${a.id}-${idx}`} value={a.fullName}>
                        {isProtectedAuditorName(a.fullName) ? `🔒 ${a.fullName} (Лише автор)` : a.fullName} {a.role ? `(${a.role})` : ''} {a.factory && a.factory !== 'all' ? `[${a.factory}]` : ''}
                      </option>
                    ))}
                  </datalist>
                </div>

                {/* Quick Select from Directory */}
                <div className="sm:col-span-5 min-w-0">
                  <select
                    value={auditorName}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      if (isProtectedAuditorName(val) && !isOwnerAuthorized && !isAdmin) {
                        if (onRequestAdminPin) {
                          onRequestAdminPin(
                            () => {
                              setAuditorName(val);
                              setSavedDeviceAuditor(val);
                            },
                            `Для входу під захищеним обліковим записом «${val}»`
                          );
                        }
                        setAuditorName('');
                        setIsRegisterModalOpen(true);
                        return;
                      }
                      setAuditorName(val);
                      setSavedDeviceAuditor(val);
                    }}
                    className="w-full px-2.5 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer min-h-[44px]"
                    title="Швидкий вибір із довідника аудиторів"
                  >
                    <option value="">📋 З довідника...</option>
                    {cleanAuditors.map((a, idx) => {
                      const isProtected = isProtectedAuditorName(a.fullName);
                      return (
                        <option key={`sel-${a.id}-${idx}`} value={a.fullName}>
                          {isProtected ? `🔒 ${a.fullName} (Лише автор)` : a.fullName}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Quick 1-tap Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-400 font-medium mr-1">Швидко:</span>
                {isOwnerAuthorized || isAdmin ? (
                  cleanAuditors.slice(0, 4).map((a, idx) => {
                    const isProtected = isProtectedAuditorName(a.fullName);
                    return (
                      <button
                        key={`chip-auth-${a.id}-${idx}`}
                        type="button"
                        onClick={() => {
                          setAuditorName(a.fullName);
                          setSavedDeviceAuditor(a.fullName);
                        }}
                        className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer flex items-center gap-1 min-h-[32px] ${
                          auditorName === a.fullName
                            ? 'bg-blue-600 text-white font-bold shadow-2xs'
                            : 'bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700'
                        }`}
                      >
                        {isProtected && <ShieldCheck className="w-3 h-3 text-emerald-600" />}
                        <span>{a.fullName}</span>
                      </button>
                    );
                  })
                ) : (
                  <>
                    {cleanAuditors
                      .filter((a) => !isProtectedAuditorName(a.fullName))
                      .slice(0, 3)
                      .map((a, idx) => (
                        <button
                          key={`chip-pub-${a.id}-${idx}`}
                          type="button"
                          onClick={() => {
                            setAuditorName(a.fullName);
                            setSavedDeviceAuditor(a.fullName);
                          }}
                          className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer flex items-center gap-1 min-h-[32px] ${
                            auditorName === a.fullName
                              ? 'bg-blue-600 text-white font-bold shadow-2xs'
                              : 'bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700'
                          }`}
                        >
                          <span>{a.fullName}</span>
                        </button>
                      ))}
                    <button
                      type="button"
                      onClick={() => setIsRegisterModalOpen(true)}
                      className="px-2.5 py-1 text-xs rounded-md bg-blue-50 text-blue-700 font-bold border border-blue-200 hover:bg-blue-100 cursor-pointer flex items-center gap-1 transition-colors min-h-[32px]"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>+ Внести себе</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Account Protection status indicator */}
            {isProtectedAuditorName(auditorName) && (
              <div className="mt-2.5 text-xs">
                {isOwnerAuthorized || isAdmin ? (
                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Персональний акаунт автора (авторизовано)</span>
                  </span>
                ) : (
                  <span className="text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-semibold">
                    <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Захищено PIN: вхід дозволено лише автору</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="col-span-1 md:col-span-2 min-w-0">
            <label className="block text-xs font-medium text-slate-600 mb-1">Керуючий ТТ / Адміністратор</label>
            <input
              type="text"
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              placeholder="ПІБ Керуючого"
              className="w-full px-3 py-2 text-base bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white min-h-[44px]"
            />
          </div>

          <div className="col-span-1 md:col-span-2 min-w-0">
            <label className="block text-xs font-medium text-slate-600 mb-1">Дата аудиту</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-base bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white min-h-[44px]"
            />
          </div>

          <div className="col-span-1 md:col-span-2 min-w-0">
            <label className="block text-xs font-medium text-slate-600 mb-1">Час перевірки</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-3 py-2 text-base bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white min-h-[44px]"
            />
          </div>
        </div>
      </div>

      {/* Kiosk Format Configuration Card (Admin Protected) */}
      <div
        className={`p-4 rounded-xl border transition-all ${
          isKioskFormat
            ? 'bg-amber-50/80 border-amber-300 shadow-2xs'
            : 'bg-slate-50/70 border-slate-200'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-start sm:items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isKioskFormat}
              onChange={(e) => handleToggleKioskFormat(e.target.checked)}
              className="mt-0.5 sm:mt-0 w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
            />
            <div>
              <span className="text-sm font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                <span>🏪 Формат торгової точки: Кіоск (павільйон)</span>
                {isKioskFormat ? (
                  <span className="text-2xs bg-amber-200 text-amber-900 font-bold px-2 py-0.5 rounded-full border border-amber-300">
                    Режим Кіоску активний (макс. {totals.totalMax} б.)
                  </span>
                ) : (
                  <span className="text-2xs bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">
                    Стандартний магазин (100 б.)
                  </span>
                )}
                {!isAdmin && (
                  <span className="text-2xs bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded border border-amber-300 inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5 text-amber-700" /> Тільки для Admin
                  </span>
                )}
              </span>
              <p className="text-2xs text-slate-600 mt-0.5 leading-relaxed">
                Для ТТ формату Кіоск можна відмінити перевірку неактуальних пунктів — максимальна кількість балів автоматично рахується без них.
              </p>
            </div>
          </label>

          <div className="flex items-center gap-2 self-start sm:self-auto pl-7 sm:pl-0 flex-wrap">
            {isAdmin ? (
              <span className="inline-flex items-center gap-1 text-2xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-lg border border-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Адміністратор</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onRequestAdminPin?.(
                    () => {},
                    'Авторизація адміністратора для керування пунктами формату Кіоск'
                  )
                }
                className="inline-flex items-center gap-1 text-2xs bg-white hover:bg-amber-100 text-amber-900 font-bold px-2.5 py-1 rounded-lg border border-amber-300 transition-colors cursor-pointer shadow-2xs"
                title="Введіть PIN-код адміністратора для розблокування зміни пунктів"
              >
                <Lock className="w-3 h-3 text-amber-700" />
                <span>Ввести PIN адміністратора</span>
              </button>
            )}

            {isKioskFormat && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleApplyAllKioskExclusions(true)}
                  className="text-2xs px-2.5 py-1 font-bold text-amber-900 bg-amber-200/80 hover:bg-amber-300 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1"
                  title="Відмінити оцінювання всіх 4 пунктів (потрібні права адміністратора)"
                >
                  {!isAdmin && <Lock className="w-2.5 h-2.5 text-amber-700" />}
                  <span>Відмінити всі 4</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyAllKioskExclusions(false)}
                  className="text-2xs px-2.5 py-1 font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1"
                  title="Увімкнути оцінювання всіх 4 пунктів (потрібні права адміністратора)"
                >
                  {!isAdmin && <Lock className="w-2.5 h-2.5 text-slate-500" />}
                  <span>Оцінювати всі</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* The 4 Checkboxes as requested by user (Restricted to System Administrator) */}
        {isKioskFormat && (
          <div className="mt-3 pt-3 border-t border-amber-200/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2.5">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5 flex-wrap">
                <span>Відміна оцінювання пунктів (не враховуються в суму балів):</span>
                {!isAdmin && (
                  <span className="inline-flex items-center gap-1 text-3xs font-bold text-amber-900 bg-amber-200/90 px-1.5 py-0.5 rounded border border-amber-300">
                    <Lock className="w-2.5 h-2.5 text-amber-700" /> Доступ тільки з правами адміністратора
                  </span>
                )}
              </div>
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestAdminPin?.(
                      () => {},
                      'Авторизація адміністратора для налаштування пунктів Кіоску'
                    )
                  }
                  className="text-3xs text-blue-700 hover:text-blue-900 underline font-semibold inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                >
                  <Lock className="w-3 h-3 text-slate-500" />
                  <span>Розблокувати редагування (PIN)</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {KIOSK_RULES.map((rule, idx) => {
                const isExcluded = kioskExcludedKeys.includes(rule.key);
                return (
                  <label
                    key={rule.key}
                    onClick={(e) => {
                      if (!isAdmin) {
                        e.preventDefault();
                        handleToggleKioskKey(rule.key);
                      }
                    }}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                      isExcluded
                        ? 'bg-white border-amber-400 shadow-2xs text-slate-900 font-semibold ring-1 ring-amber-300'
                        : 'bg-white/70 border-slate-200 text-slate-600 hover:bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isExcluded}
                      onChange={() => {
                        if (isAdmin) handleToggleKioskKey(rule.key);
                      }}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="flex items-center gap-1">
                          {!isAdmin && (
                            <span title="Доступ тільки для адміністратора">
                              <Lock className="w-3 h-3 text-amber-600 shrink-0" />
                            </span>
                          )}
                          <span>
                            {idx + 1}. {rule.title}
                          </span>
                        </span>
                        {isExcluded ? (
                          <span className="text-3xs text-rose-700 bg-rose-50 px-1 py-0.5 rounded font-bold border border-rose-200 shrink-0">
                            Відмінено
                          </span>
                        ) : (
                          <span className="text-3xs text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded font-bold shrink-0">
                            В оцінці
                          </span>
                        )}
                      </div>
                      <div className="text-3xs text-slate-500 font-normal truncate mt-0.5" title={rule.description}>
                        {rule.description}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Sticky Score Summary Bar */}
      <div className="sticky top-14 sm:top-16 z-20 ios-glass-card p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-white/90 shadow-[0_12px_36px_-6px_rgba(15,23,42,0.1),inset_0_1.5px_1px_#fff]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 flex-wrap">
            <div>
              <div className="text-2xs sm:text-xs text-slate-500 font-medium">Загальний бал чек-листа:</div>
              <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
                <span className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums">
                  {totals.totalScore}
                </span>
                <span className="text-xs sm:text-sm text-slate-500 font-mono">/ {totals.totalMax} max</span>
                <span className="text-base sm:text-lg font-semibold text-blue-600 font-mono tabular-nums">
                  ({totals.percentage}%)
                </span>
                {totals.totalMax < 100 && (
                  <span className="text-3xs sm:text-2xs text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    Кіоск: без {100 - totals.totalMax} б.
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`inline-block px-2.5 sm:px-3 py-1 text-2xs sm:text-xs font-semibold rounded-xl border ${tier.badgeBg} ${tier.badgeText} ${tier.borderColor} shadow-2xs`}>
                {tier.label}
              </span>
            </div>
          </div>

          {/* View switcher: Mobile Cards vs Desktop Table */}
          <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
            {/* Quick Block progress bars (desktop only) */}
            <div className="hidden xl:flex items-center gap-2.5 mr-2">
              {totals.blockSummaries.map((bs) => (
                <div key={bs.blockId} className="text-center">
                  <div className="text-3xs text-slate-500 font-mono">Блок {bs.blockNumber}</div>
                  <div className="text-2xs font-semibold font-mono tabular-nums text-slate-800">
                    {bs.actualScore}/{bs.maxScore}
                  </div>
                  <div className="w-10 bg-slate-100 rounded-full h-1 mt-0.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        bs.percentage >= 80 ? 'bg-emerald-500' : bs.percentage >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, bs.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200/90 w-full sm:w-auto justify-center">
              <button
                type="button"
                onClick={() => setChecklistViewMode('cards')}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer min-h-[36px] ${
                  checklistViewMode === 'cards'
                    ? 'bg-white text-blue-900 shadow-2xs font-bold border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Зручний мобільний вигляд: картки з великими кнопками для смартфона"
              >
                <Smartphone className="w-3.5 h-3.5 text-blue-600" />
                <span>Картки (Мобільний)</span>
              </button>
              <button
                type="button"
                onClick={() => setChecklistViewMode('table')}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer min-h-[36px] ${
                  checklistViewMode === 'table'
                    ? 'bg-white text-blue-900 shadow-2xs font-bold border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Повна таблиця чек-листа"
              >
                <TableIcon className="w-3.5 h-3.5 text-slate-700" />
                <span>Таблиця</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Checklist Content: Mobile Cards Mode */}
      {checklistViewMode === 'cards' && (
        <div className="space-y-6">
          {blocks.map((block) => {
            const bSummary = totals.blockSummaries.find((bs) => bs.blockId === block.id);
            const blockTotal = bSummary?.actualScore ?? 0;
            const blockMax = bSummary?.maxScore ?? 0;
            const hasExcludedInBlock = block.items.some((it) => it.isExcluded);

            return (
              <section
                key={block.id}
                className="ios-glass-card rounded-3xl p-4 sm:p-5 border border-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-4"
              >
                {/* Block Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-sm shadow-xs font-mono">
                      {block.number}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                        {block.title}
                      </h3>
                      {hasExcludedInBlock && (
                        <span className="text-3xs text-amber-800 bg-amber-50 font-semibold px-2 py-0.5 rounded-full border border-amber-200 inline-block mt-0.5">
                          Відкориговано для Кіоску
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono font-bold text-sm text-blue-950 bg-blue-50 px-2.5 py-1 rounded-xl border border-blue-200">
                      {blockTotal} <span className="text-xs text-slate-500 font-normal">/ {blockMax} б.</span>
                    </span>
                  </div>
                </div>

                {/* Items in this block */}
                <div className="space-y-4">
                  {block.items.map((item) => {
                    const isPerfect = !item.isExcluded && item.score === item.maxScore;
                    const isZero = !item.isExcluded && item.score === 0;
                    const quickOptions = getQuickScoreOptions(item.maxScore);

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 sm:p-4 rounded-2xl border transition-all space-y-3 ${
                          item.isExcluded
                            ? 'bg-slate-50/70 border-slate-200 opacity-80'
                            : isPerfect
                            ? 'bg-emerald-50/20 border-emerald-200/90 shadow-2xs'
                            : isZero
                            ? 'bg-rose-50/20 border-rose-200/90 shadow-2xs'
                            : 'bg-white border-slate-200/90 shadow-2xs'
                        }`}
                      >
                        {/* Item Header */}
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono font-bold text-xs shrink-0 mt-0.5">
                              {item.number}
                            </span>
                            <div className="min-w-0">
                              <p className={`text-base leading-snug font-medium ${
                                item.isExcluded ? 'text-slate-500 line-through' : 'text-slate-900'
                              }`}>
                                {item.text}
                              </p>
                              {item.isExcluded ? (
                                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-3xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                    🏪 Відмінено для Кіоску (0 із 0 б.)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleItemExclusion(block.id, item.id)}
                                    className="text-3xs text-blue-700 hover:text-blue-900 font-semibold underline cursor-pointer inline-flex items-center gap-1"
                                    title={isAdmin ? "Повернути цей пункт до оцінки" : "Повернути цей пункт до оцінки (потрібні права адміністратора)"}
                                  >
                                    {!isAdmin && <Lock className="w-2.5 h-2.5 text-slate-400" />}
                                    <span>Повернути до оцінки</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="mt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleItemExclusion(block.id, item.id)}
                                    className="text-3xs text-slate-400 hover:text-amber-800 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                    title={isAdmin ? "Відмінити цей пункт для Кіоску" : "Відмінити цей пункт (потрібні права адміністратора)"}
                                  >
                                    {!isAdmin && <Lock className="w-2.5 h-2.5 text-slate-400" />}
                                    <span>🚫 Відмінити для Кіоску</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <span className="text-2xs font-bold text-slate-500 font-mono">
                              max {item.maxScore} б.
                            </span>
                          </div>
                        </div>

                        {/* Interactive Score Stepper & Quick Chips */}
                        {!item.isExcluded && (
                          <div className="pt-1.5 border-t border-slate-100/90 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              {/* Large Touch Stepper */}
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleScoreChange(block.id, item.id, item.score - 1)}
                                  disabled={item.score <= 0}
                                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-90 text-slate-800 flex items-center justify-center font-bold text-lg disabled:opacity-30 cursor-pointer transition-transform select-none border border-slate-200"
                                  title="Зменшити бал"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  max={item.maxScore}
                                  value={item.score}
                                  onChange={(e) =>
                                    handleScoreChange(block.id, item.id, parseInt(e.target.value, 10) || 0)
                                  }
                                  className={`w-16 h-11 text-center font-mono font-bold text-lg py-1 border rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500 tabular-nums ${
                                    isPerfect
                                      ? 'border-emerald-300 text-emerald-700 bg-emerald-50/40'
                                      : isZero
                                      ? 'border-rose-300 text-rose-700 bg-rose-50/40'
                                      : 'border-amber-300 text-amber-700 bg-amber-50/40'
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => handleScoreChange(block.id, item.id, item.score + 1)}
                                  disabled={item.score >= item.maxScore}
                                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-90 text-slate-800 flex items-center justify-center font-bold text-lg disabled:opacity-30 cursor-pointer transition-transform select-none border border-slate-200"
                                  title="Збільшити бал"
                                >
                                  +
                                </button>
                                <span className="text-2xs text-slate-400 font-mono ml-1">
                                  / {item.maxScore}
                                </span>
                              </div>

                              {/* Quick 1-tap score chips (Thumb friendly >= 42x42px) */}
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {quickOptions.map((val) => (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() => handleScoreChange(block.id, item.id, val)}
                                    className={`min-w-[44px] min-h-[42px] px-3.5 py-2 text-sm font-bold font-mono rounded-xl transition-all cursor-pointer active:scale-95 select-none ${
                                      item.score === val
                                        ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-500/30'
                                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80'
                                    }`}
                                  >
                                    {val}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Comment textarea */}
                        <div className="pt-1">
                          <textarea
                            rows={item.isExcluded ? 1 : 2}
                            value={item.comment}
                            onChange={(e) => handleCommentChange(block.id, item.id, e.target.value)}
                            placeholder={
                              item.isExcluded
                                ? 'Пункт відмінено для Кіоску (за бажанням примітка)...'
                                : 'Коментар або зауваження до пункту (опціонально)...'
                            }
                            className={`w-full p-2.5 text-base border rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400 transition-colors ${
                              item.isExcluded
                                ? 'border-slate-200 bg-slate-50/60 text-slate-500'
                                : item.comment.trim()
                                ? 'border-blue-300 bg-blue-50/20 text-slate-900'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          />
                        </div>

                        {/* Photo Attachments with Direct 1-Tap Camera & Gallery */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-colors shadow-2xs min-h-[44px] active:scale-95 select-none">
                            <Camera className="w-4 h-4 text-blue-600 shrink-0" />
                            <span>Зробити фото</span>
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={(e) => handleAddPhoto(block.id, item.id, e, true)}
                            />
                          </label>

                          <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors min-h-[44px] active:scale-95 select-none">
                            <ImageIcon className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>З галереї</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleAddPhoto(block.id, item.id, e, false)}
                            />
                          </label>

                          {/* Photos preview strip with direct touch buttons */}
                          {item.photos && item.photos.length > 0 && (
                            <div className="flex items-center gap-2 flex-wrap pl-1">
                              {item.photos.map((photo, pIdx) => (
                                <div
                                  key={pIdx}
                                  className="relative w-12 h-12 rounded-xl border border-slate-300 overflow-hidden shadow-2xs shrink-0 group"
                                >
                                  <img
                                    src={photo}
                                    alt="evidence"
                                    className="w-full h-full object-cover"
                                  />
                                  {/* Direct delete button with 32x32 hit area on touch */}
                                  <button
                                    type="button"
                                    onClick={() => handleRemovePhoto(block.id, item.id, pIdx)}
                                    className="absolute -top-0.5 -right-0.5 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
                                    title="Видалити фото"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      downloadPhotoToDevice(
                                        photo,
                                        `Audit_${(storeNumber || 'TT').replace(/[^a-zA-Z0-9_-]/g, '_')}_${block.id}_${item.id}_${pIdx + 1}.jpg`
                                      )
                                    }
                                    className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-md bg-slate-900/80 text-white flex items-center justify-center text-3xs cursor-pointer"
                                    title="Зберегти на телефон"
                                  >
                                    <Download className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Checklist Table - Styled with iOS 27 Glassmorphism Frame (Table Mode) */}
      {checklistViewMode === 'table' && (
        <div className="ios-glass-card rounded-3xl border border-white/85 shadow-[0_16px_40px_-8px_rgba(15,23,42,0.06),inset_0_1.5px_1px_#fff] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                {/* Blue Header matching the image */}
                <tr className="bg-[#2B6CB0] text-white text-xs font-bold tracking-wide">
                  <th className="py-3 px-3 w-16 text-center border-r border-blue-600/40">№</th>
                  <th className="py-3 px-4 border-r border-blue-600/40">Блок контролю / Критерій</th>
                  <th className="py-3 px-3 w-28 text-center border-r border-blue-600/40">Бали max.</th>
                  <th className="py-3 px-4 w-40 text-center border-r border-blue-600/40">Бали</th>
                  <th className="py-3 px-4 min-w-[280px]">Коментарі та зауваження</th>
                </tr>
              </thead>
              <tbody>
                {blocks.map((block) => {
                  const bSummary = totals.blockSummaries.find((bs) => bs.blockId === block.id);
                  const blockTotal = bSummary?.actualScore ?? 0;
                  const blockMax = bSummary?.maxScore ?? 0;
                  const hasExcludedInBlock = block.items.some((it) => it.isExcluded);

                  return (
                    <React.Fragment key={block.id}>
                      {/* Block Header Row (Headline / Title 2: 20pt SemiBold) */}
                      <tr className="bg-[#EBF8FF] border-y border-blue-200 font-semibold text-slate-900 text-lg sm:text-xl">
                        <td className="py-3 px-3 text-center border-r border-blue-200 font-mono text-[#2B6CB0]">
                          {block.number}
                        </td>
                        <td className="py-3 px-4 border-r border-blue-200 text-slate-900">
                          <div className="flex items-center justify-between gap-2">
                            <span>{block.title}</span>
                            {hasExcludedInBlock && (
                              <span className="text-3xs text-amber-800 bg-amber-100 font-semibold px-2 py-0.5 rounded-full border border-amber-300">
                                Відкориговано для Кіоску
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center border-r border-blue-200 font-mono tabular-nums text-slate-800">
                          {blockMax}
                        </td>
                        <td className="py-3 px-4 text-center border-r border-blue-200 font-mono tabular-nums text-blue-900 font-bold">
                          {blockTotal} <span className="text-xs font-normal text-slate-500">/ {blockMax}</span>
                        </td>
                        <td className="py-3 px-4 text-xs font-normal text-slate-500 italic">
                          {blockMax === 0
                            ? 'Усі критерії блоку відмінено'
                            : blockTotal === blockMax
                            ? 'Усі оцінювані критерії блоку виконано на 100%'
                            : `Зниження на ${blockMax - blockTotal} балів`}
                        </td>
                      </tr>

                      {/* Criteria Items */}
                      {block.items.map((item) => {
                        return (
                          <tr
                            key={item.id}
                            className={`border-b border-slate-100 transition-colors ${
                              item.isExcluded
                                ? 'bg-slate-50/50 opacity-75'
                                : 'hover:bg-blue-50/20'
                            }`}
                          >
                            {/* Number */}
                            <td className="py-3 px-3 text-center border-r border-slate-100 font-mono text-xs text-slate-500 align-top">
                              {item.number}
                            </td>

                            {/* Criterion Text (Body / основний контент: 16pt Regular) */}
                            <td className="py-3 px-4 border-r border-slate-100 text-slate-800 align-top leading-relaxed">
                              <div className="space-y-1.5">
                                <span
                                  className={`text-base font-normal ${
                                    item.isExcluded ? 'text-slate-600 line-through decoration-slate-400' : 'text-slate-900'
                                  }`}
                                >
                                  {item.text}
                                </span>

                                {/* Kiosk status & toggle action */}
                                <div className="flex items-center gap-2 flex-wrap pt-0.5">
                                  {item.isExcluded ? (
                                    <>
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-3xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                        🏪 Відмінено для Кіоску (0 із 0 б.)
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleItemExclusion(block.id, item.id)}
                                        className="text-3xs text-blue-700 hover:text-blue-900 font-semibold underline cursor-pointer inline-flex items-center gap-1"
                                        title={isAdmin ? "Повернути цей пункт до активного оцінювання" : "Повернути цей пункт до оцінки (потрібні права адміністратора)"}
                                      >
                                        {!isAdmin && <Lock className="w-2.5 h-2.5 text-slate-400" />}
                                        <span>Повернути до оцінки</span>
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleItemExclusion(block.id, item.id)}
                                      className="text-3xs text-slate-400 hover:text-amber-800 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                      title={isAdmin ? "Відмінити перевірку цього пункту для формату Кіоск" : "Відмінити цей пункт (потрібні права адміністратора)"}
                                    >
                                      {!isAdmin && <Lock className="w-2.5 h-2.5 text-slate-400" />}
                                      <span>🚫 Відмінити (Кіоск)</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Max Score */}
                            <td className="py-3 px-3 text-center border-r border-slate-100 text-xs font-mono tabular-nums text-slate-600 align-top">
                              {item.isExcluded ? (
                                <div className="space-y-0.5">
                                  <span className="line-through text-slate-400 text-xs">{item.maxScore}</span>
                                  <span className="block text-3xs text-amber-700 font-bold font-sans">0 б.</span>
                                </div>
                              ) : (
                                item.maxScore
                              )}
                            </td>

                            {/* Score input / buttons */}
                            <td className="py-2.5 px-3 border-r border-slate-100 align-top">
                              {item.isExcluded ? (
                                <div className="flex flex-col items-center justify-center gap-1 py-1 text-center">
                                  <span className="px-3 py-1 bg-slate-200/80 text-slate-600 font-bold text-xs rounded-md border border-slate-300 shadow-2xs">
                                    Н/З
                                  </span>
                                  <span className="text-3xs text-slate-500 font-medium">не оцінюється</span>
                                </div>
                              ) : (
                                <div className="flex flex-col items-center gap-1.5">
                                  {/* Numeric Input with stepper */}
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleScoreChange(block.id, item.id, item.score - 1)}
                                      disabled={item.score <= 0}
                                      className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm disabled:opacity-40 cursor-pointer active:scale-95"
                                    >
                                      -
                                    </button>
                                    <input
                                      type="number"
                                      min={0}
                                      max={item.maxScore}
                                      value={item.score}
                                      onChange={(e) =>
                                        handleScoreChange(block.id, item.id, parseInt(e.target.value, 10) || 0)
                                      }
                                      className={`w-14 text-center font-mono font-bold text-sm py-1 border rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500 tabular-nums ${
                                        item.score === item.maxScore
                                          ? 'border-emerald-300 text-emerald-700 bg-emerald-50/30'
                                          : item.score === 0
                                          ? 'border-rose-300 text-rose-700 bg-rose-50/30'
                                          : 'border-amber-300 text-amber-700 bg-amber-50/30'
                                      }`}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleScoreChange(block.id, item.id, item.score + 1)}
                                      disabled={item.score >= item.maxScore}
                                      className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm disabled:opacity-40 cursor-pointer active:scale-95"
                                    >
                                      +
                                    </button>
                                  </div>

                                  {/* Quick selection chips dynamically matching question maxScore */}
                                  <div className="flex items-center justify-center gap-1 flex-wrap">
                                    {getQuickScoreOptions(item.maxScore).map((val) => (
                                      <button
                                        key={val}
                                        type="button"
                                        onClick={() => handleScoreChange(block.id, item.id, val)}
                                        className={`px-2 py-1 text-xs font-mono rounded-lg transition-colors cursor-pointer min-w-[28px] ${
                                          item.score === val
                                            ? 'bg-blue-600 text-white font-bold shadow-2xs'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                      >
                                        {val}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* Comments & Photo */}
                            <td className="py-2.5 px-4 align-top">
                              <div className="space-y-2">
                                <textarea
                                  rows={item.isExcluded ? 1 : 2}
                                  value={item.comment}
                                  onChange={(e) => handleCommentChange(block.id, item.id, e.target.value)}
                                  placeholder={
                                    item.isExcluded
                                      ? 'Пункт відмінено для Кіоску (за бажанням примітка)...'
                                      : 'Коментар / зауваження (опціонально)...'
                                  }
                                  className={`w-full p-2 text-xs border rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400 transition-colors ${
                                    item.isExcluded
                                      ? 'border-slate-200 bg-slate-50/60 text-slate-500'
                                      : item.comment.trim()
                                      ? 'border-blue-300 bg-blue-50/20 text-slate-800'
                                      : 'border-slate-200 bg-white hover:border-slate-300'
                                  }`}
                                />

                                {/* Photo upload and thumbnails with phone gallery download */}
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  {/* Button 1: Take photo with camera */}
                                  <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 text-2xs font-bold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors shadow-2xs">
                                    <Camera className="w-3.5 h-3.5 text-blue-600" />
                                    <span>Зробити фото</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      capture="environment"
                                      className="hidden"
                                      onChange={(e) => handleAddPhoto(block.id, item.id, e, true)}
                                    />
                                  </label>

                                  {/* Button 2: Choose from phone gallery */}
                                  <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 text-2xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors">
                                    <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
                                    <span>З галереї</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => handleAddPhoto(block.id, item.id, e, false)}
                                    />
                                  </label>

                                  {item.photos &&
                                    item.photos.map((photo, pIdx) => (
                                      <div
                                        key={pIdx}
                                        className="relative group w-9 h-9 rounded-md border border-slate-300 overflow-hidden shadow-2xs"
                                      >
                                        <img
                                          src={photo}
                                          alt="evidence"
                                          className="w-full h-full object-cover"
                                        />
                                        {/* Hover/Tap actions: Download copy to gallery + Delete */}
                                        <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              downloadPhotoToDevice(
                                                photo,
                                                `Audit_${(storeNumber || 'TT').replace(/[^a-zA-Z0-9_-]/g, '_')}_${block.id}_${item.id}_${pIdx + 1}.jpg`
                                              )
                                            }
                                            className="p-1 text-white hover:text-emerald-300"
                                            title="Зберегти в галерею телефону"
                                          >
                                            <Download className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleRemovePhoto(block.id, item.id, pIdx)}
                                            className="p-1 text-white hover:text-rose-300"
                                            title="Видалити фото"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}

                {/* Total Footer Row matching the "ИТОГО" from the image */}
                <tr className="bg-[#2B6CB0] text-white font-bold text-sm">
                  <td colSpan={2} className="py-3 px-4 uppercase tracking-wider text-right border-r border-blue-600/40">
                    ИТОГО / РАЗОМ:
                  </td>
                  <td className="py-3 px-3 text-center border-r border-blue-600/40 font-mono tabular-nums text-white">
                    {totals.totalMax}
                  </td>
                  <td className="py-3 px-4 text-center border-r border-blue-600/40 font-mono tabular-nums text-yellow-300 text-base">
                    {totals.totalScore}{' '}
                    <span className="text-2xs font-normal text-blue-100">/ {totals.totalMax}</span>
                  </td>
                  <td className="py-3 px-4 text-xs font-normal text-blue-100">
                    Виконання стандартів: <strong>{totals.percentage}%</strong> ({tier.label})
                    {totals.totalMax < 100 && (
                      <span className="ml-2 text-3xs bg-blue-700/80 px-2 py-0.5 rounded text-white border border-blue-400/40">
                        База: {totals.totalMax} б. (Кіоск)
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* General Comments & Action Plan */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
              Загальний висновок аудитора
            </label>
            <button
              type="button"
              onClick={handleAutoGenerateSummary}
              className="text-2xs font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded transition-colors cursor-pointer flex items-center gap-1 border border-blue-200"
              title="Сформувати висновок на основі виставлених балів та зауважень"
            >
              <Sparkles className="w-3 h-3 text-blue-600" />
              <span>Згенерувати за балами</span>
            </button>
          </div>
          <textarea
            rows={3}
            value={generalComment}
            onChange={(e) => setGeneralComment(e.target.value)}
            placeholder="Підсумкова оцінка роботи зміни, загальне враження від точки, ключові позитивні та негативні моменти..."
            className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-800"
          />
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
              План усунення зауважень та терміни
            </label>
            {totals.percentage < 100 && (
              <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                Потрібен план дій
              </span>
            )}
          </div>
          <textarea
            rows={3}
            value={correctiveActions}
            onChange={(e) => setCorrectiveActions(e.target.value)}
            placeholder="Які заходи має вжити керуючий ТТ, терміни усунення порушень та дата контрольного аудиту..."
            className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-800"
          />
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="ios-glass-card p-4 sm:p-5 rounded-3xl border border-white/85 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-[0_12px_36px_-6px_rgba(15,23,42,0.06),inset_0_1.5px_1px_#fff] pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.75rem))]">
        {formError ? (
          <div className="text-xs font-semibold text-rose-800 bg-rose-50/85 px-3.5 py-2 rounded-2xl border border-rose-200/80 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{formError}</span>
          </div>
        ) : (
          <div className="text-2xs text-slate-500 flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Всі бали захищені автозбереженням</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCancelClick}
            className="ios-glass-btn px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-2xl cursor-pointer active:scale-95"
          >
            Скасувати
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSubmit('draft')}
            className="ios-glass-btn px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-950 rounded-2xl cursor-pointer disabled:opacity-50 active:scale-95"
          >
            Зберегти як чернетку
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSubmit('completed')}
            className="ios-glass-btn-primary btn-cta flex items-center justify-center gap-2.5 px-6 py-3 text-base font-semibold min-h-[48px] rounded-2xl shadow-[0_8px_24px_-4px_rgba(37,99,235,0.45)] cursor-pointer disabled:opacity-50 active:scale-95"
          >
            {isSubmitting ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Збереження...</span>
              </>
            ) : (
              <>
                <FileCheck className="w-5 h-5" />
                <span>Завершити та зафіксувати</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Confirmation Modal: Exit / Cancel Form */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 mb-3 text-slate-800">
              <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                <ArrowLeft className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Вийти з форми перевірки?
                </h3>
                <p className="text-2xs text-slate-500">
                  {storeNumber ? `${storeNumber} (${factory})` : 'Поточна перевірка'}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 mb-5 text-xs text-slate-700 space-y-1.5">
              <p className="leading-relaxed">
                Поточні заповнені бали, примітки та фото автоматично збережені в пам'яті телефону як <strong>чернетка</strong>.
              </p>
              <p className="text-2xs text-slate-500">
                Ви зможете повернутися і продовжити заповнення чек-листа в будь-який зручний момент.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
              <button
                type="button"
                onClick={confirmCancelDiscardDraft}
                className="px-3 py-2 text-2xs text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg font-semibold transition-colors cursor-pointer text-left sm:text-center"
              >
                Видалити чернетку і вийти
              </button>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Залишитися
                </button>
                <button
                  type="button"
                  onClick={confirmCancelKeepDraft}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Зберегти і вийти
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Discard / Clear Draft */}
      {isDiscardModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 sm:p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 mb-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Видалити чернетку?
                </h3>
                <p className="text-2xs text-slate-500">Повне скидання форми</p>
              </div>
            </div>

            <div className="bg-rose-50/60 p-3.5 rounded-xl border border-rose-200 mb-5 text-xs text-rose-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-rose-800">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>Увага: дія незворотна!</span>
              </div>
              <p className="text-2xs text-rose-800 leading-relaxed">
                Усі внесені вами бали чек-листа, коментарі та прикріплені фотографії буде видалено. Форма повернеться до початкового стану.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsDiscardModalOpen(false)}
                className="px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg font-medium cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={confirmDiscardDraft}
                className="px-4 py-2 text-xs bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Так, видалити чернетку</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Self-registration & Profile Picker Modal */}
      <RegisterAuditorModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        onRegister={handleAuditorRegistered}
        existingAuditors={auditors}
      />
    </div>
  );
};
