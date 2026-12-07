import React, { useState, useMemo } from 'react';
import {
  Settings,
  Store,
  CheckSquare,
  Plus,
  Edit2,
  Save,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Search,
  Check,
  X,
  HelpCircle,
  Archive,
  ArchiveRestore,
  ShieldCheck,
  Eye,
  EyeOff,
  Trash2,
  Info,
  User,
  Calendar,
  Mail,
  Code2,
  Sparkles,
  Clock,
  Lock,
  KeyRound,
  ShieldAlert,
  Download,
  Database,
  Upload,
  Users,
  HardDrive,
  FileCode,
  FileSpreadsheet,
  BookOpen,
  MapPin,
  Navigation,
  Compass,
} from 'lucide-react';
import { AuditBlock, ChecklistItem, AuditRecord, AuditorProfile } from '../types/audit';
import { KIOSK_RULES, itemMatchesKioskKey } from '../data/defaultChecklist';
import { FACTORIES, StoreDirectoryItem } from '../data/storesDirectory';
import { ALL_DIRECTORY_STORES } from '../data/storesList';
import { DownloadChecklistModal } from './DownloadChecklistModal';
import { DataImportModal } from './DataImportModal';
import { ClearTestAuditsModal } from './ClearTestAuditsModal';
import { AuditorsDirectoryTab } from './AuditorsDirectoryTab';
import { InstructionModal } from './InstructionModal';
import { INSTRUCTION_PLAIN_TEXT } from '../data/instructionText';
import {
  PeriodType,
  getDateRangeForPeriod,
  isDateInRange,
  formatDateToISO,
} from '../utils/datePeriodUtils';
import {
  exportAuditsAsCSV,
  exportAuditsToExcel,
  downloadFullAppBackup,
  getAllowSaveWithoutGps,
  setAllowSaveWithoutGps,
  getAutoGeocodeByAddress,
  setAutoGeocodeByAddress,
} from '../utils/storage';

interface SettingsViewProps {
  checklistTemplate: AuditBlock[];
  onSaveChecklistTemplate: (blocks: AuditBlock[]) => Promise<void> | void;
  onResetChecklistTemplate: () => void;
  customStores: StoreDirectoryItem[];
  onAddCustomStore: (store: StoreDirectoryItem) => Promise<void> | void;
  onDeleteCustomStore: (storeId: string) => Promise<void> | void;
  adminPin?: string;
  onChangeAdminPin?: (newPin: string) => Promise<void> | void;
  audits?: AuditRecord[];
  onImportAudits?: (audits: AuditRecord[]) => Promise<void> | void;
  periodType?: PeriodType;
  setPeriodType?: (period: PeriodType) => void;
  customStartDate?: string;
  setCustomStartDate?: (date: string) => void;
  customEndDate?: string;
  setCustomEndDate?: (date: string) => void;
  onDeleteTestAudits?: () => Promise<void> | void;
  auditors?: AuditorProfile[];
  onSaveAuditors?: (auditors: AuditorProfile[]) => Promise<void> | void;
  deviceAuditor?: string;
  onSetDeviceAuditor?: (name: string) => void;
  onOpenBackup?: () => void;
  onOpenStoresDirectory?: () => void;
  isAdmin?: boolean;
  onRequestAdminPin?: (onSuccess: () => void, description?: string) => void;
  isOwnerAuthorized?: boolean;
  onDeauthorizeOwner?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  checklistTemplate,
  onSaveChecklistTemplate,
  onResetChecklistTemplate,
  customStores,
  onAddCustomStore,
  onDeleteCustomStore,
  adminPin = '2026',
  onChangeAdminPin,
  audits = [],
  onImportAudits,
  onOpenBackup,
  onOpenStoresDirectory,
  periodType = 'all',
  setPeriodType,
  customStartDate = '',
  setCustomStartDate,
  customEndDate = '',
  setCustomEndDate,
  onDeleteTestAudits,
  auditors = [],
  onSaveAuditors,
  deviceAuditor = '',
  onSetDeviceAuditor,
  isAdmin = true,
  onRequestAdminPin,
  isOwnerAuthorized = false,
  onDeauthorizeOwner,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'checklist' | 'stores' | 'auditors' | 'data' | 'security' | 'about'>('checklist');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isClearTestModalOpen, setIsClearTestModalOpen] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [isInstructionModalOpen, setIsInstructionModalOpen] = useState(false);

  const handleDownloadInstructionTxt = () => {
    const blob = new Blob([INSTRUCTION_PLAIN_TEXT], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'INSTRUCTION_Аудит_ТТ.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // PIN code change state
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinChangeError, setPinChangeError] = useState('');
  const [pinChangeSuccess, setPinChangeSuccess] = useState(false);
  const [showPinInput, setShowPinInput] = useState(false);

  // GPS & Geolocation configuration state
  const [allowSaveWithoutGps, setAllowSaveWithoutGpsState] = useState<boolean>(() => getAllowSaveWithoutGps());
  const [autoGeocodeByAddress, setAutoGeocodeByAddressState] = useState<boolean>(() => getAutoGeocodeByAddress());
  const [gpsSettingsSuccess, setGpsSettingsSuccess] = useState<string | null>(null);

  const handleToggleAllowSaveWithoutGps = (checked: boolean) => {
    setAllowSaveWithoutGpsState(checked);
    setAllowSaveWithoutGps(checked);
    setGpsSettingsSuccess('Налаштування GPS успішно оновлено');
    setTimeout(() => setGpsSettingsSuccess(null), 3000);
  };

  const handleToggleAutoGeocode = (checked: boolean) => {
    setAutoGeocodeByAddressState(checked);
    setAutoGeocodeByAddress(checked);
    setGpsSettingsSuccess('Налаштування геокодування успішно оновлено');
    setTimeout(() => setGpsSettingsSuccess(null), 3000);
  };

  // Checklist editor state
  const [blocks, setBlocks] = useState<AuditBlock[]>(() =>
    JSON.parse(JSON.stringify(checklistTemplate))
  );
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingNumber, setEditingNumber] = useState('');
  const [savedSuccessNotice, setSavedSuccessNotice] = useState(false);
  const [checklistFilter, setChecklistFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);

  // New question form state
  const [newQuestionBlockId, setNewQuestionBlockId] = useState<number>(1);
  const [newQuestionNumber, setNewQuestionNumber] = useState('');
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionScore, setNewQuestionScore] = useState<number>(5);
  const [isAddingQuestion, setIsAddingQuestion] = useState(false);

  // Store form state
  const [storeFactory, setStoreFactory] = useState(FACTORIES[0]);
  const [customFactoryInput, setCustomFactoryInput] = useState('');
  const [storeNumber, setStoreNumber] = useState('');
  const [storeCity, setStoreCity] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeSearch, setStoreSearch] = useState('');
  const [storeSavedNotice, setStoreSavedNotice] = useState(false);

  // Sync state if prop changes outside
  React.useEffect(() => {
    setBlocks(JSON.parse(JSON.stringify(checklistTemplate)));
  }, [checklistTemplate]);

  // Compute active date boundaries for data period
  const activeDateRange = useMemo(() => {
    return getDateRangeForPeriod(periodType, customStartDate, customEndDate);
  }, [periodType, customStartDate, customEndDate]);

  // Filtered audits for the selected period
  const filteredAudits = useMemo(() => {
    return audits.filter((audit) => {
      return isDateInRange(audit.date, activeDateRange.startDate, activeDateRange.endDate);
    });
  }, [audits, activeDateRange]);

  // Test audits filter
  const testAudits = useMemo(() => {
    return audits.filter(
      (a) =>
        a.id.startsWith('audit-00') ||
        a.id.startsWith('demo-') ||
        a.auditorName === 'Олександр Коваленко' ||
        a.auditorName === 'Олена Бондаренко' ||
        a.auditorName === 'Дмитро Мельник' ||
        a.auditorName === 'Ірина Мороз'
    );
  }, [audits]);

  // Total checklist score calculation - ONLY FOR ACTIVE QUESTIONS
  const totalScore = useMemo(() => {
    return blocks.reduce((acc, block) => {
      const activeItems = block.items.filter((it) => it.isActive !== false);
      const blockSum = activeItems.reduce((bAcc, it) => bAcc + (Number(it.maxScore) || 0), 0);
      return acc + blockSum;
    }, 0);
  }, [blocks]);

  // Count active vs archived questions
  const { totalActiveQuestions, totalArchivedQuestions } = useMemo(() => {
    let active = 0;
    let archived = 0;
    blocks.forEach((b) => {
      b.items.forEach((it) => {
        if (it.isActive === false) archived++;
        else active++;
      });
    });
    return { totalActiveQuestions: active, totalArchivedQuestions: archived };
  }, [blocks]);

  const scoreDifference = totalScore - 100;
  const isScoreValid = totalScore === 100;

  // Handle score change for an active item
  const handleScoreChange = (blockId: number, itemId: string, newMax: number) => {
    const val = Math.max(0, Math.min(100, Math.floor(newMax) || 0));
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        const updatedItems = b.items.map((it) => (it.id === itemId ? { ...it, maxScore: val } : it));
        const activeItems = updatedItems.filter((it) => it.isActive !== false);
        const blockMax = activeItems.reduce((s, it) => s + (Number(it.maxScore) || 0), 0);
        return { ...b, maxScore: blockMax, items: updatedItems };
      })
    );
  };

  // Start editing item text/number
  const handleStartEditItem = (item: ChecklistItem) => {
    setEditingItemId(item.id);
    setEditingNumber(item.number);
    setEditingText(item.text);
  };

  // Save edited item
  const handleSaveItemEdit = (blockId: number, itemId: string) => {
    if (!editingText.trim()) return;
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        return {
          ...b,
          items: b.items.map((it) =>
            it.id === itemId
              ? { ...it, number: editingNumber.trim() || it.number, text: editingText.trim() }
              : it
          ),
        };
      })
    );
    setEditingItemId(null);
  };

  // Reassign or link a checklist question to one of the 4 Kiosk exclusion rules
  const handleAssignKioskKey = (ruleKey: string, targetItemId: string) => {
    setBlocks((prev) =>
      prev.map((b) => ({
        ...b,
        items: b.items.map((it) => {
          if (it.kioskKey === ruleKey && it.id !== targetItemId) {
            const copy = { ...it };
            delete copy.kioskKey;
            return copy;
          }
          if (it.id === targetItemId) {
            return { ...it, kioskKey: ruleKey };
          }
          return it;
        }),
      }))
    );
  };

  // Deactivate (Archive) an old question to preserve historical audits
  const handleDeactivateItem = (blockId: number, itemId: string) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        const updatedItems = b.items.map((it) => {
          if (it.id === itemId) {
            return { ...it, isActive: false, maxScore: 0 };
          }
          return it;
        });
        const activeItems = updatedItems.filter((it) => it.isActive !== false);
        const blockMax = activeItems.reduce((s, it) => s + (Number(it.maxScore) || 0), 0);
        return { ...b, maxScore: blockMax, items: updatedItems };
      })
    );
  };

  // Reactivate an archived question
  const handleReactivateItem = (blockId: number, itemId: string) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        const updatedItems = b.items.map((it) => {
          if (it.id === itemId) {
            return { ...it, isActive: true, maxScore: 5 };
          }
          return it;
        });
        const activeItems = updatedItems.filter((it) => it.isActive !== false);
        const blockMax = activeItems.reduce((s, it) => s + (Number(it.maxScore) || 0), 0);
        return { ...b, maxScore: blockMax, items: updatedItems };
      })
    );
  };

  // Add new question
  const handleAddQuestion = () => {
    if (!newQuestionText.trim()) {
      alert('Будь ласка, введіть формулювання питання');
      return;
    }

    const block = blocks.find((b) => b.id === newQuestionBlockId);
    if (!block) return;

    const nextIndex = block.items.length + 1;
    const itemNum = newQuestionNumber.trim() || `${block.number}.${nextIndex}`;
    const newItemId = `${block.number}.${Date.now().toString().slice(-4)}`;

    const newItem: ChecklistItem = {
      id: newItemId,
      number: itemNum,
      text: newQuestionText.trim(),
      maxScore: Number(newQuestionScore) || 0,
      score: Number(newQuestionScore) || 0,
      comment: '',
      isActive: true,
    };

    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== newQuestionBlockId) return b;
        const newItems = [...b.items, newItem];
        const activeItems = newItems.filter((it) => it.isActive !== false);
        const blockMax = activeItems.reduce((s, it) => s + (Number(it.maxScore) || 0), 0);
        return { ...b, maxScore: blockMax, items: newItems };
      })
    );

    setNewQuestionText('');
    setNewQuestionNumber('');
    setIsAddingQuestion(false);
  };

  // Save the master checklist template
  const handleSaveChecklist = async () => {
    if (!isScoreValid) {
      alert(
        `Загальна сума балів активних питань повинна точно дорівнювати 100 балам! Поточна сума: ${totalScore} б. (різниця: ${
          scoreDifference > 0 ? `+${scoreDifference}` : scoreDifference
        } б.)`
      );
      return;
    }

    // Recalculate block maxScores based on active questions
    const sanitized = blocks.map((b) => {
      const activeItems = b.items.filter((it) => it.isActive !== false);
      const activeMax = activeItems.reduce((s, it) => s + (Number(it.maxScore) || 0), 0);
      return {
        ...b,
        maxScore: activeMax,
        items: b.items.map((it) => ({
          ...it,
          score: it.isActive === false ? 0 : Number(it.maxScore) || 0,
        })),
      };
    });

    await onSaveChecklistTemplate(sanitized);
    setSavedSuccessNotice(true);
    setTimeout(() => setSavedSuccessNotice(false), 3000);
  };

  // Reset to default 100-score template
  const handleResetChecklist = () => {
    onResetChecklistTemplate();
    setSavedSuccessNotice(true);
    setTimeout(() => setSavedSuccessNotice(false), 3000);
  };

  // Handle adding custom store
  const handleAddStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalFactory = storeFactory === 'Інший завод' ? customFactoryInput.trim() : storeFactory;
    if (!finalFactory) {
      alert('Будь ласка, оберіть або введіть назву заводу');
      return;
    }
    const cleanNumber = storeNumber.trim() === 'ТТ' || storeNumber.trim() === 'ТТ №' ? '' : storeNumber.trim();
    if (!cleanNumber && !storeAddress.trim() && !storeCity.trim()) {
      alert('Будь ласка, вкажіть номер, адресу або місто торгової точки');
      return;
    }

    const constructedName = `${cleanNumber ? cleanNumber : ''}${
      storeCity.trim() ? (cleanNumber ? ` м. ${storeCity.trim()}` : `м. ${storeCity.trim()}`) : ''
    }${storeAddress.trim() ? `, ${storeAddress.trim()}` : ''}`.trim() || 'Торгова точка';

    const newStore: StoreDirectoryItem = {
      id: `custom_${Date.now()}`,
      factory: finalFactory,
      storeName: constructedName,
      storeNumber: cleanNumber,
      city: storeCity.trim(),
      address: storeAddress.trim(),
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };

    await onAddCustomStore(newStore);
    setStoreNumber('');
    setStoreCity('');
    setStoreAddress('');
    setCustomFactoryInput('');
    setStoreSavedNotice(true);
    setTimeout(() => setStoreSavedNotice(false), 3000);
  };

  // Filtered custom stores list
  const filteredCustomStores = useMemo(() => {
    if (!storeSearch.trim()) return customStores;
    const q = storeSearch.toLowerCase();
    return customStores.filter(
      (s) =>
        s.storeName.toLowerCase().includes(q) ||
        s.factory.toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q)
    );
  }, [customStores, storeSearch]);

  return (
    <div className="space-y-6">
      {/* Header and Sub-tabs */}
      <div className="ios-glass-card p-5 sm:p-6 rounded-3xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/60">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <Settings className="w-5 h-5 text-blue-600" />
              <span>Меню налаштувань мережі та чек-листа</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Керування довідником торгових точок, формулюванням критеріїв оцінки та 100-бальною шкалою
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl ios-glass-dock self-start flex-wrap">
            <button
              type="button"
              onClick={() => setActiveSubTab('checklist')}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeSubTab === 'checklist'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <CheckSquare className="w-4 h-4 text-blue-600" />
              <span>Конструктор чек-листа (100 б.)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('stores')}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeSubTab === 'stores'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <Store className="w-4 h-4 text-amber-600" />
              <span>Довідник торгових точок</span>
              {customStores.length > 0 && (
                <span className="px-1.5 py-0.2 bg-blue-100 text-blue-800 rounded text-2xs font-mono font-bold">
                  +{customStores.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('auditors')}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeSubTab === 'auditors'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Довідник аудиторів</span>
              <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded text-3xs font-bold font-mono">
                {auditors.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('data')}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeSubTab === 'data'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <Database className="w-4 h-4 text-indigo-600" />
              <span>Період даних & Імпорт</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('security')}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeSubTab === 'security'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Безпека & GPS</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('about')}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeSubTab === 'about'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <Info className="w-4 h-4 text-sky-600" />
              <span>Про додаток & Автор</span>
            </button>
          </div>
        </div>

        {/* Global Notifications */}
        {savedSuccessNotice && (
          <div className="mt-4 p-3.5 bg-emerald-50/90 border border-emerald-300 text-emerald-900 rounded-2xl text-xs flex items-center gap-2 shadow-2xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Зміни чек-листа успішно збережено та синхронізовано з хмарою для всіх менеджерів!</span>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 1: CHECKLIST BUILDER & 100-SCORE CONTROLLER                       */}
      {/* ========================================================================= */}
      {activeSubTab === 'checklist' && (
        <div className="space-y-6">
          {/* Historical Integrity Policy Banner */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3 text-xs text-blue-900">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-blue-950">
                Захист історичних даних перевірок попередніх та майбутніх періодів
              </div>
              <p className="text-blue-800 leading-relaxed">
                Старі або змінені критерії <strong>не видаляються безповоротно</strong>, а{' '}
                <strong>переносяться в архів (деактивуються)</strong>. Завдяки цьому всі раніше зафіксовані аудити
                зберігають свої бали та відповіді незмінними. Нові аудити автоматично проводяться лише за активними
                питаннями, сума яких строго дорівнює 100 балам.
              </p>
            </div>
          </div>

          {/* Sticky Total Score Controller Bar */}
          <div
            className={`sticky top-16 z-20 p-4 rounded-xl border shadow-md backdrop-blur-md transition-all ${
              isScoreValid
                ? 'bg-emerald-50/95 border-emerald-300 text-emerald-900'
                : 'bg-rose-50/95 border-rose-300 text-rose-900'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shadow-xs ${
                    isScoreValid ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                >
                  {isScoreValid ? <Check className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                </div>

                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider">
                    Контроль суми активних питань чек-листа
                  </div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-black font-mono tabular-nums">{totalScore}</span>
                    <span className="text-sm font-semibold font-mono">/ 100 балів</span>
                    {isScoreValid ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                        <Check className="w-3.5 h-3.5" /> Баланс зійшовся (100%)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-100/90 px-2 py-0.5 rounded-md">
                        {scoreDifference > 0
                          ? `Перевищення на +${scoreDifference} б.`
                          : `Не вистачає ще ${Math.abs(scoreDifference)} б.`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsDownloadModalOpen(true)}
                  title="Завантажити чек-лист (питання та оцінки) в Excel або Word"
                  className="ios-glass-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:text-emerald-950 rounded-2xl cursor-pointer active:scale-95"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Завантажити чек-лист</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsAddingQuestion(true)}
                  className="ios-glass-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-blue-700 hover:text-blue-900 rounded-2xl cursor-pointer active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-600" />
                  <span>Додати питання</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetChecklist}
                  title="Відновити базові питання та бали"
                  className="ios-glass-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 rounded-2xl cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Скинути до 100 б.</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveChecklist}
                  disabled={!isScoreValid}
                  className={`flex items-center gap-1.5 px-4.5 py-2 text-xs font-bold rounded-2xl transition-all cursor-pointer active:scale-95 ${
                    isScoreValid
                      ? 'ios-glass-btn-primary shadow-[0_8px_24px_-4px_rgba(37,99,235,0.45)]'
                      : 'bg-slate-300 text-slate-500 cursor-not-allowed opacity-60'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Зберегти шаблон</span>
                </button>
              </div>
            </div>

            {/* Warning banner when score is not 100 */}
            {!isScoreValid && (
              <div className="mt-3 pt-3 border-t border-rose-200/80 text-xs text-rose-800 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>
                  <strong>Увага:</strong> Зберегти оновлений стандарт можна лише тоді, коли загальна сума балів{' '}
                  <strong>активних питань</strong> дорівнює точно 100. Скоригуйте оцінки будь-яких критеріїв або
                  деактивуйте зайві.
                </span>
              </div>
            )}
          </div>

          {/* Filter Bar: All, Active, Archived */}
          <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-1 text-xs">
              <span className="font-semibold text-slate-700 mr-2">Показувати питання:</span>
              <button
                type="button"
                onClick={() => setChecklistFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  checklistFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Усі ({totalActiveQuestions + totalArchivedQuestions})
              </button>
              <button
                type="button"
                onClick={() => setChecklistFilter('active')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  checklistFilter === 'active'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Тільки активні ({totalActiveQuestions})
              </button>
              <button
                type="button"
                onClick={() => setChecklistFilter('archived')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  checklistFilter === 'archived'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                В архіві ({totalArchivedQuestions})
              </button>
            </div>

            <div className="text-2xs text-slate-500 font-mono hidden sm:block">
              Активних критеріїв: {totalActiveQuestions} | В архіві: {totalArchivedQuestions}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* KIOSK RULES CONFIGURATION SECTION                                         */}
          {/* ========================================================================= */}
          <div className="bg-amber-50/80 border border-amber-300 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-amber-200">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🏪</span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Налаштування правил для об'єктів формату «Кіоск» (4 пункти відміни)
                  </h3>
                  <p className="text-2xs text-slate-600 mt-0.5 leading-relaxed">
                    У ТТ формату Кіоск недоцільно оцінювати 4 специфічні пункти. Аудитор під час заповнення чек-листа
                    може відмінити їх чек-боксами — при цьому максимальна кількість балів автоматично рахується без них.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {KIOSK_RULES.map((rule, idx) => {
                const allItems = blocks.flatMap((b) => b.items);
                const currentItem =
                  allItems.find((it) => it.kioskKey === rule.key) ||
                  allItems.find((it) => itemMatchesKioskKey(it, rule.key));

                return (
                  <div
                    key={rule.key}
                    className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center text-3xs font-black">
                          {idx + 1}
                        </span>
                        <span>{rule.title}</span>
                      </div>
                      {currentItem ? (
                        <span className="text-3xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          -{currentItem.maxScore} б. від максимуму
                        </span>
                      ) : (
                        <span className="text-3xs text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                          Не прив'язано
                        </span>
                      )}
                    </div>

                    <p className="text-3xs text-slate-500 leading-relaxed">
                      {rule.description}
                    </p>

                    <div>
                      <label className="block text-3xs font-semibold text-slate-600 mb-1">
                        Прив'язане питання з чек-листа:
                      </label>
                      <select
                        value={currentItem?.id || ''}
                        onChange={(e) => handleAssignKioskKey(rule.key, e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-1 focus:ring-amber-500 truncate cursor-pointer"
                      >
                        <option value="">-- Оберіть критерій зі списку --</option>
                        {blocks.map((b) => (
                          <optgroup key={b.id} label={`Блок ${b.number}. ${b.title}`}>
                            {b.items
                              .filter((it) => it.isActive !== false)
                              .map((it) => (
                                <option key={it.id} value={it.id}>
                                  П. {it.number} «{it.text.slice(0, 55)}...» ({it.maxScore} б.)
                                </option>
                              ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Add Question Modal / Form */}
          {isAddingQuestion && (
            <div className="bg-white p-5 rounded-xl border-2 border-blue-400 shadow-md space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-blue-600" />
                  <span>Додати нове питання до чек-листа</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddingQuestion(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                <div className="md:col-span-4">
                  <label className="block font-medium text-slate-700 mb-1">Блок контролю *</label>
                  <select
                    value={newQuestionBlockId}
                    onChange={(e) => setNewQuestionBlockId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  >
                    {blocks.map((b) => (
                      <option key={b.id} value={b.id}>
                        Блок {b.number}. {b.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">№ Пункту</label>
                  <input
                    type="text"
                    value={newQuestionNumber}
                    onChange={(e) => setNewQuestionNumber(e.target.value)}
                    placeholder="напр. 1.4"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block font-medium text-slate-700 mb-1">Формулювання питання / критерію *</label>
                  <input
                    type="text"
                    value={newQuestionText}
                    onChange={(e) => setNewQuestionText(e.target.value)}
                    placeholder="Введіть вимогу стандарту..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">Макс. бал *</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={newQuestionScore}
                    onChange={(e) => setNewQuestionScore(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-bold focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingQuestion(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Скасувати
                </button>
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs"
                >
                  Додати до списку
                </button>
              </div>
            </div>
          )}

          {/* Checklist Blocks & Items */}
          <div className="space-y-5">
            {blocks.map((block) => {
              const activeItemsInBlock = block.items.filter((it) => it.isActive !== false);
              const blockActiveSum = activeItemsInBlock.reduce(
                (s, it) => s + (Number(it.maxScore) || 0),
                0
              );

              // Filter items to display based on view mode
              const visibleItems = block.items.filter((it) => {
                if (checklistFilter === 'active') return it.isActive !== false;
                if (checklistFilter === 'archived') return it.isActive === false;
                return true;
              });

              if (visibleItems.length === 0 && checklistFilter !== 'all') {
                return null;
              }

              return (
                <div
                  key={block.id}
                  className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden"
                >
                  {/* Block Header */}
                  <div className="bg-slate-50/80 px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-blue-600 text-white font-bold text-xs flex items-center justify-center font-mono">
                        {block.number}
                      </span>
                      <h2 className="text-sm font-bold text-slate-900">{block.title}</h2>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">
                        Активних: <strong className="text-slate-800">{activeItemsInBlock.length}</strong>
                      </span>
                      <span className="px-2.5 py-1 text-xs font-mono font-bold rounded-lg bg-blue-50 text-blue-800 border border-blue-200">
                        Сума активних: {blockActiveSum} б.
                      </span>
                    </div>
                  </div>

                  {/* Items list */}
                  <div className="divide-y divide-slate-100">
                    {visibleItems.map((item) => {
                      const isEditing = editingItemId === item.id;
                      const isArchived = item.isActive === false;

                      return (
                        <div
                          key={item.id}
                          className={`p-4 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                            isArchived
                              ? 'bg-slate-50/70 border-l-4 border-l-amber-400 opacity-80'
                              : 'hover:bg-slate-50/60'
                          }`}
                        >
                          {/* Item number, badges & text */}
                          <div className="flex-1 flex items-start gap-3">
                            <span className="text-xs font-mono font-bold text-slate-500 shrink-0 w-8 pt-1">
                              {item.number}
                            </span>

                            {isEditing ? (
                              <div className="flex-1 space-y-2">
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    value={editingNumber}
                                    onChange={(e) => setEditingNumber(e.target.value)}
                                    placeholder="№"
                                    className="w-16 px-2 py-1 text-xs border border-blue-400 rounded-md bg-white font-mono"
                                  />
                                  <input
                                    type="text"
                                    value={editingText}
                                    onChange={(e) => setEditingText(e.target.value)}
                                    placeholder="Текст питання"
                                    className="flex-1 px-3 py-1 text-xs border border-blue-400 rounded-md bg-white text-slate-900 font-medium"
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveItemEdit(block.id, item.id)}
                                    className="px-2.5 py-1 text-2xs font-bold text-white bg-blue-600 rounded-md hover:bg-blue-700"
                                  >
                                    Зберегти
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemId(null)}
                                    className="px-2.5 py-1 text-2xs text-slate-600 hover:bg-slate-100 rounded-md"
                                  >
                                    Скасувати
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex-1 space-y-1">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`text-xs leading-relaxed font-medium ${
                                      isArchived ? 'text-slate-500 line-through' : 'text-slate-800'
                                    }`}
                                  >
                                    {item.text}
                                  </span>

                                  {isArchived && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-2xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
                                      <Archive className="w-3 h-3 text-amber-700" />
                                      Архівне (збережено для історії)
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Score control and Item Actions */}
                          <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                            {/* Score control for active items */}
                            {!isArchived ? (
                              <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-lg border border-slate-200">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleScoreChange(block.id, item.id, item.maxScore - 1)
                                  }
                                  className="w-6 h-6 rounded flex items-center justify-center font-bold text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
                                  title="Зменшити на 1 бал"
                                >
                                  -
                                </button>

                                <div className="flex items-center gap-1 px-1">
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    value={item.maxScore}
                                    onChange={(e) =>
                                      handleScoreChange(block.id, item.id, Number(e.target.value))
                                    }
                                    className="w-12 text-center text-xs font-mono font-bold bg-white border border-slate-200 rounded py-0.5 text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                                  />
                                  <span className="text-2xs font-mono text-slate-400">б.</span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleScoreChange(block.id, item.id, item.maxScore + 1)
                                  }
                                  className="w-6 h-6 rounded flex items-center justify-center font-bold text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
                                  title="Збільшити на 1 бал"
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <div className="px-2.5 py-1 text-2xs font-mono text-slate-400 bg-slate-100 rounded-md">
                                0 б. (архів)
                              </div>
                            )}

                            {/* Item Actions */}
                            <div className="flex items-center gap-1">
                              {!isEditing && (
                                <button
                                  type="button"
                                  onClick={() => handleStartEditItem(item)}
                                  className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                  title="Змінити формулювання питання"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {isArchived ? (
                                <button
                                  type="button"
                                  onClick={() => handleReactivateItem(block.id, item.id)}
                                  className="flex items-center gap-1 px-2.5 py-1 text-2xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors"
                                  title="Відновити питання з архіву для нових перевірок"
                                >
                                  <ArchiveRestore className="w-3.5 h-3.5" />
                                  <span>Відновити</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleDeactivateItem(block.id, item.id)}
                                  className="flex items-center gap-1 px-2.5 py-1 text-2xs font-medium text-slate-600 hover:text-amber-700 hover:bg-amber-50 rounded-md border border-slate-200 transition-colors"
                                  title="Перенести в архів (деактивувати для нових перевірок, зберігши в історії)"
                                >
                                  <Archive className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600" />
                                  <span>В архів</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: STORES DIRECTORY & ADD NEW STORE                               */}
      {/* ========================================================================= */}
      {activeSubTab === 'stores' && (
        <div className="space-y-6">
          {/* Add New Store Box */}
          {/* Global Stores Directory Card (Admin Editing) */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white p-5 rounded-2xl shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-blue-300">
                    <Store className="w-4 h-4 text-blue-300" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    Довідник Торгових Точок мережі ({ALL_DIRECTORY_STORES.length + customStores.length} ТТ)
                  </h3>
                </div>
                <p className="text-2xs text-blue-200">
                  Повний перелік точок усіх 4 заводів, швидкий фільтр ТТ без номерів та проставлення номерів під адміном для всіх аудиторів.
                </p>
              </div>

              {onOpenStoresDirectory && (
                <button
                  type="button"
                  onClick={onOpenStoresDirectory}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer flex items-center gap-2 shrink-0 active:scale-95"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>Відкрити довідник та проставити номери</span>
                </button>
              )}
            </div>
          </div>

          {/* Add Custom Store Form */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                <span>Добавити нову торгову точку на заводі</span>
              </h2>

              <span className="text-xs text-slate-500 font-mono">
                Всього в базі мережі: {ALL_DIRECTORY_STORES.length + customStores.length} ТТ
              </span>
            </div>

            {storeSavedNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Нову торгову точку успішно додано! Вона миттєво доступна для всіх міст та аудиторів.</span>
              </div>
            )}

            <form onSubmit={handleAddStore} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                {/* Factory choice */}
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Підприємство / Завод *</label>
                  <select
                    value={storeFactory}
                    onChange={(e) => setStoreFactory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  >
                    {FACTORIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                    <option value="Інший завод">+ Додати інше підприємство / завод</option>
                  </select>

                  {storeFactory === 'Інший завод' && (
                    <input
                      type="text"
                      value={customFactoryInput}
                      onChange={(e) => setCustomFactoryInput(e.target.value)}
                      placeholder="Введіть назву заводу..."
                      className="mt-2 w-full px-3 py-2 bg-white border border-blue-300 rounded-lg text-slate-800 focus:ring-2 focus:ring-blue-500"
                    />
                  )}
                </div>

                {/* Store number/type */}
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Номер або назва ТТ
                    <span className="text-3xs text-slate-400 font-normal ml-1">(необов'язково)</span>
                  </label>
                  <input
                    type="text"
                    value={storeNumber}
                    onChange={(e) => setStoreNumber(e.target.value)}
                    placeholder="наприклад, Кіоск №85 (необов'язково)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* City */}
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Місто / Населений пункт</label>
                  <input
                    type="text"
                    value={storeCity}
                    onChange={(e) => setStoreCity(e.target.value)}
                    placeholder="наприклад, Луцьк / Київ / Бердичів"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Address */}
                <div className="md:col-span-3">
                  <label className="block font-medium text-slate-700 mb-1">Повна адреса (вулиця, будинок)</label>
                  <input
                    type="text"
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                    placeholder="вул. Лесі Українки, 24 (біля зупинки)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Додати торгову точку в базу мережі</span>
                </button>
              </div>
            </form>
          </div>

          {/* List of Custom Added Stores */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Store className="w-4 h-4 text-emerald-600" />
                  <span>Додані користувацькі торгові точки</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Торгові точки, створені користувачами (синхронізовані через хмару)
                </p>
              </div>

              {/* Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  placeholder="Пошук ТТ..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {filteredCustomStores.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                {customStores.length === 0
                  ? 'Ще немає доданих користувацьких точок. Ви можете додати першу через форму вище.'
                  : 'За вашим пошуковим запитом точок не знайдено.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredCustomStores.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50/60 px-2 rounded-lg transition-colors"
                  >
                    <div>
                      <div className="font-bold text-slate-900 flex items-center gap-2">
                        <span>{item.storeName}</span>
                        <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-2xs">
                          Нова ТТ
                        </span>
                      </div>
                      <div className="text-2xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span className="text-blue-700 font-medium">{item.factory}</span>
                        {item.city && <span>• м. {item.city}</span>}
                        {item.address && <span>• {item.address}</span>}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => item.id && onDeleteCustomStore(item.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors self-end sm:self-center"
                      title="Видалити торгову точку"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB: DATA MANAGEMENT & PERIOD SELECTION (MOVED FROM MAIN SCREEN)      */}
      {/* ========================================================================= */}
      {activeSubTab === 'data' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Керування періодом вибірки та масивами даних
                </h2>
                <p className="text-xs text-slate-500">
                  Налаштування робочого періоду для таблиці перевірок, експорт звітів та імпорт зовнішніх файлів Excel/CSV
                </p>
              </div>
            </div>

            {/* Period Selection & Data Management Bar */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Left: Period tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mr-1">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <span>Період даних:</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setPeriodType && setPeriodType('current_month')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      periodType === 'current_month'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    📅 Поточний місяць
                  </button>

                  <button
                    type="button"
                    onClick={() => setPeriodType && setPeriodType('prev_month')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      periodType === 'prev_month'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    Минулий місяць
                  </button>

                  <button
                    type="button"
                    onClick={() => setPeriodType && setPeriodType('last_30_days')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      periodType === 'last_30_days'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    30 днів
                  </button>

                  <button
                    type="button"
                    onClick={() => setPeriodType && setPeriodType('all')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      periodType === 'all'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    Весь масив ({audits.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setPeriodType && setPeriodType('custom')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      periodType === 'custom'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    Власний період...
                  </button>
                </div>

                {/* Right: Data Actions (Import Data & Export CSV for Period) */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsImportModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
                    title="Імпортувати масив даних у таблицю за період з файлу CSV або Excel"
                  >
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    <span>Імпорт даних</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportAuditsToExcel(filteredAudits)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors cursor-pointer shadow-2xs"
                    title="Завантажити поточний масив даних таблиці в Microsoft Excel (.xlsx)"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Експорт в Excel (.xlsx) ({filteredAudits.length})</span>
                  </button>
                </div>
              </div>

              {/* If custom period selected, show date pickers */}
              {periodType === 'custom' && (
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <span className="text-2xs font-semibold uppercase text-slate-500">Дата з:</span>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate && setCustomStartDate(e.target.value)}
                      className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white focus:ring-1 focus:ring-blue-500 font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-2xs font-semibold uppercase text-slate-500">Дата по:</span>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate && setCustomEndDate(e.target.value)}
                      className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white focus:ring-1 focus:ring-blue-500 font-mono"
                    />
                  </div>
                  <span className="text-2xs text-slate-500 italic">
                    Вибірка: {activeDateRange.label}
                  </span>
                </div>
              )}

              {/* Period Summary Indicator */}
              <div className="flex items-center justify-between text-2xs text-slate-500 pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>
                    Поточна вибірка: <strong>{activeDateRange.label}</strong>
                  </span>
                  <span className="text-slate-400">|</span>
                  <span>
                    У вибірці: <strong className="text-slate-800 font-mono">{filteredAudits.length}</strong> ТТ (із {audits.length} у базі)
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions & Maintenance */}
            <div className="pt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-blue-600" />
                  <span>Імпорт даних з зовнішніх джерел</span>
                </div>
                <p className="text-2xs text-slate-500">
                  Завантажуйте готові звіти або перевірки з таблиць Excel/CSV. Система автоматично зіставить стовпчики та збереже їх у спільну хмару.
                </p>
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(true)}
                  className="mt-2 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Відкрити майстер імпорту</span>
                </button>
              </div>

              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-amber-600" />
                  <span>Очищення бази від тестових аудитів</span>
                </div>
                <p className="text-2xs text-slate-500">
                  Видалення демо-записів та початкових перевірок перед передачею системи в реальну експлуатацію.
                </p>
                {testAudits.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setIsClearTestModalOpen(true)}
                    className="mt-2 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-amber-600" />
                    <span>Очистити тестові ({testAudits.length})</span>
                  </button>
                ) : (
                  <div className="text-2xs text-emerald-600 font-medium flex items-center gap-1 mt-2">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Тестових записів не знайдено (база чиста)</span>
                  </div>
                )}
              </div>
            </div>

            {/* Full Application Backup & Restore (Back Copy to Hard Drive) */}
            <div className="p-5 bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-2xl shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
                    <HardDrive className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>Резервна копія додатку на жорсткому диску (Backup Copy)</span>
                      <span className="text-3xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-semibold">
                        Всі дані
                      </span>
                    </h3>
                    <p className="text-2xs text-blue-200/80">
                      Збереження всіх перевірок, чек-листа, магазинів та аудиторів в один файл на вашому комп'ютері
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {onOpenBackup && (
                    <button
                      type="button"
                      onClick={onOpenBackup}
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                      title="Відкрити налаштування автобекапу та журнал точок відкату"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>Центр Back Copy & Відкату</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      downloadFullAppBackup(audits, blocks, customStores, auditors);
                      setBackupNotice('Резервну копію успішно завантажено на ваш диск у файл .json');
                      setTimeout(() => setBackupNotice(null), 5000);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-blue-500 hover:bg-blue-400 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                    title="Завантажити всі дані додатку у форматі JSON"
                  >
                    <Download className="w-4 h-4" />
                    <span>💾 Завантажити бекап (.json)</span>
                  </button>

                  <label className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl transition-colors cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>📥 Відновити з бекапу</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={async (e) => {
                        setBackupError(null);
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const text = await file.text();
                          const parsed = JSON.parse(text);
                          if (!parsed || (!Array.isArray(parsed.audits) && !Array.isArray(parsed.checklistTemplate))) {
                            setBackupError('Недійсний формат файлу бекапу.');
                            return;
                          }
                          if (Array.isArray(parsed.audits) && onImportAudits) {
                            await onImportAudits(parsed.audits);
                          }
                          if (Array.isArray(parsed.checklistTemplate)) {
                            await onSaveChecklistTemplate(parsed.checklistTemplate);
                          }
                          if (Array.isArray(parsed.auditors) && onSaveAuditors) {
                            await onSaveAuditors(parsed.auditors);
                          }
                          setBackupNotice(`Дані успішно відновлено з файлу «${file.name}»!`);
                          setTimeout(() => setBackupNotice(null), 5000);
                        } catch (err) {
                          console.error(err);
                          setBackupError('Помилка при зчитуванні файлу бекапу.');
                        } finally {
                          e.target.value = '';
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {backupNotice && (
                <div className="p-3 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 rounded-xl text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>{backupNotice}</span>
                </div>
              )}

              {backupError && (
                <div className="p-3 bg-rose-500/20 border border-rose-400/40 text-rose-200 rounded-xl text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                  <span>{backupError}</span>
                </div>
              )}

              {/* Instructions on how to download full code */}
              <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 text-2xs space-y-1.5">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <FileCode className="w-3.5 h-3.5 text-blue-300" />
                  <span>Як завантажити повний вихідний код програми (ZIP-архів з кодом):</span>
                </div>
                <p className="text-blue-100/80 leading-relaxed">
                  1. У верхньому правому куті вікна Google AI Studio натисніть кнопку меню або <strong>«Export» / «Download code»</strong>.<br />
                  2. Оберіть <strong>«Download ZIP»</strong> або підключіть <strong>«GitHub»</strong> для створення репозиторію.<br />
                  3. Отриманий архів міститиме всі вихідні файли React, TypeScript, стилі Tailwind та конфігурацію для локального запуску командою <code className="bg-black/30 px-1 py-0.5 rounded text-white">npm install && npm run dev</code>.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB: AUDITORS DIRECTORY                                               */}
      {/* ========================================================================= */}
      {activeSubTab === 'auditors' && (
        <AuditorsDirectoryTab
          auditors={auditors}
          onSaveAuditors={onSaveAuditors || (() => {})}
          deviceAuditor={deviceAuditor}
          onSetDeviceAuditor={onSetDeviceAuditor || (() => {})}
          adminPin={adminPin}
          isAdmin={isAdmin}
          isOwnerAuthorized={isOwnerAuthorized}
          onRequestAdminPin={onRequestAdminPin}
        />
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB: SECURITY & ADMIN PIN SETTINGS                                     */}
      {/* ========================================================================= */}
      {activeSubTab === 'security' && (
        <div className="space-y-6">
          {/* Security Status Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-2xs">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">Режим адміністратора активовано</h2>
                    <span className="px-2 py-0.5 rounded-full text-2xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Повний доступ
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Усі критичні розділи (налаштування 100-бальної шкали, довідники та видалення даних) захищені PIN-кодом
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs">
                <KeyRound className="w-4 h-4 text-blue-600" />
                <span className="text-slate-600">Діючий PIN-код:</span>
                <strong className="font-mono text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {adminPin}
                </strong>
              </div>
            </div>

            {/* Matrix of access rights */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <div className="flex items-center gap-2 font-bold text-xs text-slate-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                  <span>Польовий аудитор (доступ за посиланням)</span>
                </div>
                <p className="text-2xs text-slate-500 leading-relaxed">
                  Працює зі смартфона чи комп'ютера без введення паролів.
                </p>
                <ul className="text-2xs text-slate-600 space-y-1 list-disc list-inside pt-1">
                  <li>Створення нових оцінок та заповнення чек-листа</li>
                  <li>Фотофіксація порушень з камери телефону</li>
                  <li>Перегляд загальної таблиці та аналітики мережі</li>
                  <li>Друк офіційного акта перевірки торгової точки</li>
                  <li>Експорт консолідованих даних у CSV / Excel</li>
                </ul>
              </div>

              <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-xs text-blue-900">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span>Адміністратор мережі (з PIN-кодом)</span>
                </div>
                <p className="text-2xs text-blue-700 leading-relaxed">
                  Повний контроль над структурою аудиту та базою даних.
                </p>
                <ul className="text-2xs text-slate-700 space-y-1 list-disc list-inside pt-1">
                  <li>Конструктор чек-листа (вагові коефіцієнти, шкала 100 балів)</li>
                  <li>Додавання нових торгових точок до загального довідника</li>
                  <li>Видалення записів перевірок та очищення тестових даних</li>
                  <li>Зміна системного PIN-коду адміністратора</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Change PIN Form */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600" />
              <span>Зміна PIN-коду адміністратора</span>
            </h3>
            <p className="text-xs text-slate-500">
              Встановіть новий секретний код (від 4 до 8 цифр). Після збереження він миттєво синхронізується через хмару для всіх пристроїв.
            </p>

            {pinChangeSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Новий PIN-код успішно збережено в хмарі та активовано!</span>
              </div>
            )}

            {pinChangeError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{pinChangeError}</span>
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPinChangeError('');
                setPinChangeSuccess(false);

                if (newPinInput.trim().length < 4) {
                  setPinChangeError('PIN-код повинен містити щонайменше 4 символи/цифри');
                  return;
                }
                if (newPinInput.trim() !== confirmPinInput.trim()) {
                  setPinChangeError('Введені нові PIN-коди не співпадають!');
                  return;
                }

                if (onChangeAdminPin) {
                  await onChangeAdminPin(newPinInput.trim());
                  setPinChangeSuccess(true);
                  setNewPinInput('');
                  setConfirmPinInput('');
                  setTimeout(() => setPinChangeSuccess(false), 4000);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg pt-1"
            >
              <div>
                <label className="block text-2xs font-semibold uppercase text-slate-500 mb-1">
                  Новий PIN-код
                </label>
                <div className="relative">
                  <input
                    type={showPinInput ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={8}
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value)}
                    placeholder="Напр. 8492"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPinInput(!showPinInput)}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600"
                  >
                    {showPinInput ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-2xs font-semibold uppercase text-slate-500 mb-1">
                  Підтвердження нового PIN-коду
                </label>
                <input
                  type={showPinInput ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={8}
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value)}
                  placeholder="Повторіть PIN..."
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="sm:col-span-2 pt-1 flex items-center gap-3">
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Зберегти новий PIN-код</span>
                </button>
              </div>
            </form>
          </div>

          {/* Protected Owner Accounts Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Захист персональних облікових записів («Мольченко Віктор» та «Тестовий»)
                </h3>
                <p className="text-2xs text-slate-500">
                  Авторизація пристрою для захисту від використання вашого імені сторонніми особами
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Облікові записи <strong>«Мольченко Віктор»</strong> та <strong>«Тестовий»</strong> закріплені виключно за автором системи. Будь-яка спроба обрати або ввести це ім'я на новому пристрої чи телефоні іншого аудитора негайно блокується та вимагає введення секретного PIN-коду.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-2.5">
                {isOwnerAuthorized ? (
                  <>
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-emerald-900">Цей пристрій авторизовано</span>
                      <p className="text-2xs text-slate-500">Ви можете безперешкодно працювати під своїм іменем на цьому браузері</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-500 ring-4 ring-amber-100 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-amber-900">Пристрій не авторизовано</span>
                      <p className="text-2xs text-slate-500">Для входу під іменем Мольченко Віктор потрібно ввести PIN-код</p>
                    </div>
                  </>
                )}
              </div>

              {isOwnerAuthorized && onDeauthorizeOwner && (
                <button
                  type="button"
                  onClick={onDeauthorizeOwner}
                  className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Скинути авторизацію на цьому пристрої для перевірки захисту"
                >
                  Заблокувати акаунт на цьому пристрої
                </button>
              )}
            </div>
          </div>

          {/* GPS Geolocation & Map Settings Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    Геолокація, GPS та інтерактивна карта візитів
                  </h3>
                  <p className="text-2xs text-slate-500">
                    Налаштування точності координат, геокодування та роботи аудитора в підвалах і ТЦ
                  </p>
                </div>
              </div>

              {gpsSettingsSuccess && (
                <span className="text-emerald-700 font-semibold text-2xs bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg flex items-center gap-1.5 animate-in fade-in">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{gpsSettingsSuccess}</span>
                </span>
              )}
            </div>

            <div className="space-y-4 pt-1">
              {/* Setting 1: Allow save without GPS */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Дозволити закривати чек-лист при відсутності сигналу GPS на локації
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                      Опціонально
                    </span>
                  </div>
                  <p className="text-2xs text-slate-600 leading-relaxed">
                    Дозволяє аудитору зберігати та завершувати акт перевірки навіть тоді, коли сигнал супутників GPS повністю відсутній (наприклад, у цокольних поверхах, укриттях, металевих павільйонах або підземних переходах). При вимкненій опції додаток блокуватиме закриття акта до отримання координат.
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0 self-start sm:self-center">
                  <input
                    type="checkbox"
                    checked={allowSaveWithoutGps}
                    onChange={(e) => handleToggleAllowSaveWithoutGps(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {/* Setting 2: Auto geocode by store address */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Автоматично ставити геомітку за адресою ТТ, якщо сигнал GPS відсутній
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-sky-100 text-sky-800 border border-sky-200">
                      Для карти візитів
                    </span>
                  </div>
                  <p className="text-2xs text-slate-600 leading-relaxed">
                    Якщо датчик GPS смартфона не може зловити супутники, додаток автоматично перетворює адресу або населений пункт торгової точки у географічні координати. Це гарантує, що торгова точка завжди з’явиться на інтерактивній карті візитів мережі. Працює як з онлайн картографічними сервісами, так і з автономною регіональною базою міст України.
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0 self-start sm:self-center">
                  <input
                    type="checkbox"
                    checked={autoGeocodeByAddress}
                    onChange={(e) => handleToggleAutoGeocode(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: ABOUT APPLICATION, AUTHOR & RELEASES                           */}
      {/* ========================================================================= */}
      {activeSubTab === 'about' && (
        <div className="space-y-6">
          {/* Author Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 flex items-center justify-center text-white text-xl font-bold shadow-md shadow-blue-500/20">
                  ВМ
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">Віктор Мольченко</h2>
                    <span className="px-2 py-0.5 rounded-full text-2xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                      Автор & Розробник
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Архітектор та провідний інженер системи аудиту торгової мережі
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href="mailto:molchenko.viktor@gmail.com"
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  <span>molchenko.viktor@gmail.com</span>
                </a>
              </div>
            </div>

            {/* Author details grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1">
                  <User className="w-3.5 h-3.5 text-blue-600" />
                  <span>Розробка та підтримка</span>
                </div>
                <div className="font-bold text-slate-900">Віктор Мольченко (Viktor Molchenko)</div>
                <div className="text-2xs text-slate-500 mt-0.5">molchenko.viktor@gmail.com</div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Дата останнього релізу</span>
                </div>
                <div className="font-bold text-slate-900">30 вересня 2026 р.</div>
                <div className="text-2xs text-emerald-700 font-semibold mt-0.5">Версія v2.4.0 (Production)</div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1">
                  <Clock className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Дата первинного запуску</span>
                </div>
                <div className="font-bold text-slate-900">15 вересня 2026 р.</div>
                <div className="text-2xs text-slate-500 mt-0.5">Хмарна консолідація мережі</div>
              </div>
            </div>
          </div>

          {/* Application Profile & Purpose */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Призначення та концепція платформи</span>
            </h3>

            <p className="text-xs text-slate-600 leading-relaxed">
              Платформа розроблена для комплексної автоматизації виїзного аудиту та стандартизації роботи
              фірмової торговельної мережі хлібозаводів (ТОВ «Перший столичний хлібозавод», ТОВ «Бердичівський хлібозавод»,
              ТДВ «Івано-Франківський хлібокомбінат», ПрАТ «Теремно Хліб» тощо). Система забезпечує єдиний цифровий контур перевірки: від фіксації
              оцінок аудитором на смартфоні або планшеті до миттєвої консолідації та наскрізної аналітики для керівництва.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <div className="font-bold text-slate-800">100-Бальна шкала</div>
                <div className="text-2xs text-slate-500 mt-1">
                  Баланс 5 блоків: екстер'єр, атмосфера, ХАССП, сервіс, каса.
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <div className="font-bold text-slate-800">Історична цілісність</div>
                <div className="text-2xs text-slate-500 mt-1">
                  Деактивація критеріїв без викривлення звітів минулих періодів.
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <div className="font-bold text-slate-800">Хмарна синхронізація</div>
                <div className="text-2xs text-slate-500 mt-1">
                  Firebase Cloud Firestore: миттєве оновлення між усіма містами.
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <div className="font-bold text-slate-800">Адаптивність & Друк</div>
                <div className="text-2xs text-slate-500 mt-1">
                  Гнучкий інтерфейс, генерація актів перевірки та експорт у CSV.
                </div>
              </div>
            </div>
          </div>

          {/* Documentation & User Manual Card */}
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-5 sm:p-6 rounded-2xl shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white shrink-0">
                  <BookOpen className="w-5 h-5 text-blue-300" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Офіційна інструкція користувача та адміністратора
                  </h3>
                  <p className="text-2xs text-blue-200 mt-0.5">
                    Повний структурований посібник у текстовому форматі .txt (звичайний текст без коду, офлайн-режим, правила Кіоску, бекапи)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsInstructionModalOpen(true)}
                  className="px-3.5 py-1.5 bg-white text-blue-900 hover:bg-blue-50 text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  Відкрити інструкцію
                </button>
                <button
                  type="button"
                  onClick={handleDownloadInstructionTxt}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                  title="Завантажити повну інструкцію у текстовому форматі .txt"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Завантажити текст (.txt)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Release History / Changelog */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Code2 className="w-4 h-4 text-blue-600" />
              <span>Хронологія релізів та журнал змін (Release Log)</span>
            </h3>

            <div className="space-y-4 pt-1">
              {/* Release v2.4.0 */}
              <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-xl space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-blue-900 font-mono">v2.4.0</span>
                    <span className="px-2 py-0.5 rounded text-2xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Поточний стабільний реліз
                    </span>
                  </div>
                  <span className="text-2xs text-slate-500 font-mono">30 вересня 2026 р.</span>
                </div>
                <ul className="text-xs text-slate-700 space-y-1 list-disc list-inside">
                  <li>
                    <strong>Збереження історичної цілісності</strong>: впроваджено архівування/деактивацію критеріїв
                    замість фізичного видалення, що гарантує 100% збереження оцінок попередніх аудитів.
                  </li>
                  <li>
                    <strong>Керування тестовими перевірками</strong>: додано безпечне очищення демо-записів та виправлено
                    перезаписування даних при першому старті.
                  </li>
                  <li>
                    <strong>Адаптивне масштабування</strong>: оптимізовано шрифти, шапку сайту та зведені картки при
                    звуженні екрана чи роботі на мобільних пристроях.
                  </li>
                  <li>
                    <strong>Розділ автора та релізів</strong>: додано інформацію про розробника (Віктор Мольченко) та історію версій.
                  </li>
                </ul>
              </div>

              {/* Release v2.1.0 */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800 font-mono">v2.1.0</span>
                    <span className="px-2 py-0.5 rounded text-2xs font-medium bg-slate-200 text-slate-700">
                      Хмарна консолідація
                    </span>
                  </div>
                  <span className="text-2xs text-slate-500 font-mono">28 вересня 2026 р.</span>
                </div>
                <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                  <li>Підключено реальну базу даних Firebase Cloud Firestore для синхронізації між усіма містами.</li>
                  <li>Додано інтерактивний довідник підприємств та торгових точок мережі.</li>
                  <li>Конструктор чек-листа з балансуванням до 100 балів.</li>
                  <li>Експорт консолідованих даних у формат CSV / Excel та генерація актів перевірки для друку.</li>
                </ul>
              </div>

              {/* Release v1.0.0 */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800 font-mono">v1.0.0</span>
                    <span className="px-2 py-0.5 rounded text-2xs font-medium bg-slate-200 text-slate-700">
                      Базовий прототип
                    </span>
                  </div>
                  <span className="text-2xs text-slate-500 font-mono">15 вересня 2026 р.</span>
                </div>
                <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                  <li>Розроблено базову анкету оцінки торгової точки за 5 ключовими блоками.</li>
                  <li>Локальне збереження перевірок та підрахунок середнього бала.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Download Checklist Modal (Admin only) */}
      <DownloadChecklistModal
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        blocks={blocks}
      />

      {/* Data Import Modal */}
      <DataImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={async (importedRecords) => {
          if (onImportAudits) {
            await onImportAudits(importedRecords);
          }
        }}
        checklistTemplate={checklistTemplate}
      />

      {/* Clear Test Audits Modal */}
      <ClearTestAuditsModal
        isOpen={isClearTestModalOpen}
        onClose={() => setIsClearTestModalOpen(false)}
        testAudits={testAudits}
        onConfirmDelete={async () => {
          if (onDeleteTestAudits) {
            await onDeleteTestAudits();
          }
        }}
      />

      {/* Interactive Instructions Modal */}
      <InstructionModal
        isOpen={isInstructionModalOpen}
        onClose={() => setIsInstructionModalOpen(false)}
      />
    </div>
  );
};
