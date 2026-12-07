import React, { useState, useMemo } from 'react';
import {
  X,
  ClipboardCheck,
  CheckCircle2,
  Clock,
  Building,
  Search,
  Calendar,
  FileSpreadsheet,
  Printer,
  Store,
  MapPin,
  AlertCircle,
  ArrowUpDown,
  ChevronRight,
  BarChart2,
} from 'lucide-react';
import { AuditRecord } from '../types/audit';
import { FACTORIES, StoreDirectoryItem } from '../data/storesDirectory';
import {
  calculateFactoryAuditCoverage,
  exportAuditCoverageToExcel,
  StoreCoverageItem,
} from '../utils/auditCoverageService';
import { formatDateToISO } from '../utils/datePeriodUtils';

interface AuditCoverageReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  audits: AuditRecord[];
  customStores: StoreDirectoryItem[];
  onSelectAudit?: (audit: AuditRecord) => void;
}

export const AuditCoverageReportModal: React.FC<AuditCoverageReportModalProps> = ({
  isOpen,
  onClose,
  audits,
  customStores,
  onSelectAudit,
}) => {
  // Default period: current calendar month ("Поточний місяць")
  const defaultMonthDates = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      startStr: formatDateToISO(start),
      endStr: formatDateToISO(now),
    };
  }, []);

  // Real date boundaries of all audits in database for "Увесь час"
  const allAuditDates = useMemo(() => {
    const dates = audits
      .map((a) => a.date)
      .filter((d): d is string => typeof d === 'string' && d.length >= 8)
      .sort();
    return {
      minDate: dates[0] || '2024-01-01',
      maxDate: dates[dates.length - 1] || formatDateToISO(new Date()),
    };
  }, [audits]);

  const [activePreset, setActivePreset] = useState<
    'month' | 'prev_month' | 'last_30' | 'last_90' | 'year' | 'all' | 'custom'
  >('month');
  const [startDate, setStartDate] = useState<string>(defaultMonthDates.startStr);
  const [endDate, setEndDate] = useState<string>(defaultMonthDates.endStr);
  const [selectedFactory, setSelectedFactory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeListTab, setActiveListTab] = useState<'remaining' | 'audited'>('remaining');
  const [sortMode, setSortMode] = useState<'default' | 'name' | 'score_desc' | 'score_asc'>('default');

  const coverageData = useMemo(() => {
    return calculateFactoryAuditCoverage(audits, customStores, startDate, endDate);
  }, [audits, customStores, startDate, endDate]);

  // Filter and sort displayed stores based on selectedFactory, searchQuery, activeListTab, and sortMode
  const displayedStores = useMemo<StoreCoverageItem[]>(() => {
    const baseList =
      activeListTab === 'remaining'
        ? coverageData.allRemainingStores
        : coverageData.allAuditedStores;

    const q = searchQuery.trim().toLowerCase();
    const filtered = baseList.filter((item) => {
      if (selectedFactory !== 'all' && item.factory !== selectedFactory) {
        return false;
      }
      if (!q) return true;
      return (
        item.storeName.toLowerCase().includes(q) ||
        item.storeNumber.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q) ||
        item.factory.toLowerCase().includes(q)
      );
    });

    if (sortMode === 'name') {
      return [...filtered].sort((a, b) => a.storeName.localeCompare(b.storeName, 'uk'));
    }

    if (activeListTab === 'audited' && (sortMode === 'score_desc' || sortMode === 'score_asc')) {
      return [...filtered].sort((a, b) => {
        const sA = a.periodLatestAudit?.percentage ?? 0;
        const sB = b.periodLatestAudit?.percentage ?? 0;
        return sortMode === 'score_desc' ? sB - sA : sA - sB;
      });
    }

    return filtered;
  }, [coverageData, activeListTab, selectedFactory, searchQuery, sortMode]);

  // Counts for tabs matching current factory/search filters
  const filteredCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchFn = (item: StoreCoverageItem) => {
      if (selectedFactory !== 'all' && item.factory !== selectedFactory) return false;
      if (!q) return true;
      return (
        item.storeName.toLowerCase().includes(q) ||
        item.storeNumber.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q) ||
        item.factory.toLowerCase().includes(q)
      );
    };

    const remainingCount = coverageData.allRemainingStores.filter(matchFn).length;
    const auditedCount = coverageData.allAuditedStores.filter(matchFn).length;
    return { remainingCount, auditedCount };
  }, [coverageData, selectedFactory, searchQuery]);

  const unmatchedFiltered = useMemo(() => {
    if (selectedFactory === 'all') return coverageData.unmatchedPeriodAudits;
    return coverageData.unmatchedPeriodAudits.filter((a) => a.factory === selectedFactory);
  }, [coverageData.unmatchedPeriodAudits, selectedFactory]);

  if (!isOpen) return null;

  const applyPreset = (preset: 'month' | 'prev_month' | 'last_30' | 'last_90' | 'year' | 'all') => {
    setActivePreset(preset);
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();

    if (preset === 'month') {
      const start = new Date(y, m, 1);
      setStartDate(formatDateToISO(start));
      setEndDate(formatDateToISO(now));
    } else if (preset === 'prev_month') {
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m, 0);
      setStartDate(formatDateToISO(start));
      setEndDate(formatDateToISO(end));
    } else if (preset === 'last_30') {
      const start = new Date(now);
      start.setDate(now.getDate() - 30);
      setStartDate(formatDateToISO(start));
      setEndDate(formatDateToISO(now));
    } else if (preset === 'last_90') {
      const start = new Date(now);
      start.setDate(now.getDate() - 90);
      setStartDate(formatDateToISO(start));
      setEndDate(formatDateToISO(now));
    } else if (preset === 'year') {
      const start = new Date(y, 0, 1);
      setStartDate(formatDateToISO(start));
      setEndDate(formatDateToISO(now));
    } else if (preset === 'all') {
      setStartDate(allAuditDates.minDate);
      setEndDate(allAuditDates.maxDate);
    }
  };

  const handleExportExcel = () => {
    exportAuditCoverageToExcel(coverageData, startDate, endDate, selectedFactory);
  };

  const handlePrint = () => {
    window.print();
  };

  const getProgressColor = (pct: number) => {
    if (pct >= 80) return 'bg-emerald-500';
    if (pct >= 45) return 'bg-indigo-600';
    return 'bg-amber-500';
  };

  const getBadgeColor = (pct: number) => {
    if (pct >= 80) return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (pct >= 45) return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    return 'bg-amber-100 text-amber-800 border-amber-200';
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-0 sm:p-3 lg:p-4 print:p-0">
      <div className="ios-glass-card rounded-none sm:rounded-2xl w-full max-w-7xl h-full sm:h-[95vh] flex flex-col shadow-[0_24px_70px_rgba(15,23,42,0.35),inset_0_1.5px_1px_#fff] border-0 sm:border border-white/80 overflow-hidden animate-in fade-in zoom-in-95 duration-150 bg-slate-50 print:h-auto print:shadow-none print:border-0 print:rounded-none">
        {/* Compact Header */}
        <div className="px-3 sm:px-4 py-2 sm:py-2.5 border-b border-white/20 flex items-center justify-between gap-2 bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-900 text-white shrink-0 print:bg-none print:text-black">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/25 border border-indigo-400/40 flex items-center justify-center text-indigo-200 shrink-0">
              <ClipboardCheck className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
                Покриття аудитів по заводах
              </h2>
              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-100 border border-indigo-400/40 text-3xs font-bold uppercase tracking-wider shrink-0">
                План / Факт ТТ
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 print:hidden shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-2xs font-bold text-white border border-emerald-400/40 transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Експорт у Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel (.xlsx)</span>
              <span className="sm:hidden">Excel</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-2xs font-semibold text-white border border-white/20 transition-all cursor-pointer"
              title="Друк звіту"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Друк</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Закрити звіт"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unified Scrollable Body: Compact Filters + KPIs + Factories + Tabs + Store List */}
        <div className="flex-1 overflow-y-auto">
          {/* Compact Filter Toolbar */}
          <div className="compact-checklist-bar px-3 sm:px-4 py-2 bg-white border-b border-slate-200/80 space-y-1.5 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {/* Quick Period Presets */}
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-3xs font-bold text-slate-400 uppercase tracking-wider mr-0.5">
                  Період:
                </span>
                {(
                  [
                    { key: 'month', label: 'Поточний місяць' },
                    { key: 'prev_month', label: 'Минулий' },
                    { key: 'last_30', label: '30 дн.' },
                    { key: 'last_90', label: '90 дн.' },
                    { key: 'year', label: 'Цей рік' },
                    { key: 'all', label: 'Увесь час' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => applyPreset(p.key)}
                    className={`px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer ${
                      activePreset === p.key
                        ? 'bg-indigo-600 text-white font-bold shadow-2xs ring-1 ring-indigo-500/30'
                        : 'bg-slate-100 hover:bg-indigo-50 hover:text-indigo-800 text-slate-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Date Pickers */}
              <div className="flex items-center gap-1 flex-wrap">
                <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 h-7 px-2 rounded-lg text-2xs">
                  <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="text-slate-500 text-3xs">З:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setActivePreset('custom');
                    }}
                    className="bg-transparent text-slate-800 font-semibold focus:outline-hidden cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 h-7 px-2 rounded-lg text-2xs">
                  <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="text-slate-500 text-3xs">По:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setActivePreset('custom');
                    }}
                    className="bg-transparent text-slate-800 font-semibold focus:outline-hidden cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Factory selector + Search */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
              <div className="sm:col-span-6 flex items-center gap-1">
                <Building className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
                <select
                  value={selectedFactory}
                  onChange={(e) => setSelectedFactory(e.target.value)}
                  className="w-full h-7 px-2 rounded-lg border border-slate-200 font-semibold text-slate-700 bg-slate-50 focus:bg-white cursor-pointer"
                >
                  <option value="all">Усі підприємства / заводи ({coverageData.totalStores} ТТ)</option>
                  {coverageData.factories.map((f) => (
                    <option key={f.factory} value={f.factory}>
                      {f.factory} ({f.auditedStoresCount}/{f.totalStores})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-6 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Пошук ТТ за номером, назвою чи містом..."
                  className="w-full h-7 pl-7 pr-6 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-indigo-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="p-2.5 sm:p-3.5 space-y-2.5">
            {/* 1. Compact Overall Network Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200/90 shadow-2xs">
                <div className="flex items-center justify-between text-3xs text-slate-500 font-semibold">
                  <span>Всього ТТ у мережі</span>
                  <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
                <div className="font-mono font-bold text-base sm:text-lg text-slate-900 leading-tight mt-0.5">
                  {coverageData.totalStores}
                </div>
                <div className="text-3xs text-slate-500 truncate">
                  По {FACTORIES.length} підприємствах
                </div>
              </div>

              <div className="bg-emerald-50/60 p-2 sm:p-2.5 rounded-xl border border-emerald-200/90 shadow-2xs">
                <div className="flex items-center justify-between text-3xs text-emerald-800 font-semibold">
                  <span>Пройшли аудит</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-mono font-bold text-base sm:text-lg text-emerald-700 leading-tight">
                    {coverageData.totalAuditedStores}
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-emerald-200/70 text-emerald-900 font-mono text-3xs font-bold">
                    {coverageData.overallCoveragePercentage}%
                  </span>
                </div>
                <div className="text-3xs text-emerald-700/85 truncate">
                  Аудитів за період: {coverageData.totalPeriodAuditsCount}
                </div>
              </div>

              <div className="bg-amber-50/70 p-2 sm:p-2.5 rounded-xl border border-amber-200/90 shadow-2xs">
                <div className="flex items-center justify-between text-3xs text-amber-900 font-semibold">
                  <span>Залишилось оцінити</span>
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                </div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-mono font-bold text-base sm:text-lg text-amber-700 leading-tight">
                    {coverageData.totalRemainingStores}
                  </span>
                  <span className="text-3xs text-amber-800/80 font-semibold">
                    ({coverageData.totalStores > 0 ? 100 - coverageData.overallCoveragePercentage : 0}%)
                  </span>
                </div>
                <div className="text-3xs text-amber-800/85 truncate">
                  Без перевірок у періоді
                </div>
              </div>

              <div className="bg-indigo-50/60 p-2 sm:p-2.5 rounded-xl border border-indigo-200/90 shadow-2xs">
                <div className="flex items-center justify-between text-3xs text-indigo-800 font-semibold">
                  <span>Середній бал мережі</span>
                  <BarChart2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                </div>
                <div className="font-mono font-bold text-base sm:text-lg text-indigo-700 leading-tight mt-0.5">
                  {coverageData.overallAvgPercentage !== null ? `${coverageData.overallAvgPercentage}%` : '—'}
                </div>
                <div className="text-3xs text-indigo-700/80 truncate">
                  Оцінка перевірених ТТ
                </div>
              </div>
            </div>

            {/* 2. Compact Per-Factory Coverage Breakdown Cards */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="text-3xs font-bold uppercase tracking-wider text-slate-500">
                  Охоплення по заводах (натисніть для фільтрації)
                </h3>
                {selectedFactory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedFactory('all')}
                    className="text-3xs font-semibold text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
                  >
                    Всі заводи
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {coverageData.factories.map((f) => {
                  const isSelected = selectedFactory === f.factory;
                  return (
                    <button
                      key={f.factory}
                      type="button"
                      onClick={() => setSelectedFactory(isSelected ? 'all' : f.factory)}
                      className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer bg-white shadow-2xs hover:shadow-xs ${
                        isSelected
                          ? 'border-indigo-500 ring-2 ring-indigo-500/25 bg-indigo-50/20'
                          : 'border-slate-200/90 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-3xs uppercase shrink-0">
                            {f.shortName}
                          </span>
                          <span className="text-2xs font-bold text-slate-900 truncate" title={f.factory}>
                            {f.factory}
                          </span>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded-full border text-3xs font-mono font-bold shrink-0 ${getBadgeColor(
                            f.coveragePercentage
                          )}`}
                        >
                          {f.coveragePercentage}%
                        </span>
                      </div>

                      {/* Slim progress bar */}
                      <div className="mt-1.5 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${getProgressColor(
                            f.coveragePercentage
                          )}`}
                          style={{ width: `${Math.min(100, Math.max(0, f.coveragePercentage))}%` }}
                        />
                      </div>

                      {/* Compact Metrics row */}
                      <div className="mt-2 grid grid-cols-3 gap-1 pt-1.5 border-t border-slate-100 text-center">
                        <div>
                          <div className="text-3xs text-slate-400 font-semibold leading-none">Всього</div>
                          <div className="font-mono font-bold text-xs text-slate-800 mt-0.5">
                            {f.totalStores}
                          </div>
                        </div>
                        <div>
                          <div className="text-3xs text-emerald-600 font-semibold leading-none">Пройшли</div>
                          <div className="font-mono font-bold text-xs text-emerald-700 mt-0.5">
                            {f.auditedStoresCount}
                          </div>
                        </div>
                        <div>
                          <div className="text-3xs text-amber-600 font-semibold leading-none">Залиш.</div>
                          <div className="font-mono font-bold text-xs text-amber-600 mt-0.5">
                            {f.remainingStoresCount}
                          </div>
                        </div>
                      </div>

                      <div className="mt-1 flex items-center justify-between text-3xs text-slate-500">
                        <span>
                          Аудитів: <strong className="text-slate-700 font-mono">{f.totalPeriodAudits}</strong>
                        </span>
                        <span>
                          Сер.:{' '}
                          <strong className="text-slate-700 font-mono">
                            {f.avgPeriodScorePercentage !== null ? `${f.avgPeriodScorePercentage}%` : '—'}
                          </strong>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Non-Sticky Compact Tabs & Sort Bar */}
            <div className="compact-checklist-bar px-2.5 py-1.5 bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-1.5 text-3xs sm:text-2xs">
              {/* Switch Tabs: Remaining vs Audited */}
              <div className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveListTab('remaining');
                    if (sortMode === 'score_desc' || sortMode === 'score_asc') {
                      setSortMode('default');
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    activeListTab === 'remaining'
                      ? 'bg-amber-500 text-white shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>Залишилось</span>
                  <span
                    className={`px-1 py-0.2 rounded-full font-mono text-3xs font-bold ${
                      activeListTab === 'remaining'
                        ? 'bg-white/25 text-white'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {filteredCounts.remainingCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveListTab('audited')}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    activeListTab === 'audited'
                      ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Пройшли аудит</span>
                  <span
                    className={`px-1 py-0.2 rounded-full font-mono text-3xs font-bold ${
                      activeListTab === 'audited'
                        ? 'bg-white/25 text-white'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {filteredCounts.auditedCount}
                  </span>
                </button>
              </div>

              {/* Compact Sort selector */}
              <div className="flex items-center gap-1">
                <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as any)}
                  className="h-7 px-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                >
                  <option value="default">
                    {activeListTab === 'remaining'
                      ? 'Без аудитів / найдавніші'
                      : 'За датою (найновіші)'}
                  </option>
                  <option value="name">За назвою / номером (А–Я)</option>
                  {activeListTab === 'audited' && (
                    <>
                      <option value="score_desc">За балом (від вищого)</option>
                      <option value="score_asc">За балом (від нижчого)</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* 4. Compact Store List Content */}
            <div className="space-y-1.5">
              {displayedStores.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200/80 py-10 px-4 text-center text-slate-500">
                  {activeListTab === 'remaining' ? (
                    <>
                      <CheckCircle2 className="w-9 h-9 mx-auto text-emerald-500 mb-1.5 stroke-1.5" />
                      <p className="font-bold text-slate-800 text-xs sm:text-sm">
                        Усі торгові точки за обраними фільтрами вже оцінені!
                      </p>
                      <p className="text-3xs sm:text-2xs text-slate-500 mt-0.5">
                        Спробуйте змінити період, скинути пошук або перейдіть на вкладку «Пройшли аудит».
                      </p>
                    </>
                  ) : (
                    <>
                      <Clock className="w-9 h-9 mx-auto text-amber-400 mb-1.5 stroke-1.5" />
                      <p className="font-bold text-slate-800 text-xs sm:text-sm">
                        За обраними параметрами перевірених ТТ ще немає
                      </p>
                      <p className="text-3xs sm:text-2xs text-slate-500 mt-0.5">
                        Спробуйте розширити період дат або змінити обраний завод.
                      </p>
                    </>
                  )}
                </div>
              ) : (
                displayedStores.map((store, idx) => {
                  const latestPeriodAudit = store.periodLatestAudit;
                  const latestHistory = store.lastHistoricalAudit;

                  return (
                    <div
                      key={store.id}
                      className="bg-white rounded-xl border border-slate-200/90 px-2.5 py-2 sm:px-3 shadow-2xs hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                    >
                      {/* Left: Store Meta */}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-3xs font-mono text-slate-400 font-semibold shrink-0">
                            #{idx + 1}
                          </span>
                          {store.storeNumber && (
                            <span className="px-1.5 py-0.2 rounded bg-blue-50 text-blue-800 border border-blue-200/80 font-bold text-3xs shrink-0">
                              {store.storeNumber}
                            </span>
                          )}
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-semibold text-3xs shrink-0 truncate max-w-[180px]">
                            {store.factory}
                          </span>
                          {store.isAuditedInPeriod && store.periodAuditsCount > 1 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800 font-bold text-3xs shrink-0">
                              {store.periodAuditsCount} ауд.
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 break-words">
                            {store.storeName}
                          </span>
                          {store.city && (
                            <span className="inline-flex items-center gap-0.5 text-3xs text-slate-500">
                              <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                              <span>{store.city}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right: Status / Historical info / Score */}
                      <div className="shrink-0 flex items-center justify-between sm:justify-end gap-2">
                        {activeListTab === 'remaining' ? (
                          latestHistory ? (
                            <div className="text-left sm:text-right">
                              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-900 text-3xs font-semibold">
                                <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                                <span>
                                  Останній: <strong className="font-mono">{latestHistory.date}</strong>
                                  {store.daysSinceLastAudit !== null && ` (${store.daysSinceLastAudit} дн.)`}
                                </span>
                              </div>
                              <div className="text-3xs text-slate-400 mt-0.5">
                                {latestHistory.percentage}% • {latestHistory.auditorName}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-200/80 text-rose-800 text-3xs font-bold">
                              <AlertCircle className="w-3 h-3 text-rose-600 shrink-0" />
                              <span>Без аудитів у базі</span>
                            </span>
                          )
                        ) : (
                          latestPeriodAudit && (
                            <div className="flex items-center gap-2">
                              <div className="text-left sm:text-right">
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded-md font-mono font-bold text-2xs border ${
                                    latestPeriodAudit.percentage >= 90
                                      ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                      : latestPeriodAudit.percentage >= 75
                                      ? 'bg-amber-100 text-amber-900 border-amber-200'
                                      : 'bg-rose-100 text-rose-900 border-rose-200'
                                  }`}
                                >
                                  {latestPeriodAudit.percentage}% ({latestPeriodAudit.totalScore} б.)
                                </span>
                                <div className="text-3xs text-slate-500 mt-0.5">
                                  <span className="font-mono">{latestPeriodAudit.date}</span> •{' '}
                                  {latestPeriodAudit.auditorName}
                                </div>
                              </div>

                              {onSelectAudit && (
                                <button
                                  type="button"
                                  onClick={() => onSelectAudit(latestPeriodAudit)}
                                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-900 font-semibold text-3xs transition-colors cursor-pointer shrink-0"
                                  title="Відкрити акт перевірки"
                                >
                                  <span>Акт</span>
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Unmatched audits notice if any exist in period */}
              {unmatchedFiltered.length > 0 && (
                <div className="mt-2 p-2.5 rounded-xl bg-slate-100/90 border border-slate-200 text-3xs text-slate-600 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800">
                    <AlertCircle className="w-3 h-3 text-slate-500 shrink-0" />
                    <span>
                      Додаткові аудити поза довідником ({unmatchedFiltered.length}):
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {unmatchedFiltered.slice(0, 10).map((a) => (
                      <span
                        key={a.id}
                        className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-3xs text-slate-700"
                      >
                        {a.storeNumber ? `${a.storeNumber} — ` : ''}
                        {a.storeName} ({a.date})
                      </span>
                    ))}
                    {unmatchedFiltered.length > 10 && (
                      <span className="text-3xs text-slate-500 self-center">
                        +{unmatchedFiltered.length - 10}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Compact Footer */}
        <div className="px-3 sm:px-4 py-1.5 sm:py-2 border-t border-slate-200/80 bg-slate-50 flex items-center justify-between gap-2 text-2xs shrink-0 print:hidden">
          <div className="text-3xs sm:text-2xs text-slate-500 truncate">
            Довідник мережі: {coverageData.totalStores} ТТ
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-2xs cursor-pointer shadow-2xs shrink-0"
          >
            Закрити
          </button>
        </div>
      </div>
    </div>
  );
};
