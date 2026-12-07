import React, { useState, useMemo } from 'react';
import {
  X,
  TrendingUp,
  Award,
  Sparkles,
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
  analyzeAuditGrowthDynamics,
  exportAuditGrowthToExcel,
  StoreGrowthComparison,
  ItemDynamic,
} from '../utils/auditDynamicsService';
import { formatDateToISO } from '../utils/datePeriodUtils';

interface AuditGrowthReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  audits: AuditRecord[];
  onSelectAudit?: (audit: AuditRecord) => void;
}

export const AuditGrowthReportModal: React.FC<AuditGrowthReportModalProps> = ({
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
    'all_growth' | 'significant' | 'breakthrough' | 'items_corrected' | 'all'
  >('all_growth');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Expand/collapse state
  const [isAllExpanded, setIsAllExpanded] = useState<boolean>(false);
  const [expandedStoreMap, setExpandedStoreMap] = useState<Record<string, boolean>>({});

  // View mode for checklist items inside cards: 'improved' or 'all'
  const [itemsViewMode, setItemsViewMode] = useState<'improved' | 'all'>('improved');

  // Show top improved criteria drawer (default collapsed so stores are immediately visible)
  const [showTopCriteria, setShowTopCriteria] = useState<boolean>(false);

  // Run growth dynamics analysis
  const { comparisons, summary } = useMemo(() => {
    return analyzeAuditGrowthDynamics(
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

  const handleExportExcel = () => {
    exportAuditGrowthToExcel(comparisons, startDate, endDate, selectedFactory);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-0 sm:p-3 lg:p-4 print:p-0">
      <div className="ios-glass-card rounded-none sm:rounded-2xl w-full max-w-7xl h-full sm:h-[95vh] flex flex-col shadow-[0_24px_70px_rgba(15,23,42,0.35),inset_0_1.5px_1px_#fff] border-0 sm:border border-white/80 overflow-hidden animate-in fade-in zoom-in-95 duration-150 bg-slate-50 print:h-auto print:shadow-none print:border-0 print:rounded-none">
        {/* Compact Header */}
        <div className="px-3 sm:px-4 py-2 sm:py-2.5 border-b border-white/20 flex items-center justify-between gap-2 bg-gradient-to-r from-slate-950 via-emerald-950 to-teal-900 text-white shrink-0 print:bg-none print:text-black">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/25 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
              <TrendingUp className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
                Звіт динаміки ТТ: Покращення та прогрес
              </h2>
              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 text-3xs font-bold uppercase tracking-wider shrink-0">
                Прогрес / Ріст
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 print:hidden shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-2xs font-bold text-white border border-emerald-400/40 transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Експорт результатів у Microsoft Excel (.xlsx)"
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

        {/* Unified Scrollable Body: Compact Filters + KPI Cards + Standards Drawer + Stores List Header + Store Cards */}
        <div className="flex-1 overflow-y-auto">
          {/* Compact Filter Toolbar */}
          <div className="compact-checklist-bar px-3 sm:px-4 py-2 bg-white border-b border-slate-200/80 space-y-1.5 print:hidden">
            {/* Top row: Presets + Date Pickers */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {/* Quick Presets */}
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-3xs font-bold text-slate-400 uppercase tracking-wider mr-0.5">Період:</span>
                <button
                  type="button"
                  onClick={() => applyPreset('month')}
                  className={`px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer ${
                    activePreset === 'month'
                      ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700'
                  }`}
                >
                  Поточний місяць
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('prev_month')}
                  className={`px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer ${
                    activePreset === 'prev_month'
                      ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700'
                  }`}
                >
                  Минулий
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('last_30')}
                  className={`px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer ${
                    activePreset === 'last_30'
                      ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700'
                  }`}
                >
                  30 дн.
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('last_90')}
                  className={`px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer ${
                    activePreset === 'last_90'
                      ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700'
                  }`}
                >
                  90 дн.
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('year')}
                  className={`px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer ${
                    activePreset === 'year'
                      ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                      : 'bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700'
                  }`}
                >
                  Цей рік
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('all')}
                  className={`px-2 py-0.5 rounded-md text-3xs sm:text-2xs font-semibold transition-all cursor-pointer ${
                    activePreset === 'all'
                      ? 'bg-emerald-600 text-white font-bold shadow-2xs ring-1 ring-emerald-500/40'
                      : 'bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700'
                  }`}
                >
                  Увесь час
                </button>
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

            {/* Bottom row: Factory + Category Filter + Search */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
              {/* Factory Dropdown */}
              <div className="sm:col-span-3 flex items-center gap-1">
                <Building className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
                <select
                  value={selectedFactory}
                  onChange={(e) => setSelectedFactory(e.target.value)}
                  className="w-full h-7 px-2 rounded-lg border border-slate-200 font-semibold text-slate-700 bg-slate-50 focus:bg-white cursor-pointer"
                >
                  <option value="all">Усі підприємства / заводи</option>
                  {FACTORIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              {/* Growth Filter Category */}
              <div className="sm:col-span-5 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className="w-full h-7 px-2 rounded-lg border border-emerald-300/70 font-bold text-emerald-900 bg-emerald-50/70 focus:bg-white cursor-pointer"
                >
                  <option value="all_growth">🟢 Усі з покращенням (ріст балів або критеріїв)</option>
                  <option value="significant">📈 Значний ріст (≥ +5 балів або +5%)</option>
                  <option value="breakthrough">🚀 Проривний ріст (≥ +10 балів або +10%)</option>
                  <option value="items_corrected">✨ Тільки виправлені зауваження (≥ 1 пункту)</option>
                  <option value="all">📋 Усі порівняні ТТ (включаючи регрес/стагнацію)</option>
                </select>
              </div>

              {/* Search Input */}
              <div className="sm:col-span-4 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Пошук ТТ, міста чи адреси..."
                  className="w-full h-7 pl-7 pr-6 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500"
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
            {/* Compact Executive KPI Summary Cards */}
            <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {/* 1. Growth Stores */}
                <div className="bg-emerald-50/50 p-2 sm:p-2.5 rounded-xl border border-emerald-200/80">
                  <div className="flex items-center justify-between text-3xs text-slate-500 font-semibold">
                    <span>ТТ з покращенням</span>
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  </div>
                  <div className="font-mono font-bold text-base sm:text-lg text-emerald-700 leading-tight mt-0.5">
                    {summary.growthCount}{' '}
                    <span className="text-3xs font-normal text-slate-500 font-sans">
                      з {summary.totalAnalyzedComparisons}
                    </span>
                  </div>
                  <div className="text-3xs text-emerald-600 font-medium truncate">
                    {summary.totalAnalyzedComparisons > 0
                      ? `${Math.round((summary.growthCount / summary.totalAnalyzedComparisons) * 100)}% мережі з ростом`
                      : 'Немає порівнянь'}
                  </div>
                </div>

                {/* 2. Avg Points Gained */}
                <div className="bg-teal-50/50 p-2 sm:p-2.5 rounded-xl border border-teal-200/80">
                  <div className="flex items-center justify-between text-3xs text-slate-500 font-semibold">
                    <span>Сер. приріст</span>
                    <Sparkles className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  </div>
                  <div className="font-mono font-bold text-base sm:text-lg text-teal-700 leading-tight mt-0.5">
                    +{summary.avgPointsGained}{' '}
                    <span className="text-3xs font-normal text-slate-500 font-sans">
                      б. (+{summary.avgPercentageGained}%)
                    </span>
                  </div>
                  <div className="text-3xs text-slate-500 truncate">
                    серед прогресуючих ТТ
                  </div>
                </div>

                {/* 3. Best Growth Leader */}
                <div className="bg-amber-50/50 p-2 sm:p-2.5 rounded-xl border border-amber-200/80">
                  <div className="flex items-center justify-between text-3xs text-slate-500 font-semibold">
                    <span>Лідер росту</span>
                    <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  </div>
                  <div className="font-mono font-bold text-base sm:text-lg text-amber-600 leading-tight mt-0.5">
                    +{summary.maxPointsGained} б.
                  </div>
                  <div className="text-3xs text-slate-600 truncate font-medium" title={summary.bestStoreName}>
                    {summary.bestStoreName || 'Немає даних'}
                  </div>
                </div>

                {/* 4. Total Corrected Items */}
                <div className="bg-blue-50/50 p-2 sm:p-2.5 rounded-xl border border-blue-200/80">
                  <div className="flex items-center justify-between text-3xs text-slate-500 font-semibold">
                    <span>Виправлено пунктів</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  </div>
                  <div className="font-mono font-bold text-base sm:text-lg text-blue-700 leading-tight mt-0.5">
                    {summary.totalImprovedItems}
                  </div>
                  <div className="text-3xs text-blue-600 font-medium truncate">
                    підвищили оцінку
                  </div>
                </div>
              </div>

              {/* Compact Top Improved Network Standards Drawer */}
              {summary.topImprovedCriteria.length > 0 && (
                <div className="pt-1.5 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-2xs text-slate-900 flex items-center gap-1.5 flex-wrap min-w-0">
                      <Award className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">Топ-критерії з покращенням</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-3xs font-mono font-bold">
                        {summary.topImprovedCriteria.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowTopCriteria((prev) => !prev)}
                      className="text-3xs font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                    >
                      <span>{showTopCriteria ? 'Згорнути' : 'Показати'}</span>
                      {showTopCriteria ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  </div>

                  {showTopCriteria && (
                    <div className="mt-2 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-1.5 animate-in fade-in duration-150">
                      {summary.topImprovedCriteria.map((crit) => (
                        <div
                          key={crit.number}
                          className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/90 flex items-center justify-between gap-2 text-2xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 flex items-center gap-1 truncate">
                              <span className="px-1 py-0.2 rounded bg-emerald-200/80 text-emerald-900 font-mono font-bold text-3xs shrink-0">
                                п. {crit.number}
                              </span>
                              <span className="truncate">{crit.text}</span>
                            </div>
                            <div className="text-3xs text-slate-500 truncate">{crit.blockTitle}</div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-200 text-emerald-950 font-bold text-3xs">
                              +{crit.totalPointsGained} б. ({crit.improvedStoreCount} ТТ)
                            </span>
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
                <span className="hidden lg:inline text-emerald-700 font-semibold">
                  · із ростом оцінок
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Toggle view mode: Only improved vs All checklist items */}
                <div className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-3xs sm:text-2xs">
                  <button
                    type="button"
                    onClick={() => setItemsViewMode('improved')}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      itemsViewMode === 'improved'
                        ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Показувати тільки виправлені/покращені пункти"
                  >
                    ✨ Виправлені
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemsViewMode('all')}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      itemsViewMode === 'all'
                        ? 'bg-blue-600 text-white shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Показувати всі пункти чек-листа"
                  >
                    📋 Всі пункти
                  </button>
                </div>

                {/* Expand / Collapse all stores buttons */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleExpandAll}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-3xs sm:text-2xs transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap"
                    title="Розгорнути всі картки"
                  >
                    <ChevronDown className="w-3 h-3 stroke-[2.5]" />
                    <span>Розгорнути</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCollapseAll}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-3xs sm:text-2xs transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap"
                    title="Згорнути всі картки"
                  >
                    <ChevronUp className="w-3 h-3" />
                    <span>Згорнути</span>
                  </button>
                </div>
              </div>
            </div>

          {/* Main List of Compared Stores */}
          <div className="space-y-3">
          {comparisons.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-xs">
              <Sparkles className="w-12 h-12 mx-auto text-emerald-300 mb-2 stroke-1" />
              <p className="font-bold text-slate-700 text-sm">
                Точок із позитивною динамікою за обраними параметрами не знайдено
              </p>
              <p className="text-2xs text-slate-500 mt-1 max-w-md mx-auto">
                Спробуйте розширити період дат або обрати категорію «Усі з покращенням». Для розрахунку динаміки торгова точка повинна мати мінімум дві збережені перевірки.
              </p>
            </div>
          ) : (
            comparisons.map((c) => {
              const isExpanded = isStoreExpanded(c.id);
              const itemsToShow =
                itemsViewMode === 'improved' ? c.improvedItems : c.items;

              const isPositiveGrowth = c.scoreDiff > 0 || c.percentageDiff > 0;

              return (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all overflow-hidden"
                >
                  {/* Card Header */}
                  <div
                    onClick={() => toggleExpand(c.id)}
                    className="p-3.5 sm:p-4 bg-gradient-to-r from-emerald-50/50 via-white to-slate-50/40 hover:from-emerald-50/80 transition-colors cursor-pointer border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    {/* Left: Store Meta */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {c.storeNumber && (
                          <span className="font-mono font-bold text-2xs px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-950 border border-emerald-300/80 shadow-2xs">
                            № {c.storeNumber}
                          </span>
                        )}
                        <h3 className="font-bold text-sm text-slate-900 truncate">
                          {c.storeName}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-3xs font-semibold">
                          {c.factory}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-3xs text-slate-500 mt-1 flex-wrap">
                        <span>{c.city ? `м. ${c.city}, ` : ''}{c.address}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>Інтервал: {c.daysBetween} дн.</span>
                        </span>
                        {c.baselineAudit && c.baselineScoreDiff !== undefined && (
                          <>
                            <span>•</span>
                            <span className="text-teal-700 font-semibold">
                              Від 1-ї оцінки ({c.baselineAudit.date}):{' '}
                              <strong className="font-mono">
                                {c.baselineScoreDiff > 0 ? `+${c.baselineScoreDiff}` : c.baselineScoreDiff} б.
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Right: Scores Comparison Badge & Expand */}
                    <div className="flex items-center gap-3 shrink-0 justify-between md:justify-end">
                      {/* Score comparison pill */}
                      <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200/90 shadow-2xs">
                        {/* Prev score */}
                        <div className="text-right">
                          <div className="text-3xs text-slate-400 font-medium">{c.prevAudit.date}</div>
                          <div className="font-mono font-bold text-xs text-slate-600">
                            {c.prevTotalScore} б. ({c.prevPercentage}%)
                          </div>
                        </div>

                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                        {/* Current score */}
                        <div className="text-left">
                          <div className="text-3xs text-slate-400 font-medium">{c.currentAudit.date}</div>
                          <div className="font-mono font-bold text-xs text-slate-900">
                            {c.currentTotalScore} б. ({c.currentPercentage}%)
                          </div>
                        </div>

                        {/* Diff Badge */}
                        <div className="ml-1">
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg font-mono font-bold text-xs border ${
                              isPositiveGrowth
                                ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                            <span>
                              {c.scoreDiff > 0 ? `+${c.scoreDiff}` : c.scoreDiff} б.
                            </span>
                          </span>
                        </div>
                      </div>

                      {/* Improved items count */}
                      {c.improvedCount > 0 && (
                        <div className="hidden sm:flex items-center gap-1 text-3xs font-semibold px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <Sparkles className="w-3 h-3 text-emerald-600" />
                          <span>+{c.improvedCount} виправлено</span>
                        </div>
                      )}

                      {/* Expand Toggle */}
                      <div className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </div>

                  {/* Card Expanded Content: Items Breakdown */}
                  {isExpanded && (
                    <div className="p-3.5 sm:p-5 bg-slate-50/50 space-y-3 border-t border-slate-100 animate-in fade-in duration-150">
                      {/* Store Comments bar */}
                      {(c.currentAudit.generalComment || c.prevAudit.generalComment) && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-2xs p-3 rounded-xl bg-white border border-slate-200/80">
                          <div>
                            <span className="font-bold text-slate-500 uppercase tracking-wider text-3xs block mb-0.5">
                              Зауваження попередньої перевірки ({c.prevAudit.date}):
                            </span>
                            <p className="text-slate-700 italic">
                              {c.prevAudit.generalComment || 'Без зауважень'}
                            </p>
                          </div>
                          <div>
                            <span className="font-bold text-emerald-700 uppercase tracking-wider text-3xs block mb-0.5">
                              Результати поточної перевірки ({c.currentAudit.date}):
                            </span>
                            <p className="text-slate-900 font-medium">
                              {c.currentAudit.generalComment || 'Зауваження усунуто, стандарти виконано!'}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Items Table / List */}
                      <div>
                        <div className="text-2xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between">
                          <span>
                            {itemsViewMode === 'improved'
                              ? `Виправлені критерії зі зростанням оцінки (${c.improvedItems.length}):`
                              : `Усі критерії чек-листа (${itemsToShow.length}):`}
                          </span>

                          {onSelectAudit && (
                            <button
                              type="button"
                              onClick={() => onSelectAudit(c.currentAudit)}
                              className="font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                            >
                              <span>Переглянути повний акт аудиту</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        {itemsToShow.length === 0 ? (
                          <div className="p-4 text-center text-slate-400 text-xs bg-white rounded-xl border border-slate-200">
                            Немає пунктів для відображення за цим режимом
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {itemsToShow.map((item) => {
                              const isImproved = item.type === 'improved';
                              const isWorsened = item.type === 'worsened';

                              return (
                                <div
                                  key={item.itemNumber}
                                  className={`p-2.5 rounded-xl border text-2xs transition-all ${
                                    isImproved
                                      ? 'bg-emerald-50/80 border-emerald-200/90 text-slate-900 shadow-2xs'
                                      : isWorsened
                                      ? 'bg-rose-50/60 border-rose-200 text-slate-900'
                                      : 'bg-white border-slate-200/80 text-slate-700'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-mono font-bold text-3xs px-1.5 py-0.2 rounded bg-slate-200/80 text-slate-800">
                                          п. {item.itemNumber}
                                        </span>
                                        <span className="font-semibold text-slate-900">
                                          {item.itemText}
                                        </span>
                                        <span className="text-3xs text-slate-400">
                                          ({item.blockTitle})
                                        </span>
                                      </div>

                                      {/* Comments before and after */}
                                      {(item.prevComment || item.currentComment) && (
                                        <div className="mt-1 pl-2 border-l-2 border-emerald-300 text-3xs space-y-0.5">
                                          {item.prevComment && (
                                            <p className="text-slate-500">
                                              Було зауваження: <span className="italic">«{item.prevComment}»</span>
                                            </p>
                                          )}
                                          {item.currentComment && (
                                            <p className="text-emerald-800 font-medium">
                                              Зараз: <span>«{item.currentComment}»</span>
                                            </p>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    {/* Score Pill */}
                                    <div className="text-right shrink-0 flex items-center gap-1.5">
                                      <div className="font-mono text-3xs text-slate-500">
                                        {item.prevScore} ➔ {item.currentScore} / {item.maxScore} б.
                                      </div>
                                      <span
                                        className={`inline-block font-mono font-bold text-xs px-2 py-0.5 rounded-md border ${
                                          isImproved
                                            ? 'bg-emerald-200/90 text-emerald-950 border-emerald-300'
                                            : isWorsened
                                            ? 'bg-rose-200/90 text-rose-950 border-rose-300'
                                            : 'bg-slate-100 text-slate-700 border-slate-200'
                                        }`}
                                      >
                                        {item.scoreDiff > 0 ? `+${item.scoreDiff}` : item.scoreDiff} б.
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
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
            Порівняння динаміки балів та критеріїв між послідовними аудитами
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
