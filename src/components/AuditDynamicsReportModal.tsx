import React, { useState, useMemo } from 'react';
import {
  X,
  TrendingDown,
  AlertTriangle,
  MinusCircle,
  TrendingUp,
  Search,
  Filter,
  Calendar,
  Building,
  FileSpreadsheet,
  Printer,
  ChevronDown,
  ChevronUp,
  Store,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Layers,
  BarChart2,
  RefreshCw,
} from 'lucide-react';
import { AuditRecord } from '../types/audit';
import { FACTORIES } from '../data/storesDirectory';
import {
  analyzeAuditDynamics,
  exportAuditDynamicsToExcel,
  StoreDynamicComparison,
  ItemDynamic,
} from '../utils/auditDynamicsService';
import { formatDateToISO } from '../utils/datePeriodUtils';

interface AuditDynamicsReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  audits: AuditRecord[];
  onSelectAudit?: (audit: AuditRecord) => void;
}

export const AuditDynamicsReportModal: React.FC<AuditDynamicsReportModalProps> = ({
  isOpen,
  onClose,
  audits,
  onSelectAudit,
}) => {
  // Preset dates calculation (default: past 90 days to capture current and preceding audits)
  const defaultDates = useMemo(() => {
    const now = new Date();
    const endStr = formatDateToISO(now);
    const past90 = new Date(now);
    past90.setDate(past90.getDate() - 90);
    const startStr = formatDateToISO(past90);
    return { startStr, endStr };
  }, []);

  // Real date boundaries of all audits in the database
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
  >('last_90');
  const [startDate, setStartDate] = useState<string>(defaultDates.startStr);
  const [endDate, setEndDate] = useState<string>(defaultDates.endStr);
  const [selectedFactory, setSelectedFactory] = useState<string>('all');
  const [filterType, setFilterType] = useState<
    | 'all_flagged'
    | 'score_not_increased'
    | 'items_not_improved'
    | 'only_regress'
    | 'only_stagnant'
    | 'all_comparisons'
  >('all_flagged');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Expand/collapse state (robust boolean flag + individual map)
  const [isAllExpanded, setIsAllExpanded] = useState<boolean>(false);
  const [expandedStoreMap, setExpandedStoreMap] = useState<Record<string, boolean>>({});

  // View mode for checklist items inside cards: 'problematic' (worsened/stagnant) or 'all' (all checklist items)
  const [itemsViewMode, setItemsViewMode] = useState<'problematic' | 'all'>('problematic');

  // Custom per-store item view override if user wants to toggle for a specific store
  const [storeItemsViewOverride, setStoreItemsViewOverride] = useState<Record<string, 'problematic' | 'all'>>({});

  // Show chronic criteria summary drawer (collapsed by default so store cards are immediately visible)
  const [showChronicList, setShowChronicList] = useState<boolean>(false);

  // Run dynamic analysis
  const { comparisons, summary } = useMemo(() => {
    return analyzeAuditDynamics(
      audits,
      startDate,
      endDate,
      selectedFactory,
      filterType,
      searchQuery
    );
  }, [audits, startDate, endDate, selectedFactory, filterType, searchQuery]);

  if (!isOpen) return null;

  const isStoreExpanded = (id: string) => {
    if (isAllExpanded) {
      return expandedStoreMap[id] !== false;
    }
    return !!expandedStoreMap[id];
  };

  const toggleExpand = (id: string) => {
    const current = isStoreExpanded(id);
    setExpandedStoreMap((prev) => ({
      ...prev,
      [id]: !current,
    }));
  };

  const handleExpandAll = () => {
    setIsAllExpanded(true);
    const map: Record<string, boolean> = {};
    comparisons.forEach((c) => {
      map[c.id] = true;
    });
    setExpandedStoreMap(map);
  };

  const handleCollapseAll = () => {
    setIsAllExpanded(false);
    setExpandedStoreMap({});
  };

  // Quick period presets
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

  const handlePrint = () => {
    window.print();
  };

  const handleExportExcel = () => {
    exportAuditDynamicsToExcel(comparisons, startDate, endDate, selectedFactory);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:fixed-none">
      <div className="ios-glass-card rounded-none sm:rounded-2xl w-full max-w-6xl h-full sm:h-[95vh] flex flex-col shadow-[0_24px_70px_rgba(15,23,42,0.25),inset_0_1.5px_1px_#fff] border-0 sm:border border-white/80 overflow-hidden animate-in fade-in zoom-in-95 duration-150 bg-slate-50 print:max-h-none print:h-auto print:shadow-none print:border-none print:rounded-none">
        
        {/* Compact Modal Header */}
        <div className="px-3 sm:px-4 py-2 sm:py-2.5 border-b border-white/20 flex items-center justify-between gap-2 bg-gradient-to-r from-slate-950 via-slate-900 to-rose-950 text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-400/30 flex items-center justify-center text-rose-300 shrink-0">
              <TrendingDown className="w-4 h-4 text-rose-400" />
            </div>
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
                Звіт динаміки ТТ: Стагнація та погіршення
              </h2>
              <span className="hidden sm:inline-block text-3xs font-semibold px-1.5 py-0.5 rounded-full bg-rose-500/25 text-rose-200 border border-rose-400/30 shrink-0">
                Аналіз за період
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-2xs font-bold shadow-2xs transition-colors cursor-pointer"
              title="Завантажити звіт в Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel (.xlsx)</span>
              <span className="sm:hidden">Excel</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-2xs font-semibold transition-colors cursor-pointer border border-white/20"
              title="Роздрукувати звіт або зберегти як PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Друк</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-white/10 active:scale-95"
              title="Закрити звіт"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unified Scrollable Container: Compact Filters + KPI Cards + Chronic Problems + Stores List Header + Store Cards */}
        <div className="flex-1 overflow-y-auto">
          {/* Compact Filter & Period Toolbar */}
          <div className="compact-checklist-bar px-3 sm:px-4 py-2 border-b border-slate-200/80 bg-white space-y-1.5 print:hidden">
            {/* Preset Buttons & Date Inputs Row */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {/* Quick Period Presets */}
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-3xs font-bold text-slate-400 uppercase tracking-wider mr-0.5">
                  Період:
                </span>
                <button
                  type="button"
                  onClick={() => applyPreset('month')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer text-3xs sm:text-2xs ${
                    activePreset === 'month'
                      ? 'bg-rose-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  Поточний місяць
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('prev_month')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer text-3xs sm:text-2xs ${
                    activePreset === 'prev_month'
                      ? 'bg-rose-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  Минулий
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('last_30')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer text-3xs sm:text-2xs ${
                    activePreset === 'last_30'
                      ? 'bg-rose-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  30 дн.
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('last_90')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer text-3xs sm:text-2xs ${
                    activePreset === 'last_90'
                      ? 'bg-rose-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  90 дн.
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('year')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer text-3xs sm:text-2xs ${
                    activePreset === 'year'
                      ? 'bg-rose-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  Цей рік
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('all')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer text-3xs sm:text-2xs ${
                    activePreset === 'all'
                      ? 'bg-rose-600 text-white font-bold shadow-2xs ring-1 ring-rose-400/40'
                      : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  Увесь час
                </button>
              </div>

              {/* Custom Date Inputs */}
              <div className="flex items-center gap-1 flex-wrap">
                <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg h-7 px-2 text-2xs">
                  <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="text-3xs text-slate-500">З:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setActivePreset('custom');
                    }}
                    className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg h-7 px-2 text-2xs">
                  <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="text-3xs text-slate-500">По:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setActivePreset('custom');
                    }}
                    className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Factory Selector, Dynamic Filter & Search */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
              {/* Factory Selector */}
              <div className="sm:col-span-3">
                <select
                  value={selectedFactory}
                  onChange={(e) => setSelectedFactory(e.target.value)}
                  className="w-full h-7 px-2 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-slate-800 font-semibold focus:ring-2 focus:ring-rose-500 cursor-pointer"
                >
                  <option value="all">Усі підприємства / заводи</option>
                  {FACTORIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              {/* Problem Category Filter */}
              <div className="sm:col-span-5">
                <select
                  value={filterType}
                  onChange={(e) =>
                    setFilterType(
                      e.target.value as
                        | 'all_flagged'
                        | 'score_not_increased'
                        | 'items_not_improved'
                        | 'only_regress'
                        | 'only_stagnant'
                        | 'all_comparisons'
                    )
                  }
                  className="w-full h-7 px-2 bg-rose-50/60 focus:bg-white border border-rose-200 rounded-lg text-rose-950 font-semibold focus:ring-2 focus:ring-rose-500 cursor-pointer"
                >
                  <option value="all_flagged">⚠️ Всі проблемні ТТ (бали не зросли або стагнація)</option>
                  <option value="score_not_increased">1️⃣ Бали не зросли від попер. аудиту (≤ 0 б.)</option>
                  <option value="items_not_improved">2️⃣ Пункти: оцінка не змінилась або зменшилась</option>
                  <option value="only_regress">🔻 Тільки з регресом (загальний бал зменшився)</option>
                  <option value="only_stagnant">⏸️ Тільки зі стагнацією (бали не змінились)</option>
                  <option value="all_comparisons">📋 Усі ТТ з повторними перевірками</option>
                </select>
              </div>

              {/* Search */}
              <div className="sm:col-span-4 relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Пошук ТТ, міста чи адреси..."
                  className="w-full h-7 pl-7 pr-6 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-rose-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="p-2.5 sm:p-3.5 space-y-2.5">
            {/* Compact Analytical KPI Cards Dashboard */}
            <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                {/* 1. Analyzed */}
                <div className="p-2 sm:p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-3xs uppercase font-bold text-slate-400 flex items-center justify-between">
                    <span>Проаналізовано ТТ</span>
                    <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="text-base sm:text-lg font-bold font-mono text-slate-900 leading-tight">
                      {summary.totalAnalyzedComparisons}
                    </span>
                    <span className="text-3xs text-slate-500 truncate">з повторними</span>
                  </div>
                  <div className="text-3xs text-slate-500 truncate">
                    У вибраному періоді
                  </div>
                </div>

                {/* 2. Regressed (Scores dropped) */}
                <button
                  type="button"
                  onClick={() => setFilterType('only_regress')}
                  className={`p-2 sm:p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    filterType === 'only_regress'
                      ? 'bg-rose-100/70 border-rose-400 ring-2 ring-rose-400/30'
                      : 'bg-rose-50/60 border-rose-200/80 hover:bg-rose-100/40'
                  }`}
                >
                  <div className="text-3xs uppercase font-bold text-rose-700 flex items-center justify-between">
                    <span>Погіршення</span>
                    <TrendingDown className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="text-base sm:text-lg font-bold font-mono text-rose-950 leading-tight">
                      {summary.regressCount}
                    </span>
                    <span className="text-3xs font-semibold text-rose-800">
                      {summary.totalAnalyzedComparisons > 0
                        ? `(${Math.round((summary.regressCount / summary.totalAnalyzedComparisons) * 100)}%)`
                        : ''}
                    </span>
                  </div>
                  <div className="text-3xs text-rose-700 truncate">
                    Бал ТТ зменшився
                  </div>
                </button>

                {/* 3. Stagnant (No score growth / chronic issues) */}
                <button
                  type="button"
                  onClick={() => setFilterType('only_stagnant')}
                  className={`p-2 sm:p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    filterType === 'only_stagnant'
                      ? 'bg-amber-100/70 border-amber-400 ring-2 ring-amber-400/30'
                      : 'bg-amber-50/60 border-amber-200/80 hover:bg-amber-100/40'
                  }`}
                >
                  <div className="text-3xs uppercase font-bold text-amber-800 flex items-center justify-between">
                    <span>Стагнація</span>
                    <MinusCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="text-base sm:text-lg font-bold font-mono text-amber-950 leading-tight">
                      {summary.stagnationCount}
                    </span>
                    <span className="text-3xs font-semibold text-amber-800">
                      {summary.totalAnalyzedComparisons > 0
                        ? `(${Math.round((summary.stagnationCount / summary.totalAnalyzedComparisons) * 100)}%)`
                        : ''}
                    </span>
                  </div>
                  <div className="text-3xs text-amber-700 truncate">
                    Бал не змінився
                  </div>
                </button>

                {/* 4. Total Criteria Issues */}
                <div className="p-2 sm:p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200/80">
                  <div className="text-3xs uppercase font-bold text-indigo-700 flex items-center justify-between">
                    <span>Проблемні пункти</span>
                    <AlertTriangle className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="text-base sm:text-lg font-bold font-mono text-indigo-950 leading-tight">
                      {summary.totalWorsenedCriteria + summary.totalStagnantCriteria}
                    </span>
                    <span className="text-3xs text-indigo-700">фіксацій</span>
                  </div>
                  <div className="text-3xs text-indigo-600 truncate">
                    🔻 {summary.totalWorsenedCriteria} | ⚠️ {summary.totalStagnantCriteria}
                  </div>
                </div>
              </div>

              {/* Compact Chronic Problems Accordion */}
              {summary.chronicCriteria.length > 0 && (
                <div className="rounded-lg border border-slate-200 overflow-hidden bg-slate-50/60">
                  <button
                    type="button"
                    onClick={() => setShowChronicList((p) => !p)}
                    className="w-full px-2.5 py-1.5 flex items-center justify-between text-left hover:bg-slate-100/70 transition-colors cursor-pointer gap-2"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span className="text-2xs font-bold text-slate-900 truncate">
                        Топ хронічних проблемних пунктів ({summary.chronicCriteria.length})
                      </span>
                      <span className="hidden md:inline text-3xs px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold shrink-0">
                        Не усуваються / погіршуються
                      </span>
                    </div>
                    {showChronicList ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                  </button>

                  {showChronicList && (
                    <div className="p-2.5 pt-0 border-t border-slate-200/60 divide-y divide-slate-100 max-h-44 overflow-y-auto">
                      {summary.chronicCriteria.slice(0, 7).map((crit) => (
                        <div
                          key={crit.number}
                          className="py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-2xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span className="px-1 py-0.2 rounded bg-slate-200 text-slate-800 font-mono font-bold text-3xs">
                                п. {crit.number}
                              </span>
                              <span className="truncate">{crit.text}</span>
                            </div>
                            <div className="text-3xs text-slate-500 truncate">{crit.blockTitle}</div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {crit.worsenedStoreCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 font-semibold text-3xs border border-rose-200">
                                🔻 {crit.worsenedStoreCount} ТТ
                              </span>
                            )}
                            {crit.stagnantStoreCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-3xs border border-amber-200">
                                ⚠️ {crit.stagnantStoreCount} ТТ
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Compact Stores List Header / Actions */}
            <div className="px-2.5 py-1.5 bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-1.5 text-3xs sm:text-2xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <span>
                  Знайдено ТТ: <strong className="text-slate-900 font-mono text-xs">{comparisons.length}</strong>
                </span>
                {filterType !== 'all_comparisons' && (
                  <span className="hidden lg:inline text-rose-700 font-semibold">
                    · без росту або зі стагнацією
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Toggle view mode: Only problematic vs All checklist items */}
                <div className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-3xs sm:text-2xs">
                  <button
                    type="button"
                    onClick={() => setItemsViewMode('problematic')}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      itemsViewMode === 'problematic'
                        ? 'bg-rose-100 text-rose-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Показувати тільки пункти з регресом чи стагнацією"
                  >
                    ⚠️ Проблемні
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemsViewMode('all')}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      itemsViewMode === 'all'
                        ? 'bg-blue-100 text-blue-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Показувати всі пункти чек-листа (включаючи зростання та стабільний максимум)"
                  >
                    📋 Всі пункти
                  </button>
                </div>

                {/* Expand / Collapse all stores buttons */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleExpandAll}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-3xs sm:text-2xs transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap"
                    title="Розгорнути всі картки торгових точок та пункти"
                  >
                    <ChevronDown className="w-3 h-3 stroke-[2.5]" />
                    <span>Розгорнути</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCollapseAll}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-3xs sm:text-2xs transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap"
                    title="Згорнути всі картки торгових точок"
                  >
                    <ChevronUp className="w-3 h-3" />
                    <span>Згорнути</span>
                  </button>
                </div>
              </div>
            </div>

          {/* Main List of Compared Stores */}
          <div className="space-y-3.5">
          {comparisons.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-xs">
              <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-400 mb-2 stroke-1" />
              <p className="font-bold text-slate-700 text-sm">
                Проблемних торгових точок за вашими фільтрами не знайдено!
              </p>
              <p className="text-2xs text-slate-500 mt-1 max-w-md mx-auto">
                За обраний період усі повторно перевірені ТТ показали зростання балів або відсутні повторні перевірки. Спробуйте розширити період дат або обрати «Усі ТТ з повторними перевірками».
              </p>
              <button
                type="button"
                onClick={() => applyPreset('all')}
                className="mt-3 px-3.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold hover:bg-blue-100 cursor-pointer"
              >
                Показати за весь час
              </button>
            </div>
          ) : (
            comparisons.map((comp) => {
              const isExpanded = isStoreExpanded(comp.id);
              const storeViewMode = storeItemsViewOverride[comp.id] || itemsViewMode;
              const problematicItems = [...comp.worsenedItems, ...comp.stagnantItems];
              const displayedItems = storeViewMode === 'all' ? comp.items : problematicItems;

              return (
                <div
                  key={comp.id}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    comp.scoreDiff < 0
                      ? 'bg-rose-50/30 border-rose-200/90 hover:border-rose-300'
                      : comp.scoreDiff === 0
                      ? 'bg-amber-50/30 border-amber-200/90 hover:border-amber-300'
                      : 'bg-white border-slate-200 hover:border-blue-200'
                  }`}
                >
                  {/* Store Summary Card Header */}
                  <div
                    onClick={() => toggleExpand(comp.id)}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 cursor-pointer select-none hover:bg-white/40 transition-colors"
                  >
                    {/* Store Title & Badges */}
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {comp.storeNumber ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-200 font-bold text-2xs font-mono">
                            № {comp.storeNumber}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-3xs font-medium">
                            Без номера
                          </span>
                        )}

                        <span className="font-bold text-slate-900 text-sm">
                          {comp.storeName}
                        </span>

                        <span className="text-slate-500 text-2xs truncate">
                          ({comp.factory})
                        </span>
                      </div>

                      {/* City and Address */}
                      <div className="text-2xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        {comp.city && <span>м./с. {comp.city}</span>}
                        {comp.address && <span>{comp.address}</span>}
                        <span className="text-slate-400">· Інтервал між аудитами: {comp.daysBetween} дн.</span>
                      </div>
                    </div>

                    {/* Comparison Scores & Trend Indicator */}
                    <div className="flex flex-wrap items-center gap-3 lg:gap-4 shrink-0">
                      {/* Previous Audit Date & Score */}
                      <div className="text-right">
                        <div className="text-3xs text-slate-400">Попередній ({comp.prevAudit.date})</div>
                        <div className="font-mono font-bold text-xs text-slate-700">
                          {comp.prevTotalScore} б. <span className="text-3xs font-normal">({comp.prevPercentage}%)</span>
                        </div>
                      </div>

                      <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />

                      {/* Current Audit Date & Score */}
                      <div className="text-left">
                        <div className="text-3xs text-slate-400">Поточний ({comp.currentAudit.date})</div>
                        <div className="font-mono font-bold text-xs text-slate-900">
                          {comp.currentTotalScore} б. <span className="text-3xs font-normal">({comp.currentPercentage}%)</span>
                        </div>
                      </div>

                      {/* Overall Delta Badge */}
                      <div className="min-w-[90px] text-center">
                        {comp.scoreDiff < 0 ? (
                          <div className="inline-flex flex-col items-center px-2.5 py-1 rounded-xl bg-rose-100 text-rose-950 border border-rose-300">
                            <span className="text-xs font-bold font-mono">
                              🔻 {comp.scoreDiff} б.
                            </span>
                            <span className="text-3xs font-semibold text-rose-800">
                              Регрес ({comp.percentageDiff}%)
                            </span>
                          </div>
                        ) : comp.scoreDiff === 0 ? (
                          <div className="inline-flex flex-col items-center px-2.5 py-1 rounded-xl bg-amber-100 text-amber-950 border border-amber-300">
                            <span className="text-xs font-bold font-mono">
                              ⏸️ 0 б.
                            </span>
                            <span className="text-3xs font-semibold text-amber-800">
                              Стагнація (без росту)
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex flex-col items-center px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-950 border border-emerald-300">
                            <span className="text-xs font-bold font-mono">
                              📈 +{comp.scoreDiff} б.
                            </span>
                            <span className="text-3xs font-semibold text-emerald-800">
                              Зростання (+{comp.percentageDiff}%)
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Problem counters pills */}
                      <div className="flex flex-col gap-1 text-3xs font-semibold">
                        {comp.worsenedCount > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 border border-rose-200">
                            🔻 {comp.worsenedCount} погіршень
                          </span>
                        )}
                        {comp.stagnantCount > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200">
                            ⚠️ {comp.stagnantCount} не виправлено
                          </span>
                        )}
                        {comp.worsenedCount === 0 && comp.stagnantCount === 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                            Всі зауваження усунуто
                          </span>
                        )}
                      </div>

                      {/* Expand Toggle Chevron */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(comp.id);
                        }}
                        className="p-1.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
                        title={isExpanded ? 'Згорнути пункти' : 'Розгорнути деталізацію'}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 text-slate-700" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-slate-700" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Breakdown Table */}
                  {isExpanded && (
                    <div className="border-t border-slate-200/80 bg-white p-4 space-y-3 animate-in fade-in duration-150">
                      {/* Audit metadata info row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-2xs text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <div>
                          <strong>Поточний аудит:</strong> {comp.currentAudit.auditorName} ({comp.currentAudit.date} {comp.currentAudit.time})
                        </div>
                        <div>
                          <strong>Попередній аудит:</strong> {comp.prevAudit.auditorName} ({comp.prevAudit.date} {comp.prevAudit.time})
                        </div>
                        {onSelectAudit && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectAudit(comp.currentAudit);
                            }}
                            className="text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
                          >
                            Відкрити повний акт поточного аудиту →
                          </button>
                        )}
                      </div>

                      {/* Criteria Table Header Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 pt-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800">
                            {storeViewMode === 'all'
                              ? 'Всі пункти стандарту чек-листа:'
                              : 'Проблемні пункти (стагнація / погіршення):'}
                          </span>
                          <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono">
                            {displayedItems.length} {displayedItems.length === 1 ? 'пункт' : 'пунктів'}
                          </span>
                        </div>

                        <div className="inline-flex items-center bg-slate-100 rounded-lg p-0.5 text-3xs">
                          <button
                            type="button"
                            onClick={() =>
                              setStoreItemsViewOverride((prev) => ({ ...prev, [comp.id]: 'problematic' }))
                            }
                            className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                              storeViewMode === 'problematic'
                                ? 'bg-white text-rose-950 shadow-2xs font-bold'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Тільки проблемні ({problematicItems.length})
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStoreItemsViewOverride((prev) => ({ ...prev, [comp.id]: 'all' }))
                            }
                            className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                              storeViewMode === 'all'
                                ? 'bg-white text-blue-950 shadow-2xs font-bold'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Всі пункти чек-листа ({comp.items.length})
                          </button>
                        </div>
                      </div>

                      {/* Criteria Table */}
                      {displayedItems.length === 0 ? (
                        <div className="py-4 text-center text-emerald-600 text-xs font-semibold bg-emerald-50/50 rounded-xl border border-emerald-100 p-3">
                          <p>По конкретних критеріях погіршень чи стагнації не виявлено.</p>
                          <button
                            type="button"
                            onClick={() =>
                              setStoreItemsViewOverride((prev) => ({ ...prev, [comp.id]: 'all' }))
                            }
                            className="mt-2 text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
                          >
                            Показати повний чек-лист з усіма оцінками ({comp.items.length} пунктів) →
                          </button>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-100 text-slate-700 text-3xs uppercase tracking-wider font-bold border-b border-slate-200">
                                <th className="py-2 px-2.5 w-16 text-center">№</th>
                                <th className="py-2 px-3">Критерій перевірки (Стандарт)</th>
                                <th className="py-2 px-2.5 w-20 text-center">Було</th>
                                <th className="py-2 px-2.5 w-20 text-center">Стало</th>
                                <th className="py-2 px-3 text-center">Динаміка</th>
                                <th className="py-2 px-3">Зауваження (Попереднє vs Поточне)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {displayedItems.map((item) => (
                                <tr
                                  key={item.itemNumber}
                                  className={`hover:bg-slate-50/60 ${
                                    item.type === 'worsened'
                                      ? 'bg-rose-50/20'
                                      : item.type === 'stagnant'
                                      ? 'bg-amber-50/15'
                                      : item.type === 'improved'
                                      ? 'bg-emerald-50/15'
                                      : 'bg-white'
                                  }`}
                                >
                                  {/* Item number */}
                                  <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-700 align-top">
                                    {item.itemNumber}
                                  </td>

                                  {/* Item Text & Block */}
                                  <td className="py-2.5 px-3 align-top min-w-[200px]">
                                    <div className="font-semibold text-slate-900 leading-snug">
                                      {item.itemText}
                                    </div>
                                    <div className="text-3xs text-slate-400 mt-0.5">
                                      {item.blockTitle}
                                    </div>
                                  </td>

                                  {/* Previous Score */}
                                  <td className="py-2.5 px-2.5 text-center font-mono text-slate-600 align-top">
                                    <span className="font-bold">{item.prevScore}</span>
                                    <span className="text-3xs text-slate-400"> / {item.maxScore}</span>
                                  </td>

                                  {/* Current Score */}
                                  <td className="py-2.5 px-2.5 text-center font-mono align-top">
                                    <span
                                      className={`font-bold ${
                                        item.type === 'worsened'
                                          ? 'text-rose-700'
                                          : item.type === 'stagnant'
                                          ? 'text-amber-700'
                                          : item.type === 'improved'
                                          ? 'text-emerald-700'
                                          : 'text-slate-800'
                                      }`}
                                    >
                                      {item.currentScore}
                                    </span>
                                    <span className="text-3xs text-slate-400"> / {item.maxScore}</span>
                                  </td>

                                  {/* Dynamic Status Badge */}
                                  <td className="py-2.5 px-3 text-center align-top whitespace-nowrap">
                                    {item.type === 'worsened' ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 font-bold text-3xs font-mono">
                                        🔻 {item.scoreDiff} б. (Погіршення)
                                      </span>
                                    ) : item.type === 'stagnant' ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-semibold text-3xs font-mono">
                                        ⚠️ Без змін (Зауваження не усунуто)
                                      </span>
                                    ) : item.type === 'improved' ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 font-semibold text-3xs font-mono">
                                        📈 +{item.scoreDiff} б. (Покращення)
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-medium text-3xs font-mono">
                                        ⭐ Без зауважень (макс.)
                                      </span>
                                    )}
                                  </td>

                                  {/* Comments comparison */}
                                  <td className="py-2.5 px-3 align-top text-2xs space-y-1">
                                    {item.currentComment ? (
                                      <div className="text-slate-900">
                                        <strong className="text-rose-700">Зараз:</strong> «{item.currentComment}»
                                      </div>
                                    ) : (
                                      <div className="text-slate-400 italic">Коментар відсутній</div>
                                    )}

                                    {item.prevComment && (
                                      <div className="text-slate-500 text-3xs">
                                        <strong className="text-slate-600">Минулого разу:</strong> «{item.prevComment}»
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
            </div>
          </div>
        </div>

        {/* Compact Modal Footer */}
        <div className="px-3 sm:px-4 py-1.5 sm:py-2 border-t border-slate-200/80 bg-slate-50 flex items-center justify-between gap-2 text-2xs shrink-0 print:hidden">
          <div className="text-3xs sm:text-2xs text-slate-500 truncate">
            Послідовне порівняння хронології чек-листів кожної ТТ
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
