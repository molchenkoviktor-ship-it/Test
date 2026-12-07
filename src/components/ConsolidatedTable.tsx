import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  ArrowUpDown,
  FileSpreadsheet,
  Eye,
  Edit2,
  Trash2,
  Printer,
  Plus,
  Building2,
  Calendar,
  User,
  AlertTriangle,
  CheckCircle2,
  SlidersHorizontal,
  Upload,
  Download,
  Table,
  Clock,
  FileEdit,
  X,
  HardDrive,
  CloudOff,
  CloudUpload,
  RefreshCw,
  TrendingDown,
  MapPin,
  Smartphone,
} from 'lucide-react';
import { AuditRecord, AuditBlock } from '../types/audit';
import { INITIAL_CHECKLIST_TEMPLATE, getGradeTier } from '../data/defaultChecklist';
import { exportAuditsAsCSV, exportAuditsToExcel, loadAuditDraft, clearAuditDraft, AuditDraftData, isTestAudit } from '../utils/storage';
import { syncPendingAuditsNow } from '../utils/offlineSyncManager';
import { FACTORIES } from '../data/storesDirectory';
import { getGoogleMapsUrl } from '../utils/geolocation';
import {
  PeriodType,
  getDateRangeForPeriod,
  isDateInRange,
  formatDateToISO,
} from '../utils/datePeriodUtils';
import { DataImportModal } from './DataImportModal';
import { DownloadChecklistModal } from './DownloadChecklistModal';

interface ConsolidatedTableProps {
  audits: AuditRecord[];
  checklistTemplate?: AuditBlock[];
  periodType?: PeriodType;
  customStartDate?: string;
  customEndDate?: string;
  onSelectAudit: (audit: AuditRecord) => void;
  onEditAudit: (audit: AuditRecord) => void;
  onDeleteAudit: (auditId: string) => void;
  onDeleteMultipleAudits?: (auditIds: string[]) => void;
  onDeleteTestAudits?: () => void;
  onNewAudit: () => void;
  onPrintAudit: (audit: AuditRecord) => void;
  onImportAudits?: (audits: AuditRecord[]) => Promise<void> | void;
  isAdmin?: boolean;
  onRequestAdminPin?: (onSuccess: () => void, description?: string) => void;
  onOpenDynamicsReport?: () => void;
  onOpenStoresMap?: () => void;
  onResetDemo?: () => void;
  onOpenBackup?: () => void;
}

export const ConsolidatedTable: React.FC<ConsolidatedTableProps> = ({
  audits,
  checklistTemplate,
  periodType = 'all',
  customStartDate = '',
  customEndDate = '',
  onSelectAudit,
  onEditAudit,
  onDeleteAudit,
  onDeleteMultipleAudits,
  onDeleteTestAudits,
  onNewAudit,
  onPrintAudit,
  isAdmin = false,
  onRequestAdminPin,
  onImportAudits,
  onOpenDynamicsReport,
  onOpenStoresMap,
  onResetDemo,
  onOpenBackup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFactory, setSelectedFactory] = useState('all');
  const [selectedCity, setSelectedCity] = useState('all');
  const [selectedTier, setSelectedTier] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'completed' | 'draft'>('all');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'score-desc' | 'score-asc' | 'store-asc'>('date-desc');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() => typeof window !== 'undefined' && window.innerWidth < 768 ? 'cards' : 'table');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inProgressDraft, setInProgressDraft] = useState<AuditDraftData | null>(() => loadAuditDraft());
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isDownloadChecklistModalOpen, setIsDownloadChecklistModalOpen] = useState(false);
  const [showKpiCards, setShowKpiCards] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  // In-app deletion confirmation dialog states (replaces blocked window.confirm)
  const [isDeleteDraftModalOpen, setIsDeleteDraftModalOpen] = useState(false);
  const [auditToDelete, setAuditToDelete] = useState<AuditRecord | null>(null);
  const [isDeleteMultipleModalOpen, setIsDeleteMultipleModalOpen] = useState(false);

  // Offline pending audits state & sync handler
  const [isOfflineSyncing, setIsOfflineSyncing] = useState(false);
  const pendingOfflineAuditsCount = useMemo(() => {
    return audits.filter((a) => a.syncStatus === 'pending').length;
  }, [audits]);

  const handleSyncOffline = async () => {
    setIsOfflineSyncing(true);
    try {
      await syncPendingAuditsNow();
    } finally {
      setIsOfflineSyncing(false);
    }
  };

  // Check for in-progress draft on mount or window focus
  useEffect(() => {
    const checkDraft = () => {
      setInProgressDraft(loadAuditDraft());
    };
    checkDraft();
    window.addEventListener('focus', checkDraft);
    document.addEventListener('visibilitychange', checkDraft);
    return () => {
      window.removeEventListener('focus', checkDraft);
      document.removeEventListener('visibilitychange', checkDraft);
    };
  }, []);

  // Date Filtering State
  const [dateFilterMode, setDateFilterMode] = useState<string>('all');
  const [exactDateFilter, setExactDateFilter] = useState<string>('');
  const [rangeStartDate, setRangeStartDate] = useState<string>('');
  const [rangeEndDate, setRangeEndDate] = useState<string>('');

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
  }, []);
  const last7DaysStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  }, []);

  // Distinct dates present in audits with counts
  const availableDates = useMemo(() => {
    const datesMap = new Map<string, number>();
    audits.forEach((a) => {
      if (a.date) {
        datesMap.set(a.date, (datesMap.get(a.date) || 0) + 1);
      }
    });
    return Array.from(datesMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [audits]);

  // Compute active date boundaries
  const activeDateRange = useMemo(() => {
    return getDateRangeForPeriod(periodType, customStartDate, customEndDate);
  }, [periodType, customStartDate, customEndDate]);

  // Helper to test if an audit date matches the active date filter
  const matchesDateFilter = useMemo(() => {
    return (auditDate: string) => {
      if (dateFilterMode !== 'all') {
        if (dateFilterMode === 'today') {
          return auditDate === todayStr;
        }
        if (dateFilterMode === 'yesterday') {
          return auditDate === yesterdayStr;
        }
        if (dateFilterMode === 'last7') {
          return auditDate >= last7DaysStr && auditDate <= todayStr;
        }
        if (dateFilterMode === 'this_month') {
          return auditDate.startsWith(todayStr.slice(0, 7));
        }
        if (dateFilterMode === 'exact') {
          return !exactDateFilter || auditDate === exactDateFilter;
        }
        if (dateFilterMode === 'range') {
          if (rangeStartDate && auditDate < rangeStartDate) return false;
          if (rangeEndDate && auditDate > rangeEndDate) return false;
          return true;
        }
        // Specific date selected directly from dropdown
        return auditDate === dateFilterMode;
      }
      return isDateInRange(auditDate, activeDateRange.startDate, activeDateRange.endDate);
    };
  }, [dateFilterMode, exactDateFilter, rangeStartDate, rangeEndDate, todayStr, yesterdayStr, last7DaysStr, activeDateRange]);

  // Dynamically calculate actual max scores for all blocks from template
  const blockMaxScores = useMemo(() => {
    const map: Record<number, number> = { 1: 15, 2: 15, 3: 30, 4: 25, 5: 15 };
    if (checklistTemplate && checklistTemplate.length > 0) {
      checklistTemplate.forEach((b) => {
        const activeItems = b.items.filter((it) => it.isActive !== false);
        const sum = activeItems.reduce((s, it) => s + (Number(it.maxScore) || 0), 0);
        map[b.id] = sum;
      });
    }
    return map;
  }, [checklistTemplate]);

  // List of mock/test audits
  const testAudits = useMemo(() => {
    return audits.filter(isTestAudit);
  }, [audits]);

  const testAuditsCount = testAudits.length;

  // Unique cities for filter
  const cities = useMemo(() => {
    const list = Array.from(new Set(audits.map((a) => a.city).filter(Boolean)));
    return list.sort();
  }, [audits]);

  // Draft and completed counts in active period and active date filter
  const draftCount = useMemo(() => {
    return audits.filter(
      (a) => matchesDateFilter(a.date) && a.status === 'draft'
    ).length;
  }, [audits, matchesDateFilter]);

  const completedCount = useMemo(() => {
    return audits.filter(
      (a) => matchesDateFilter(a.date) && a.status !== 'draft'
    ).length;
  }, [audits, matchesDateFilter]);

  const hasActiveFilters = useMemo(() => {
    return (
      searchQuery.trim() !== '' ||
      selectedFactory !== 'all' ||
      selectedCity !== 'all' ||
      selectedTier !== 'all' ||
      selectedStatus !== 'all' ||
      dateFilterMode !== 'all' ||
      exactDateFilter !== '' ||
      rangeStartDate !== '' ||
      rangeEndDate !== ''
    );
  }, [
    searchQuery,
    selectedFactory,
    selectedCity,
    selectedTier,
    selectedStatus,
    dateFilterMode,
    exactDateFilter,
    rangeStartDate,
    rangeEndDate,
  ]);

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedFactory('all');
    setSelectedCity('all');
    setSelectedTier('all');
    setSelectedStatus('all');
    setDateFilterMode('all');
    setExactDateFilter('');
    setRangeStartDate('');
    setRangeEndDate('');
  };

  // Filtering & Sorting
  const filteredAudits = useMemo(() => {
    return audits
      .filter((audit) => {
        // Search
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchStore = audit.storeNumber.toLowerCase().includes(q) || audit.storeName.toLowerCase().includes(q);
          const matchAddress = audit.address.toLowerCase().includes(q) || (audit.city || '').toLowerCase().includes(q);
          const matchAuditor = audit.auditorName.toLowerCase().includes(q) || audit.managerName.toLowerCase().includes(q);
          const matchComments = (audit.generalComment || '').toLowerCase().includes(q);
          const matchFactory = (audit.factory || '').toLowerCase().includes(q);
          const normalizedDateDots = (audit.date || '').split('-').reverse().join('.');
          const matchDate = (audit.date || '').includes(q) || normalizedDateDots.includes(q);
          if (!matchStore && !matchAddress && !matchAuditor && !matchComments && !matchFactory && !matchDate) {
            return false;
          }
        }

        // Date filter
        if (!matchesDateFilter(audit.date)) {
          return false;
        }

        // Factory filter
        if (selectedFactory !== 'all' && audit.factory !== selectedFactory) {
          return false;
        }

        // City
        if (selectedCity !== 'all' && audit.city !== selectedCity) {
          return false;
        }

        // Tier
        if (selectedTier !== 'all') {
          const tier = getGradeTier(audit.percentage);
          if (tier.key !== selectedTier) {
            return false;
          }
        }

        // Status filter (completed vs draft)
        if (selectedStatus !== 'all') {
          if (audit.status !== selectedStatus) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') return (b.date + (b.time || '')).localeCompare(a.date + (a.time || ''));
        if (sortBy === 'date-asc') return (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''));
        if (sortBy === 'score-desc') return b.totalScore - a.totalScore;
        if (sortBy === 'score-asc') return a.totalScore - b.totalScore;
        if (sortBy === 'store-asc') return a.storeNumber.localeCompare(b.storeNumber, undefined, { numeric: true });
        return 0;
      });
  }, [audits, searchQuery, matchesDateFilter, selectedFactory, selectedCity, selectedTier, selectedStatus, sortBy]);

  // Precompute row-level metrics once per filtered list instead of inside every row render
  const preparedAudits = useMemo(() => {
    return filteredAudits.map((audit) => {
      let b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
      let b1Max = blockMaxScores[1] || 15;
      let b2Max = blockMaxScores[2] || 15;
      let b3Max = blockMaxScores[3] || 30;
      let b4Max = blockMaxScores[4] || 25;
      let b5Max = blockMaxScores[5] || 15;

      for (const b of audit.blocks) {
        let bScore = 0;
        let bMaxCalc = 0;
        for (const it of b.items) {
          if (it.isActive !== false && !it.isExcluded) {
            bScore += Number(it.score) || 0;
            bMaxCalc += Number(it.maxScore) || 0;
          }
        }
        if (b.id === 1) { b1 = bScore; if (bMaxCalc > 0) b1Max = bMaxCalc; }
        else if (b.id === 2) { b2 = bScore; if (bMaxCalc > 0) b2Max = bMaxCalc; }
        else if (b.id === 3) { b3 = bScore; if (bMaxCalc > 0) b3Max = bMaxCalc; }
        else if (b.id === 4) { b4 = bScore; if (bMaxCalc > 0) b4Max = bMaxCalc; }
        else if (b.id === 5) { b5 = bScore; if (bMaxCalc > 0) b5Max = bMaxCalc; }
      }

      return {
        audit,
        b1,
        b2,
        b3,
        b4,
        b5,
        b1Max,
        b2Max,
        b3Max,
        b4Max,
        b5Max,
        tier: getGradeTier(audit.percentage),
        isDraft: audit.status === 'draft',
      };
    });
  }, [filteredAudits, blockMaxScores]);

  // Consolidated averages across filtered set (using precomputed metrics)
  const consolidatedStats = useMemo(() => {
    if (preparedAudits.length === 0) {
      return {
        count: 0,
        avgScore: 0,
        avgPercentage: 0,
        avgBlock1: 0,
        avgBlock2: 0,
        avgBlock3: 0,
        avgBlock4: 0,
        avgBlock5: 0,
        excellentCount: 0,
        criticalCount: 0,
      };
    }

    let sumTotal = 0;
    let sumPercentage = 0;
    let sumBlock1 = 0;
    let sumBlock2 = 0;
    let sumBlock3 = 0;
    let sumBlock4 = 0;
    let sumBlock5 = 0;
    let excellentCount = 0;
    let criticalCount = 0;

    for (const row of preparedAudits) {
      sumTotal += row.audit.totalScore;
      sumPercentage += row.audit.percentage || 0;
      sumBlock1 += row.b1;
      sumBlock2 += row.b2;
      sumBlock3 += row.b3;
      sumBlock4 += row.b4;
      sumBlock5 += row.b5;

      if (row.audit.percentage >= 90) excellentCount++;
      if (row.audit.percentage < 60) criticalCount++;
    }

    const count = preparedAudits.length;
    return {
      count,
      avgScore: Number((sumTotal / count).toFixed(1)),
      avgPercentage: Math.round(sumPercentage / count),
      avgBlock1: Number((sumBlock1 / count).toFixed(1)),
      avgBlock2: Number((sumBlock2 / count).toFixed(1)),
      avgBlock3: Number((sumBlock3 / count).toFixed(1)),
      avgBlock4: Number((sumBlock4 / count).toFixed(1)),
      avgBlock5: Number((sumBlock5 / count).toFixed(1)),
      excellentCount,
      criticalCount,
    };
  }, [preparedAudits]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredAudits.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAudits.map((a) => a.id));
    }
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const handleExportSelected = () => {
    const listToExport = selectedIds.length > 0 ? audits.filter((a) => selectedIds.includes(a.id)) : filteredAudits;
    exportAuditsToExcel(listToExport);
  };

  const executeWithAdminCheck = (action: () => void, description: string) => {
    if (isAdmin) {
      action();
    } else if (onRequestAdminPin) {
      onRequestAdminPin(action, description);
    } else {
      alert('Ця дія вимагає прав адміністратора мережі!');
    }
  };

  const handleSingleDelete = (audit: AuditRecord) => {
    setAuditToDelete(audit);
  };

  const confirmSingleDelete = () => {
    if (!auditToDelete) return;
    onDeleteAudit(auditToDelete.id);
    setAuditToDelete(null);
  };

  const handleDeleteSelected = () => {
    if (!onDeleteMultipleAudits || selectedIds.length === 0) return;
    setIsDeleteMultipleModalOpen(true);
  };

  const confirmMultipleDelete = () => {
    if (!onDeleteMultipleAudits || selectedIds.length === 0) return;
    onDeleteMultipleAudits(selectedIds);
    setSelectedIds([]);
    setIsDeleteMultipleModalOpen(false);
  };


  return (
    <div className="space-y-3.5">
      {/* Compact Top Consolidated Summary Bar */}
      <div className="ios-glass-card px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-bold text-slate-900 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.6)]"></span>
            <span>Консолідовано:</span>
            <strong className="text-blue-700 font-mono tabular-nums">{consolidatedStats.count} ТТ</strong>
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-600">
            Сер. бал: <strong className="text-blue-600 font-mono font-bold">{consolidatedStats.avgScore}</strong>/100 ({consolidatedStats.avgPercentage}%)
          </span>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <span className="text-emerald-700 font-medium hidden sm:inline">
            Зразкових (≥90%): <strong className="font-bold">{consolidatedStats.excellentCount}</strong>
          </span>
          <span className="text-slate-300 hidden md:inline">|</span>
          <span className="text-rose-700 font-medium hidden md:inline">
            Критичних (&lt;60%): <strong className="font-bold">{consolidatedStats.criticalCount}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowKpiCards((p) => !p)}
          className="text-2xs font-bold text-slate-500 hover:text-blue-600 transition-colors cursor-pointer shrink-0 ml-auto"
        >
          {showKpiCards ? 'Згорнути блоки ▲' : 'Детальні картки KPI ▼'}
        </button>
      </div>

      {/* Optional Expanded KPI Cards */}
      {showKpiCards && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-in fade-in duration-150">
          <div className="ios-glass-card p-4 rounded-2xl min-w-0 transition-all hover:scale-[1.01]">
            <div className="text-xs text-slate-500 font-medium truncate">Консолідовано оцінок</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                {consolidatedStats.count}
              </span>
              <span className="text-2xs text-slate-500">торгових точок</span>
            </div>
            <div className="mt-1.5 text-2xs text-slate-500 flex items-center gap-1">
              <span>Зразкових (≥90%):</span>
              <strong className="text-emerald-600 font-semibold">{consolidatedStats.excellentCount}</strong>
            </div>
          </div>

          <div className="ios-glass-card p-4 rounded-2xl min-w-0 transition-all hover:scale-[1.01]">
            <div className="text-xs text-slate-500 font-medium truncate">Середній бал мережі</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-blue-600 font-mono tabular-nums">
                {consolidatedStats.avgScore}
              </span>
              <span className="text-2xs text-slate-500 font-mono">/ 100 б. ({consolidatedStats.avgPercentage}%)</span>
            </div>
            <div className="mt-1.5 text-2xs text-slate-500 flex items-center gap-1">
              <span>Критичних (&lt;60%):</span>
              <strong className="text-rose-600 font-semibold">{consolidatedStats.criticalCount}</strong>
            </div>
          </div>

          <div className="ios-glass-card p-4 rounded-2xl min-w-0 transition-all hover:scale-[1.01]">
            <div className="text-xs text-slate-500 font-medium truncate">Товар та безпека (ХАССП)</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                {consolidatedStats.avgBlock3}
              </span>
              <span className="text-2xs text-slate-500 font-mono">/ {blockMaxScores[3]} max</span>
            </div>
            <div className="mt-1.5 text-2xs text-slate-500 truncate">
              {consolidatedStats.avgBlock3 >= Math.round(blockMaxScores[3] * 0.8) ? (
                <span className="text-emerald-600 flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="w-3 h-3 shrink-0" /> Висока відповідність
                </span>
              ) : (
                <span className="text-amber-600 flex items-center gap-1 font-semibold">
                  <AlertTriangle className="w-3 h-3 shrink-0" /> Зона уваги
                </span>
              )}
            </div>
          </div>

          <div className="ios-glass-card p-4 rounded-2xl min-w-0 transition-all hover:scale-[1.01]">
            <div className="text-xs text-slate-500 font-medium truncate">Персонал та активні продажі</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                {consolidatedStats.avgBlock4}
              </span>
              <span className="text-2xs text-slate-500 font-mono">/ {blockMaxScores[4]} max</span>
            </div>
            <div className="mt-1.5 text-2xs text-slate-500 truncate">
              {consolidatedStats.avgBlock4 >= Math.round(blockMaxScores[4] * 0.8) ? (
                <span className="text-emerald-600 font-semibold">Стандарт виконується</span>
              ) : (
                <span className="text-amber-600 font-semibold">Потрібні тренінги</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Active In-Progress Draft Banner (survives phone calls and accidental navigation) */}
      {inProgressDraft && (
        <div className="ios-glass-card bg-amber-500/10 border-amber-300/60 text-amber-950 p-4 rounded-2xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_4px_20px_rgba(245,158,11,0.1)] animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-700 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-amber-950 truncate">
                Знайдено незавершену чернетку оцінки: {inProgressDraft.storeName || inProgressDraft.storeNumber || 'Торгова точка'}
              </div>
              <div className="text-2xs text-amber-800">
                Заповнено оцінок: {inProgressDraft.blocks.reduce((acc, b) => acc + b.items.filter((it) => it.score > 0).length, 0)} критеріїв. Всі бали збережено в пам'яті телефону.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={onNewAudit}
              className="px-4 py-2 bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer active:scale-95 border border-white/25"
            >
              Продовжити заповнення
            </button>
            <button
              type="button"
              onClick={() => setIsDeleteDraftModalOpen(true)}
              className="px-3 py-2 text-slate-500 hover:text-rose-700 text-2xs cursor-pointer font-medium"
            >
              Видалити
            </button>
          </div>
        </div>
      )}

      {/* Empty Database Recovery Banner (when audits count is 0) */}
      {audits.length === 0 && (
        <div className="ios-glass-card bg-gradient-to-r from-blue-500/12 via-indigo-500/10 to-amber-500/12 border border-blue-300/80 p-5 sm:p-6 rounded-3xl text-xs space-y-3.5 shadow-md animate-in fade-in duration-200">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  У базі наразі 0 заповнених чек-листів
                </h3>
                <span className="px-2 py-0.5 rounded-full text-3xs font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                  Порожня база
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                Дані могли бути видалені через функцію «Очистити тестові» або це перший запуск додатку на цьому пристрої. Ви можете відновити початкові демонстраційні дані для випробування звітів або створити нову перевірку.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap pt-1 pl-0 sm:pl-14.5">
            {onResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold rounded-xl text-xs shadow-sm transition-all cursor-pointer flex items-center gap-2 active:scale-95"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Відновити демонстраційні дані (62 перевірки)</span>
              </button>
            )}

            <button
              type="button"
              onClick={onNewAudit}
              className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 font-bold border border-slate-300 rounded-xl text-xs transition-all cursor-pointer flex items-center gap-2 shadow-2xs active:scale-95"
            >
              <Plus className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
              <span>+ Створити нову перевірку</span>
            </button>

            {onOpenBackup && (
              <button
                type="button"
                onClick={onOpenBackup}
                className="px-3.5 py-2.5 text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 font-semibold rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <HardDrive className="w-4 h-4 text-slate-500" />
                <span>Центр бекапів (відкат)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active filters hidden all results banner */}
      {audits.length > 0 && filteredAudits.length === 0 && (
        <div className="ios-glass-card bg-amber-50/90 border border-amber-300 text-amber-950 p-4 rounded-2xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="min-w-0">
              <div className="font-bold text-slate-900">
                За активними фільтрами не знайдено чек-листів
              </div>
              <div className="text-2xs text-slate-600">
                У базі є <strong>{audits.length}</strong> перевірок, але вони сховані через активний фільтр дат, заводу або пошуковий запит.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={resetAllFilters}
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-xs self-start sm:self-auto shrink-0 active:scale-95 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Скинути всі фільтри ({audits.length})</span>
          </button>
        </div>
      )}

      {/* Filter and Action Bar (Ultra-Compact with Collapsible Filters) */}
      {(() => {
        const activeFiltersCount =
          (selectedFactory !== 'all' ? 1 : 0) +
          (selectedCity !== 'all' ? 1 : 0) +
          (selectedTier !== 'all' ? 1 : 0) +
          (selectedStatus !== 'all' ? 1 : 0) +
          (dateFilterMode !== 'all' ? 1 : 0) +
          (sortBy !== 'date-desc' ? 1 : 0);

        const hasAnyFilter = Boolean(searchQuery) || activeFiltersCount > 0;

        const resetAllFilters = () => {
          setSearchQuery('');
          setSelectedFactory('all');
          setSelectedCity('all');
          setSelectedTier('all');
          setSelectedStatus('all');
          setDateFilterMode('all');
          setExactDateFilter('');
          setRangeStartDate('');
          setRangeEndDate('');
          setSortBy('date-desc');
        };

        return (
          <div className="ios-glass-card compact-checklist-bar px-3 py-2 sm:px-3.5 sm:py-2 rounded-2xl space-y-2">
            {/* Single-Line Compact Bar: Title + Search + Filters Toggle + View Mode + New CTA */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Left: Title & Count */}
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-blue-500/10 border border-blue-400/20 flex items-center justify-center text-blue-600 shrink-0">
                  <Table className="w-3.5 h-3.5" />
                </div>
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight truncate">
                  Заповнені чек-листи
                </h2>
                <span className="text-3xs font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/70 font-mono tabular-nums shrink-0">
                  {filteredAudits.length}
                </span>
              </div>

              {/* Right: Quick Search + Filters Button + View Mode + New CTA */}
              <div className="flex flex-wrap items-center gap-1.5 flex-1 sm:flex-initial justify-end">
                {/* Compact Search */}
                <div className="relative flex-1 min-w-[130px] sm:flex-initial sm:w-44 md:w-52">
                  <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Пошук ТТ..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-7 pr-6 py-1 text-xs bg-slate-50/90 border border-slate-200/80 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500/25 focus:bg-white text-slate-900 placeholder:text-slate-400 transition-all"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      title="Очистити пошук"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Collapsible Filters Toggle Button */}
                <button
                  type="button"
                  onClick={() => setIsFiltersOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-2xs font-semibold border transition-all cursor-pointer shrink-0 active:scale-95 ${
                    isFiltersOpen || activeFiltersCount > 0
                      ? 'bg-blue-50 border-blue-300 text-blue-800 shadow-2xs'
                      : 'bg-slate-50/90 hover:bg-white border-slate-200/80 text-slate-700'
                  }`}
                  title={isFiltersOpen ? 'Сховати панель фільтрів' : 'Показати фільтри (завод, місто, дата, бал, статус)'}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Фільтри</span>
                  {activeFiltersCount > 0 && (
                    <span className="px-1 py-0.2 rounded-full bg-blue-600 text-white font-mono text-3xs font-bold leading-none">
                      {activeFiltersCount}
                    </span>
                  )}
                </button>

                {/* Compact View Mode Switcher: Cards vs Table */}
                <div className="inline-flex items-center p-0.5 bg-slate-100/90 rounded-xl border border-slate-200/90 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    className={`px-2 py-1 rounded-lg text-3xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                      viewMode === 'cards'
                        ? 'bg-white text-blue-900 shadow-2xs font-bold border border-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Режим карток"
                  >
                    <Smartphone className="w-3 h-3 text-blue-600" />
                    <span className="hidden xs:inline sm:inline">Картки</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`px-2 py-1 rounded-lg text-3xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                      viewMode === 'table'
                        ? 'bg-white text-blue-900 shadow-2xs font-bold border border-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Повна таблиця"
                  >
                    <Table className="w-3 h-3 text-slate-700" />
                    <span className="hidden xs:inline sm:inline">Таблиця</span>
                  </button>
                </div>

                {/* Compact Primary CTA */}
                <button
                  type="button"
                  onClick={onNewAudit}
                  title="Заповнити новий чек-лист (провести оцінку торгової точки)"
                  className="ios-glass-btn-primary compact-cta-btn flex items-center justify-center gap-1 px-2.5 py-1 rounded-xl shadow-[0_3px_10px_rgba(37,99,235,0.25)] cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span className="hidden sm:inline">Новий чек-лист</span>
                  <span className="sm:hidden">Новий</span>
                </button>
              </div>
            </div>

            {/* Collapsible Filters Drawer */}
            {isFiltersOpen && (
              <div className="pt-2 border-t border-slate-100 space-y-2 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Factory filter dropdown */}
                  <select
                    value={selectedFactory}
                    onChange={(e) => setSelectedFactory(e.target.value)}
                    className="px-2 py-1 text-xs font-medium bg-slate-50/80 hover:bg-white border border-slate-200/80 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500/25 focus:bg-white max-w-[155px] truncate cursor-pointer transition-colors"
                  >
                    <option value="all">Усі заводи (4)</option>
                    {FACTORIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>

                  {/* City dropdown */}
                  {cities.length > 0 && (
                    <select
                      value={selectedCity}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      className="px-2 py-1 text-xs font-medium bg-slate-50/80 hover:bg-white border border-slate-200/80 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500/25 focus:bg-white max-w-[140px] truncate cursor-pointer transition-colors"
                    >
                      <option value="all">Усі міста ({cities.length})</option>
                      {cities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  )}

                  {/* Tier filter */}
                  <select
                    value={selectedTier}
                    onChange={(e) => setSelectedTier(e.target.value)}
                    className="px-2 py-1 text-xs font-medium bg-slate-50/80 hover:bg-white border border-slate-200/80 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500/25 focus:bg-white cursor-pointer transition-colors"
                  >
                    <option value="all">Усі рівні оцінки</option>
                    <option value="excellent">Відмінно (≥90%)</option>
                    <option value="good">Добре (75-89%)</option>
                    <option value="satisfactory">Задовільно (60-74%)</option>
                    <option value="critical">Критично (&lt;60%)</option>
                  </select>

                  {/* Status filter: All / Completed / Drafts */}
                  <select
                    value={selectedStatus}
                    onChange={(e: any) => setSelectedStatus(e.target.value)}
                    className="px-2 py-1 text-xs font-medium bg-slate-50/80 hover:bg-white border border-slate-200/80 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500/25 focus:bg-white cursor-pointer transition-colors"
                  >
                    <option value="all">Усі статуси</option>
                    <option value="completed">✓ Завершені ({completedCount})</option>
                    <option value="draft">📝 Чернетки ({draftCount})</option>
                  </select>

                  {/* Date filter dropdown with Calendar picker */}
                  <div className="flex items-center gap-1 flex-wrap">
                    <div className="relative inline-flex items-center">
                      <Calendar className="w-3 h-3 absolute left-2 text-slate-400 pointer-events-none" />
                      <select
                        value={dateFilterMode}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDateFilterMode(val);
                          if (val !== 'exact' && val !== 'range') {
                            setExactDateFilter('');
                            setRangeStartDate('');
                            setRangeEndDate('');
                          }
                        }}
                        className={`pl-6.5 pr-2 py-1 text-xs font-medium rounded-lg border transition-all cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-blue-500/25 ${
                          dateFilterMode !== 'all'
                            ? 'bg-blue-600/10 border-blue-400/50 text-blue-950 font-semibold'
                            : 'bg-slate-50/80 hover:bg-white border-slate-200/80 text-slate-800'
                        }`}
                        title="Фільтрувати перевірки за датою"
                      >
                        <option value="all">Усі дати</option>
                        <option value="today">Сьогодні ({todayStr})</option>
                        <option value="yesterday">Вчора ({yesterdayStr})</option>
                        <option value="last7">Останні 7 днів</option>
                        <option value="this_month">Поточний місяць</option>
                        <option value="exact">📅 Конкретна дата...</option>
                        <option value="range">📆 Діапазон дат...</option>
                        {availableDates.length > 0 && (
                          <optgroup label="Дати перевірок з бази:">
                            {availableDates.map(({ date, count }) => (
                              <option key={date} value={date}>
                                {date} ({count} ТТ)
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>

                    {/* Exact date picker input if user chose 'exact' */}
                    {dateFilterMode === 'exact' && (
                      <div className="flex items-center gap-1 bg-blue-50/90 px-1.5 py-0.5 rounded-lg border border-blue-300">
                        <input
                          type="date"
                          value={exactDateFilter}
                          onChange={(e) => setExactDateFilter(e.target.value)}
                          className="text-xs bg-white border border-slate-300 rounded px-1.5 py-0.5 text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-mono"
                        />
                        {exactDateFilter && (
                          <button
                            type="button"
                            onClick={() => setExactDateFilter('')}
                            className="p-0.5 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                            title="Очистити дату"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Date range inputs if user chose 'range' */}
                    {dateFilterMode === 'range' && (
                      <div className="flex items-center gap-1 bg-blue-50/90 px-1.5 py-0.5 rounded-lg border border-blue-300 text-2xs">
                        <span className="text-3xs text-slate-500 font-medium">з:</span>
                        <input
                          type="date"
                          value={rangeStartDate}
                          onChange={(e) => setRangeStartDate(e.target.value)}
                          className="text-xs bg-white border border-slate-300 rounded px-1.5 py-0.5 text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-mono"
                        />
                        <span className="text-3xs text-slate-500 font-medium">по:</span>
                        <input
                          type="date"
                          value={rangeEndDate}
                          onChange={(e) => setRangeEndDate(e.target.value)}
                          className="text-xs bg-white border border-slate-300 rounded px-1.5 py-0.5 text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-mono"
                        />
                        {(rangeStartDate || rangeEndDate) && (
                          <button
                            type="button"
                            onClick={() => {
                              setRangeStartDate('');
                              setRangeEndDate('');
                            }}
                            className="p-0.5 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                            title="Очистити діапазон"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Sort order */}
                  <select
                    value={sortBy}
                    onChange={(e: any) => setSortBy(e.target.value)}
                    className="px-2 py-1 text-xs font-medium bg-slate-50/80 hover:bg-white border border-slate-200/80 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500/25 focus:bg-white cursor-pointer transition-colors"
                  >
                    <option value="date-desc">Найновіші дати</option>
                    <option value="date-asc">Найстаріші дати</option>
                    <option value="score-desc">Найвищий бал</option>
                    <option value="score-asc">Найнижчий бал</option>
                    <option value="store-asc">За номером ТТ</option>
                  </select>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setIsDownloadChecklistModalOpen(true)}
                      title="Завантажити поточний чек-лист мережі (питання та оцінки) в Excel / Word"
                      className="ios-glass-btn px-2 py-1 text-2xs font-semibold text-blue-800 bg-blue-500/10 hover:bg-blue-500/20 border-blue-300/40 rounded-lg flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                    >
                      <FileSpreadsheet className="w-3 h-3 text-blue-600" />
                      <span>Чек-лист</span>
                      <span className="text-3xs bg-blue-200/90 text-blue-900 px-1 rounded-sm font-bold">Admin</span>
                    </button>
                  )}

                  {hasAnyFilter && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="inline-flex items-center gap-0.5 px-2 py-1 text-3xs font-semibold text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 transition-colors cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                      <span>Скинути</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Slim Contextual Strip: Shown ONLY when rows are selected or filters are active while collapsed */}
            {(selectedIds.length > 0 || (!isFiltersOpen && activeFiltersCount > 0)) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-3xs text-slate-500">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>
                    Знайдено: <strong className="text-slate-800 font-mono tabular-nums">{filteredAudits.length}</strong>
                  </span>
                  {selectedIds.length > 0 && (
                    <span className="text-blue-700 font-semibold">
                      • Обрано: {selectedIds.length}
                    </span>
                  )}
                  {!isFiltersOpen && dateFilterMode !== 'all' && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-500/10 text-blue-900 font-semibold border border-blue-300/40">
                      <Calendar className="w-2.5 h-2.5 text-blue-700" />
                      <span>
                        {dateFilterMode === 'today' ? `Сьогодні (${todayStr})` :
                        dateFilterMode === 'yesterday' ? `Вчора (${yesterdayStr})` :
                        dateFilterMode === 'last7' ? '7 днів' :
                        dateFilterMode === 'this_month' ? 'Цей місяць' :
                        dateFilterMode === 'exact' ? (exactDateFilter || 'дата') :
                        dateFilterMode === 'range' ? `${rangeStartDate || '...'}—${rangeEndDate || '...'}` :
                        dateFilterMode}
                      </span>
                    </span>
                  )}
                  {!isFiltersOpen && activeFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="text-rose-600 hover:text-rose-800 font-semibold cursor-pointer px-1"
                    >
                      Скинути фільтри
                    </button>
                  )}
                </div>

                {selectedIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      className="px-2 py-0.5 text-3xs font-semibold text-rose-700 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-300/40 rounded-lg flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                      title="Видалити обрані перевірки з бази"
                    >
                      <Trash2 className="w-3 h-3 text-rose-600" />
                      <span>Видалити ({selectedIds.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportSelected}
                      className="ios-glass-btn text-3xs font-bold text-emerald-800 hover:text-emerald-950 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-300/40 rounded-lg flex items-center gap-1 px-2 py-0.5 transition-all cursor-pointer active:scale-95"
                      title="Завантажити перевірки у форматі Microsoft Excel (.xlsx)"
                    >
                      <FileSpreadsheet className="w-3 h-3 text-emerald-600" />
                      <span>Excel ({selectedIds.length})</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Pending Offline Audits Banner */}
      {pendingOfflineAuditsCount > 0 && (
        <div className="ios-glass-card bg-amber-500/10 border-amber-300/60 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0 border border-amber-300/60 shadow-2xs">
              <CloudOff className="w-4 h-4 text-amber-700" />
            </div>
            <div>
              <span className="font-bold text-amber-950 block">
                {pendingOfflineAuditsCount} чек-лист(ів) проведено в офлайн-режимі
              </span>
              <span className="text-amber-800 text-2xs">
                Дані надійно збережено на цьому пристрої. Вони автоматично надішлються при стабільному зв'язку, або ви можете відправити їх зараз:
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSyncOffline}
            disabled={isOfflineSyncing}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white font-bold rounded-2xl shadow-xs text-xs cursor-pointer transition-all active:scale-95 disabled:opacity-50 border border-white/25"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isOfflineSyncing ? 'animate-spin' : ''}`} />
            <span>{isOfflineSyncing ? 'Синхронізація...' : 'Синхронізувати з базою'}</span>
          </button>
        </div>
      )}

      {/* Mobile Cards View (Mobile-First) */}
      {viewMode === 'cards' && (
        <div className="space-y-3">
          {filteredAudits.length === 0 ? (
            <div className="ios-glass-card rounded-3xl p-8 text-center text-slate-500 border border-white/80 space-y-3">
              <Building2 className="w-9 h-9 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-800 text-sm">
                {audits.length === 0 ? 'База перевірок порожня' : 'Перевірок не знайдено за фільтрами'}
              </p>
              <p className="text-xs max-w-sm mx-auto text-slate-600">
                {audits.length === 0
                  ? 'Тестові перевірки було видалено або ще не додано нових даних.'
                  : `Всього в базі доступно ${audits.length} чек-листів, але вони приховані фільтром.`}
              </p>
              <div className="flex items-center justify-center gap-2 flex-wrap pt-2">
                {audits.length === 0 && onResetDemo && (
                  <button
                    type="button"
                    onClick={onResetDemo}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-xs active:scale-95 flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Відновити демонстраційні дані (62)</span>
                  </button>
                )}
                {audits.length > 0 && hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-xl text-xs transition-all cursor-pointer"
                  >
                    Скинути фільтри ({audits.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={onNewAudit}
                  className="px-4 py-2.5 ios-glass-btn-primary text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-xs active:scale-95 flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Нова оцінка</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredAudits.map((audit) => {
                const isSelected = selectedIds.includes(audit.id);
                const tier = getGradeTier(audit.percentage);
                const hasGps = typeof audit.latitude === 'number' && typeof audit.longitude === 'number';

                return (
                  <div
                    key={audit.id}
                    className={`ios-glass-card rounded-2xl p-4 border transition-all space-y-3.5 ${
                      isSelected
                        ? 'border-blue-400 bg-blue-50/20 ring-1 ring-blue-300'
                        : 'border-white/85 shadow-2xs hover:shadow-sm'
                    }`}
                  >
                    {/* Card Top: Checkbox, Store Title & Score Badge */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectId(audit.id)}
                          className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0 w-4 h-4"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {audit.storeNumber && (
                              <span className="text-xs font-bold font-mono px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 shrink-0">
                                {audit.storeNumber}
                              </span>
                            )}
                            <h3
                              onClick={() => onSelectAudit(audit)}
                              className="text-base font-bold text-slate-900 leading-snug cursor-pointer hover:text-blue-600 transition-colors"
                            >
                              {audit.storeName}
                            </h3>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {audit.factory} {audit.city ? `• м. ${audit.city}` : ''}
                          </p>
                        </div>
                      </div>

                      {/* Percentage & Tier Badge */}
                      <div className="shrink-0 text-right">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border shadow-2xs font-mono tabular-nums ${tier.badgeBg} ${tier.badgeText} ${tier.borderColor}`}
                        >
                          <span>{audit.percentage}%</span>
                          <span className="font-sans font-semibold text-3xs">({audit.totalScore}б)</span>
                        </span>
                      </div>
                    </div>

                    {/* Metadata strip: Auditor, Date, GPS */}
                    <div className="flex items-center gap-2 text-xs text-slate-600 flex-wrap pt-1 border-t border-slate-100">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-medium text-slate-800 truncate max-w-[130px]">{audit.auditorName}</span>
                      </span>

                      <span className="text-slate-300">•</span>

                      <span className="inline-flex items-center gap-1 text-slate-500 font-mono">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{audit.date}</span>
                      </span>

                      {hasGps && (
                        <>
                          <span className="text-slate-300">•</span>
                          <a
                            href={getGoogleMapsUrl(audit.latitude!, audit.longitude!)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-2xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-md cursor-pointer"
                            title="Переглянути на карті Google"
                          >
                            <MapPin className="w-3 h-3 text-blue-600" />
                            <span>GPS</span>
                          </a>
                        </>
                      )}

                      {audit.syncStatus === 'pending' && (
                        <span className="inline-flex items-center gap-1 text-3xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full">
                          <CloudOff className="w-3 h-3 text-amber-600" />
                          <span>Офлайн</span>
                        </span>
                      )}
                    </div>

                    {/* Block breakdown mini-chips */}
                    <div className="grid grid-cols-5 gap-1 pt-1 text-center font-mono text-2xs">
                      {[1, 2, 3, 4, 5].map((blockId) => {
                        const max = blockMaxScores[blockId] || 0;
                        const block = audit.blocks?.find((b) => b.id === blockId);
                        const score = block
                          ? block.items.reduce((acc, it) => acc + (it.isExcluded ? 0 : it.score), 0)
                          : 0;
                        const pct = max > 0 ? (score / max) * 100 : 0;

                        return (
                          <div
                            key={blockId}
                            className={`p-1 rounded-lg border text-center ${
                              pct >= 85
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : pct >= 65
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                            }`}
                            title={`Блок ${blockId}: ${score} / ${max}`}
                          >
                            <div className="text-3xs text-slate-500 font-sans">Бл.{blockId}</div>
                            <div className="font-bold tabular-nums">{score}</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Action Buttons: Thumb-friendly (min 44px touch targets) */}
                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onSelectAudit(audit)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 min-h-[44px] cursor-pointer active:scale-95 transition-all select-none"
                      >
                        <Eye className="w-4 h-4 text-blue-600" />
                        <span>Звіт</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditAudit(audit)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 min-h-[44px] cursor-pointer active:scale-95 transition-all select-none"
                      >
                        <Edit2 className="w-4 h-4 text-blue-600" />
                        <span>Редагувати</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onPrintAudit(audit)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer active:scale-95 transition-all select-none"
                        title="Друкувати акт"
                      >
                        <Printer className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSingleDelete(audit)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer active:scale-95 transition-all select-none"
                        title="Видалити"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* The Master Consolidated Table (Desktop / Table Mode) */}
      {viewMode === 'table' && (
      
      <div className="ios-glass-card rounded-3xl overflow-hidden border border-white/80 shadow-[0_12px_40px_rgba(15,23,42,0.06),inset_0_1px_1px_#fff]">
        <div className="overflow-x-auto scroll-smooth">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 text-white text-3xs font-semibold uppercase tracking-wider">
                <th className="py-2 px-2 w-9 min-w-[36px] text-center sticky left-0 z-20 bg-slate-900">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filteredAudits.length && filteredAudits.length > 0}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-400 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </th>
                <th className="py-2 px-2.5 sticky left-9 z-20 bg-slate-900 border-r border-slate-700/80 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.4)] whitespace-nowrap min-w-[180px]">
                  Торгова точка / Завод / Адреса
                </th>
                <th className="py-2 px-2 whitespace-nowrap">Дата / Час</th>
                <th className="py-2 px-2 whitespace-nowrap">Аудитор</th>
                <th className="py-2 px-1 text-right whitespace-nowrap" title={`1. Екстер'єр та вхідна група (max ${blockMaxScores[1]})`}>
                  Бл. 1 ({blockMaxScores[1]})
                </th>
                <th className="py-2 px-1 text-right whitespace-nowrap" title={`2. Торговий зал, обладнання та атмосфера (max ${blockMaxScores[2]})`}>
                  Бл. 2 ({blockMaxScores[2]})
                </th>
                <th className="py-2 px-1 text-right whitespace-nowrap" title={`3. Товар, викладка та безпека ХАССП (max ${blockMaxScores[3]})`}>
                  Бл. 3 ({blockMaxScores[3]})
                </th>
                <th className="py-2 px-1 text-right whitespace-nowrap" title={`4. Персонал, сервіс та активні продажі (max ${blockMaxScores[4]})`}>
                  Бл. 4 ({blockMaxScores[4]})
                </th>
                <th className="py-2 px-1 text-right whitespace-nowrap" title={`5. Касова дисципліна (max ${blockMaxScores[5]})`}>
                  Бл. 5 ({blockMaxScores[5]})
                </th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Разом (100)</th>
                <th className="py-2 px-2 whitespace-nowrap">Рівень</th>
                <th className="py-2 px-2 text-center whitespace-nowrap">Дії</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAudits.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400">
                    <Building2 className="w-9 h-9 mx-auto mb-2 text-slate-300" />
                    <p className="text-sm font-bold text-slate-800">
                      {audits.length === 0 ? 'База перевірок наразі порожня' : 'За обраними фільтрами перевірок не знайдено'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      {audits.length === 0
                        ? 'У системі немає збережених чек-листів (виконано очищення або ще не внесено дані). Ви можете відновити демонстраційний набір даних або почати нову перевірку.'
                        : `У системі є ${audits.length} чек-листів, але жоден не відповідає активним параметрам фільтрації. Спробуйте скинути фільтри.`}
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
                      {audits.length === 0 && onResetDemo && (
                        <button
                          type="button"
                          onClick={onResetDemo}
                          className="px-4 py-2.5 text-xs font-bold rounded-2xl bg-blue-600 hover:bg-blue-500 text-white inline-flex items-center gap-2 transition-all cursor-pointer shadow-md active:scale-95"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Відновити демонстраційні дані (62 перевірки)</span>
                        </button>
                      )}
                      {audits.length > 0 && hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 transition-all cursor-pointer"
                        >
                          Скинути фільтри ({audits.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onNewAudit}
                        className="px-4 py-2 text-xs font-bold rounded-2xl ios-glass-btn-primary inline-flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>+ Нова оцінка</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                preparedAudits.map(({ audit, b1, b2, b3, b4, b5, b1Max, b2Max, b3Max, b4Max, b5Max, tier, isDraft }) => {
                  const isSelected = selectedIds.includes(audit.id);

                  return (
                    <tr
                      key={audit.id}
                      className={`transition-colors border-b border-slate-100 ${
                        isDraft
                          ? 'bg-amber-50/50 hover:bg-amber-50/80 text-amber-950 font-medium'
                          : isSelected
                          ? 'bg-blue-50/60 hover:bg-blue-50/80'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className={`py-1 px-2 w-9 min-w-[36px] text-center sticky left-0 z-10 ${
                        isDraft
                          ? 'bg-amber-50'
                          : isSelected
                          ? 'bg-blue-50'
                          : 'bg-white'
                      }`}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectId(audit.id)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>

                      {/* Store info & Factory: Compact Horizontal Layout (Sticky Column on Mobile) */}
                      <td className={`py-1 px-2.5 sticky left-9 z-10 border-r border-slate-200/90 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] min-w-[180px] ${
                        isDraft
                          ? 'bg-amber-50'
                          : isSelected
                          ? 'bg-blue-50'
                          : 'bg-white'
                      }`}>
                        <div className="flex items-center gap-1.5 flex-nowrap min-w-0">
                          {audit.storeNumber ? (
                            <>
                              <span className="font-bold text-xs text-slate-900 shrink-0">
                                {audit.storeNumber}
                              </span>
                              <span className="text-slate-300 font-normal">·</span>
                            </>
                          ) : null}
                          <span className="font-semibold text-xs text-slate-800 truncate max-w-[200px]" title={audit.storeName}>
                            {audit.storeName}
                          </span>
                          {audit.factory && (
                            <span
                              className="text-3xs px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-100 font-medium shrink-0 max-w-[130px] truncate whitespace-nowrap"
                              title={audit.factory}
                            >
                              {audit.factory.replace(/^(ТОВ|ПрАТ|ТДВ)\s*["«]|["»]$/g, '')}
                            </span>
                          )}
                          {isDraft && (
                            <span
                              title="Чек-лист збережено як чернетку"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.2 text-3xs font-bold rounded bg-amber-100 text-amber-900 border border-amber-300 shrink-0 whitespace-nowrap shadow-2xs"
                            >
                              <FileEdit className="w-2.5 h-2.5 text-amber-700 shrink-0" />
                              <span>Чернетка</span>
                            </span>
                          )}
                          {audit.isKioskFormat && (
                            <span
                              title={`Формат ТТ: Кіоск (макс. бал: ${audit.totalMax} б.)`}
                              className="inline-flex items-center px-1.5 py-0.2 text-3xs font-bold rounded bg-amber-100 text-amber-900 border border-amber-300 shrink-0 whitespace-nowrap shadow-2xs"
                            >
                              🏪 Кіоск
                            </span>
                          )}
                          {audit.syncStatus === 'pending' && (
                            <span
                              title="Аудит проведено офлайн. Збережено локально на цьому пристрої (очікує відправки у хмару)."
                              className="inline-flex items-center gap-1 px-1.5 py-0.2 text-3xs font-bold rounded bg-amber-100 text-amber-900 border border-amber-300 shrink-0 whitespace-nowrap shadow-2xs"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                              <span>⏳ Офлайн (Очікує відправки)</span>
                            </span>
                          )}
                          {typeof audit.latitude === 'number' && typeof audit.longitude === 'number' && (
                            <a
                              href={getGoogleMapsUrl(audit.latitude, audit.longitude)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title={`GPS-координати ТТ: ${audit.latitude.toFixed(6)}, ${audit.longitude.toFixed(6)}${
                                audit.gpsAccuracy ? ` (точність ±${audit.gpsAccuracy} м)` : ''
                              }. Натисніть для перегляду на Google Maps.`}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.2 text-3xs font-bold rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 shrink-0 whitespace-nowrap shadow-2xs transition-colors cursor-pointer"
                            >
                              <MapPin className="w-2.5 h-2.5 text-emerald-700 shrink-0" />
                              <span>GPS</span>
                            </a>
                          )}
                          <span
                            className="text-3xs text-slate-400 truncate max-w-[200px] hidden xl:inline"
                            title={`${audit.city ? audit.city + ', ' : ''}${audit.address}`}
                          >
                            ({audit.city ? `${audit.city}, ` : ''}{audit.address})
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSingleDelete(audit);
                            }}
                            title="Видалити перевірку"
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0 ml-auto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* Date & Time */}
                      <td className="py-1 px-2 text-2xs text-slate-600 whitespace-nowrap font-mono tabular-nums">
                        <span className="font-medium text-slate-800">{audit.date}</span>
                        <span className="text-slate-400 text-3xs ml-1">{audit.time}</span>
                      </td>

                      {/* Auditor */}
                      <td className="py-1 px-2 text-2xs text-slate-700 whitespace-nowrap">
                        <span className="font-medium text-slate-900">{audit.auditorName}</span>
                        {audit.managerName && (
                          <span className="text-slate-400 text-3xs ml-1" title={`Керуючий: ${audit.managerName}`}>
                            ({audit.managerName})
                          </span>
                        )}
                      </td>

                      {/* Block 1 */}
                      <td className="py-1 px-1 text-right font-mono tabular-nums text-xs">
                        <span className={b1 < Math.round(b1Max * 0.8) ? 'text-amber-600 font-bold' : 'text-slate-700'}>
                          {b1}
                        </span>
                        <span className="text-slate-400 text-3xs">/{b1Max}</span>
                      </td>

                      {/* Block 2 */}
                      <td className="py-1 px-1 text-right font-mono tabular-nums text-xs">
                        <span className={b2 < Math.round(b2Max * 0.8) ? 'text-amber-600 font-bold' : 'text-slate-700'}>
                          {b2}
                        </span>
                        <span className="text-slate-400 text-3xs">/{b2Max}</span>
                      </td>

                      {/* Block 3: HACCP */}
                      <td className="py-1 px-1 text-right font-mono tabular-nums text-xs">
                        <span className={b3 < Math.round(b3Max * 0.8) ? 'text-rose-600 font-bold' : 'text-slate-700'}>
                          {b3}
                        </span>
                        <span className="text-slate-400 text-3xs">/{b3Max}</span>
                      </td>

                      {/* Block 4: Personnel */}
                      <td className="py-1 px-1 text-right font-mono tabular-nums text-xs">
                        <span className={b4 < Math.round(b4Max * 0.8) ? 'text-amber-600 font-bold' : 'text-slate-700'}>
                          {b4}
                        </span>
                        <span className="text-slate-400 text-3xs">/{b4Max}</span>
                      </td>

                      {/* Block 5: Cash */}
                      <td className="py-1 px-1 text-right font-mono tabular-nums text-xs">
                        <span className={b5 < Math.round(b5Max * 0.8) ? 'text-rose-600 font-bold' : 'text-slate-700'}>
                          {b5}
                        </span>
                        <span className="text-slate-400 text-3xs">/{b5Max}</span>
                      </td>

                      {/* Total Score */}
                      <td className="py-1 px-2 text-right whitespace-nowrap font-mono tabular-nums">
                        <span className="font-bold text-slate-900 text-xs">
                          {audit.totalScore}
                        </span>
                        <span className="text-3xs text-slate-400 font-normal">/{audit.totalMax || 100}</span>
                      </td>

                      {/* Tier Label */}
                      <td className="py-1 px-2 whitespace-nowrap">
                        <span className={`inline-block px-1.5 py-0.2 text-3xs font-bold rounded ${tier.badgeBg} ${tier.badgeText} border ${tier.borderColor}`}>
                          {tier.label.split(' ')[0]} {audit.percentage}%
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-1 px-1.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectAudit(audit)}
                            title="Переглянути деталі чек-листа"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-white/80 rounded-xl transition-all cursor-pointer shadow-2xs border border-transparent hover:border-white/80"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isDraft ? (
                            <button
                              type="button"
                              onClick={() => onEditAudit(audit)}
                              title="Продовжити заповнення чернетки"
                              className="inline-flex items-center gap-1 px-2 py-1 text-3xs font-bold text-amber-900 bg-amber-100/90 hover:bg-amber-200 border border-amber-300/60 rounded-xl shadow-2xs transition-all cursor-pointer active:scale-95"
                            >
                              <Edit2 className="w-2.5 h-2.5 text-amber-700" />
                              <span>Чернетка</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onEditAudit(audit)}
                              title="Редагувати аудит"
                              className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-white/80 rounded-xl transition-all cursor-pointer shadow-2xs border border-transparent hover:border-white/80"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onPrintAudit(audit)}
                            title="Друк / Акт перевірки"
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-white/80 rounded-xl transition-all cursor-pointer shadow-2xs border border-transparent hover:border-white/80"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSingleDelete(audit)}
                            title={isAdmin ? "Видалити запис" : "Видалити запис (потрібен PIN-код)"}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer shadow-2xs border border-transparent hover:border-rose-200/60"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Consolidated Summary Row */}
            {filteredAudits.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-semibold text-2xs text-slate-800">
                  <td colSpan={4} className="py-2 px-2.5">
                    <span className="uppercase text-slate-700 tracking-wider">
                      Консолідовано ({consolidatedStats.count} ТТ)
                    </span>
                  </td>
                  <td className="py-2 px-1 text-right font-mono tabular-nums text-blue-700">
                    {consolidatedStats.avgBlock1} <span className="text-3xs text-slate-500">/{blockMaxScores[1]}</span>
                  </td>
                  <td className="py-2 px-1 text-right font-mono tabular-nums text-blue-700">
                    {consolidatedStats.avgBlock2} <span className="text-3xs text-slate-500">/{blockMaxScores[2]}</span>
                  </td>
                  <td className="py-2 px-1 text-right font-mono tabular-nums text-blue-700">
                    {consolidatedStats.avgBlock3} <span className="text-3xs text-slate-500">/{blockMaxScores[3]}</span>
                  </td>
                  <td className="py-2 px-1 text-right font-mono tabular-nums text-blue-700">
                    {consolidatedStats.avgBlock4} <span className="text-3xs text-slate-500">/{blockMaxScores[4]}</span>
                  </td>
                  <td className="py-2 px-1 text-right font-mono tabular-nums text-blue-700">
                    {consolidatedStats.avgBlock5} <span className="text-3xs text-slate-500">/{blockMaxScores[5]}</span>
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-xs font-bold text-blue-900">
                    {consolidatedStats.avgScore} <span className="text-3xs text-slate-500 font-normal">/100</span>
                  </td>
                  <td className="py-2 px-2 font-mono text-blue-800">
                    {consolidatedStats.avgPercentage}%
                  </td>
                  <td className="py-2 px-2 text-center text-3xs text-slate-500">
                    Середнє
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
      )}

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
      {/* Download Checklist Modal (Admin only) */}
      <DownloadChecklistModal
        isOpen={isDownloadChecklistModalOpen}
        onClose={() => setIsDownloadChecklistModalOpen(false)}
        blocks={
          checklistTemplate && checklistTemplate.length > 0
            ? checklistTemplate
            : INITIAL_CHECKLIST_TEMPLATE
        }
      />

      {/* Confirmation Modal: Delete In-Progress Draft */}
      {isDeleteDraftModalOpen && inProgressDraft && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="ios-glass-card rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.25),inset_0_1.5px_1px_#fff] border border-white/80 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3.5 mb-4 text-rose-600">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-300/40 flex items-center justify-center shrink-0 shadow-inner">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-950">Видалити чернетку?</h3>
                <p className="text-2xs text-slate-500">Видалення незавершеної перевірки</p>
              </div>
            </div>

            <div className="bg-rose-500/10 p-4 rounded-2xl border border-rose-300/40 mb-5 text-xs text-rose-950 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-rose-900">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>Попередження про видалення</span>
              </div>
              <p className="text-2xs text-rose-900 leading-relaxed">
                Ви дійсно бажаєте видалити збережену чернетку для <strong>«{inProgressDraft.storeName || inProgressDraft.storeNumber || 'Торгова точка'}»</strong>?
              </p>
              <p className="text-3xs text-rose-700">
                Усі внесені в чернетку бали та фотографії буде очищено без можливості повернення.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsDeleteDraftModalOpen(false)}
                className="ios-glass-btn px-4 py-2 text-xs text-slate-700 rounded-2xl font-semibold cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAuditDraft();
                  setInProgressDraft(null);
                  setIsDeleteDraftModalOpen(false);
                }}
                className="ios-glass-btn-danger px-4 py-2 text-xs font-bold rounded-2xl shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Так, видалити чернетку</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Single Audit Record */}
      {auditToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="ios-glass-card rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.25),inset_0_1.5px_1px_#fff] border border-white/80 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3.5 mb-4 text-rose-600">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-300/40 flex items-center justify-center shrink-0 shadow-inner">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-950">Видалити запис перевірки?</h3>
                <p className="text-2xs text-slate-500">Видалення з бази та хмари</p>
              </div>
            </div>

            <div className="bg-slate-500/10 p-4 rounded-2xl border border-white/60 mb-5 text-xs text-slate-800 space-y-1">
              <div>
                Ви дійсно бажаєте видалити запис оцінки:
              </div>
              <div className="font-bold text-slate-950 text-sm">
                {auditToDelete.storeNumber} ({auditToDelete.storeName})
              </div>
              <div className="text-2xs text-slate-500">
                Дата: {auditToDelete.date} | Бал: {auditToDelete.totalScore} б. ({auditToDelete.percentage}%)
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setAuditToDelete(null)}
                className="ios-glass-btn px-4 py-2 text-xs text-slate-700 rounded-2xl font-semibold cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={confirmSingleDelete}
                className="ios-glass-btn-danger px-4 py-2 text-xs font-bold rounded-2xl shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Так, видалити запис</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Multiple Audits */}
      {isDeleteMultipleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="ios-glass-card rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.25),inset_0_1.5px_1px_#fff] border border-white/80 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3.5 mb-4 text-rose-600">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-300/40 flex items-center justify-center shrink-0 shadow-inner">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-950">Групове видалення записів</h3>
                <p className="text-2xs text-slate-500">Обрано {selectedIds.length} записів</p>
              </div>
            </div>

            <div className="bg-rose-500/10 p-4 rounded-2xl border border-rose-300/40 mb-5 text-xs text-rose-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-rose-900">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>Увага: дія незворотна!</span>
              </div>
              <p className="text-2xs text-rose-900 leading-relaxed">
                Ви дійсно бажаєте видалити <strong>{selectedIds.length}</strong> обраних записів перевірок? Дані буде видалено як з пристрою, так і з хмари Firebase.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsDeleteMultipleModalOpen(false)}
                className="ios-glass-btn px-4 py-2 text-xs text-slate-700 rounded-2xl font-semibold cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={confirmMultipleDelete}
                className="ios-glass-btn-danger px-4 py-2 text-xs font-bold rounded-2xl shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Так, видалити ({selectedIds.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Selection & Bulk Action Bar for Mobile & Desktop */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-950/95 text-white px-4 py-2.5 rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.4)] border border-white/20 backdrop-blur-xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-slate-200 pr-2 border-r border-slate-700">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
            <span>Обрано: <strong className="text-white font-mono">{selectedIds.length}</strong></span>
          </div>

          <button
            type="button"
            onClick={handleDeleteSelected}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap"
            title="Видалити всі обрані перевірки"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Видалити обрані ({selectedIds.length})</span>
          </button>

          <button
            type="button"
            onClick={handleExportSelected}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-semibold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap hidden sm:flex"
            title="Експортувати обрані в Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer ml-1"
            title="Скасувати вибір"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
