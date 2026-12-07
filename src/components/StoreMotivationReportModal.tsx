import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Award,
  Calendar,
  Building2,
  Search,
  FileSpreadsheet,
  Printer,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Coins,
  Store,
  ExternalLink,
  Info,
  Clock,
  Sparkles,
  SlidersHorizontal,
  RotateCcw,
  Check,
} from 'lucide-react';
import { AuditRecord } from '../types/audit';
import { FACTORIES } from '../data/storesDirectory';
import {
  calculateStoreMotivation,
  exportMotivationReportToExcel,
  getAvailableMonths,
  getDefaultMonthKey,
  loadMotivationParams,
  saveMotivationParams,
  DEFAULT_MOTIVATION_PARAMS,
  MotivationParameters,
} from '../utils/storeMotivationService';

interface StoreMotivationReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  audits: AuditRecord[];
  onSelectAudit?: (audit: AuditRecord) => void;
}

export const StoreMotivationReportModal: React.FC<StoreMotivationReportModalProps> = ({
  isOpen,
  onClose,
  audits,
  onSelectAudit,
}) => {
  // Available calendar months from actual data
  const availableMonths = useMemo(() => getAvailableMonths(audits), [audits]);

  // Selected calendar month (defaults to latest month that has actual audits)
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => {
    return getDefaultMonthKey(audits);
  });

  const [selectedFactory, setSelectedFactory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'qualified' | 'need_more_audits' | 'not_qualified'
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedStoreMap, setExpandedStoreMap] = useState<Record<string, boolean>>({});

  // Motivation Calculation Parameters
  const [params, setParams] = useState<MotivationParameters>(() => loadMotivationParams());
  
  // Parameter Selection Dialog: automatically opens on launch (when modal opens)
  const [isParamsDialogOpen, setIsParamsDialogOpen] = useState<boolean>(true);

  // Form state inside the parameters dialog
  const [formAmount, setFormAmount] = useState<number>(params.motivationAmount);
  const [formAudits, setFormAudits] = useState<number>(params.minAudits);
  const [formPercentage, setFormPercentage] = useState<number>(params.minPercentage);

  // Whenever the main report modal opens, show the parameter selection dialog and sync default month
  useEffect(() => {
    if (isOpen) {
      const current = loadMotivationParams();
      setParams(current);
      setFormAmount(current.motivationAmount);
      setFormAudits(current.minAudits);
      setFormPercentage(current.minPercentage);
      setSelectedMonthKey(getDefaultMonthKey(audits));
      setIsParamsDialogOpen(true);
    }
  }, [isOpen, audits]);

  // Calculation of motivation report using active parameters
  const { stores, summary } = useMemo(() => {
    return calculateStoreMotivation(
      audits,
      selectedMonthKey,
      selectedFactory,
      filterStatus,
      searchQuery,
      params
    );
  }, [audits, selectedMonthKey, selectedFactory, filterStatus, searchQuery, params]);

  if (!isOpen) return null;

  const currentMonthIndex = availableMonths.findIndex((m) => m.key === selectedMonthKey);

  const handlePrevMonth = () => {
    if (currentMonthIndex < availableMonths.length - 1) {
      setSelectedMonthKey(availableMonths[currentMonthIndex + 1].key);
    }
  };

  const handleNextMonth = () => {
    if (currentMonthIndex > 0) {
      setSelectedMonthKey(availableMonths[currentMonthIndex - 1].key);
    }
  };

  const toggleExpand = (storeKey: string) => {
    setExpandedStoreMap((prev) => ({
      ...prev,
      [storeKey]: !prev[storeKey],
    }));
  };

  const handleExportExcel = () => {
    exportMotivationReportToExcel(stores, summary, selectedFactory);
  };

  const handlePrint = () => {
    window.print();
  };

  const findFullAudit = (auditId: string): AuditRecord | undefined => {
    return audits.find((a) => a.id === auditId);
  };

  // Apply chosen parameters from the dialog
  const handleApplyParams = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanAmount = Number(formAmount) > 0 ? Number(formAmount) : DEFAULT_MOTIVATION_PARAMS.motivationAmount;
    const cleanAudits = Number(formAudits) > 0 ? Math.floor(Number(formAudits)) : DEFAULT_MOTIVATION_PARAMS.minAudits;
    const cleanPct = Number(formPercentage) > 0 ? Number(formPercentage) : DEFAULT_MOTIVATION_PARAMS.minPercentage;

    const newParams: MotivationParameters = {
      motivationAmount: cleanAmount,
      minAudits: cleanAudits,
      minPercentage: cleanPct,
    };

    setParams(newParams);
    saveMotivationParams(newParams);
    setIsParamsDialogOpen(false);
  };

  // Reset form to strict defaults
  const handleResetToDefaults = () => {
    setFormAmount(DEFAULT_MOTIVATION_PARAMS.motivationAmount);
    setFormAudits(DEFAULT_MOTIVATION_PARAMS.minAudits);
    setFormPercentage(DEFAULT_MOTIVATION_PARAMS.minPercentage);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-0 sm:p-3 lg:p-4 print:p-0 print:bg-white print:fixed-none">
      <div className="ios-glass-card rounded-none sm:rounded-2xl w-full max-w-6xl h-full sm:h-[95vh] flex flex-col shadow-[0_24px_70px_rgba(15,23,42,0.25),inset_0_1.5px_1px_#fff] border-0 sm:border border-white/80 overflow-hidden animate-in fade-in zoom-in-95 duration-150 bg-slate-50 print:max-h-none print:h-auto print:shadow-none print:border-none print:rounded-none relative">
        
        {/* Compact Modal Header */}
        <div className="px-3 sm:px-4 py-2 sm:py-2.5 border-b border-white/20 flex items-center justify-between gap-2 bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950 text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
              <Award className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold tracking-tight truncate">
                Мотивація ТТ
              </h2>
              <button
                type="button"
                onClick={() => {
                  setFormAmount(params.motivationAmount);
                  setFormAudits(params.minAudits);
                  setFormPercentage(params.minPercentage);
                  setIsParamsDialogOpen(true);
                }}
                className="px-2 py-0.5 rounded-full text-3xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 inline-flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                title="Натисніть для зміни суми, к-сті перевірок або порогу балів"
              >
                <SlidersHorizontal className="w-2.5 h-2.5" />
                <span>{params.motivationAmount}₴ · ≥{params.minAudits} ауд. · ≥{params.minPercentage}%</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-slate-200 hover:text-white bg-white/10 hover:bg-white/20 rounded-lg transition-all cursor-pointer text-2xs font-semibold border border-white/15"
              title="Друкувати відомість"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Друк</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-all cursor-pointer flex items-center gap-1 text-2xs font-bold shadow-2xs active:scale-95"
              title="Експорт відомості нарахування мотивації в Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel (.xlsx)</span>
              <span className="sm:hidden">Excel</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-white/10 active:scale-95"
              title="Закрити вікно"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unified Scrollable Body: Compact Filters + KPIs + Stores List */}
        <div className="flex-1 overflow-y-auto">
          {/* Compact Month Selector & Filter Toolbar */}
          <div className="compact-checklist-bar px-3 sm:px-4 py-2 bg-white border-b border-slate-200/80 print:hidden">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-center">
              {/* Calendar Month Switcher */}
              <div className="md:col-span-3 flex items-center justify-between gap-1 bg-slate-50 rounded-lg border border-slate-200 h-7 px-1">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  disabled={currentMonthIndex >= availableMonths.length - 1}
                  className="p-0.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                  title="Попередній місяць"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <div className="relative inline-flex items-center flex-1 min-w-0">
                  <Calendar className="w-3 h-3 absolute left-1.5 text-emerald-600 pointer-events-none" />
                  <select
                    value={selectedMonthKey}
                    onChange={(e) => setSelectedMonthKey(e.target.value)}
                    className="w-full pl-5 pr-2 font-bold text-slate-900 bg-transparent focus:outline-hidden cursor-pointer truncate"
                  >
                    {availableMonths.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleNextMonth}
                  disabled={currentMonthIndex <= 0}
                  className="p-0.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
                  title="Наступний місяць"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Factory Selector */}
              <div className="md:col-span-3 relative">
                <Building2 className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                  value={selectedFactory}
                  onChange={(e) => setSelectedFactory(e.target.value)}
                  className="w-full h-7 pl-6 pr-2 font-semibold bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-slate-800 focus:ring-2 focus:ring-emerald-500/30 cursor-pointer truncate"
                >
                  <option value="all">Усі заводи (4)</option>
                  {FACTORIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              {/* Qualification Filter */}
              <div className="md:col-span-3">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="w-full h-7 px-2 font-semibold bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-slate-800 focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                >
                  <option value="all">Усі ТТ ({summary.totalStoresChecked})</option>
                  <option value="qualified">✓ З премією ({summary.qualifiedStoresCount})</option>
                  <option value="need_more_audits">⚠️ Кандидати ({summary.nearQualifiedCount})</option>
                  <option value="not_qualified">❌ Без премії ({summary.totalStoresChecked - summary.qualifiedStoresCount})</option>
                </select>
              </div>

              {/* Search Box */}
              <div className="md:col-span-3 relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Пошук ТТ, адреси..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-7 pl-7 pr-6 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500/30"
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

          <div className="p-2.5 sm:p-3.5 space-y-2.5 bg-slate-50/50">
            {/* Compact KPI Summary Cards Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {/* Card 1: Total Motivation Fund */}
              <div className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/15 via-emerald-500/10 to-teal-500/5 border border-emerald-300/60 shadow-2xs">
                <div className="flex items-center justify-between text-3xs text-emerald-900 font-semibold">
                  <span>Фонд мотивації</span>
                  <Coins className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </div>
                <div className="text-base sm:text-lg font-black text-emerald-950 font-mono tracking-tight leading-tight mt-0.5">
                  {summary.totalMotivationFund.toLocaleString('uk-UA')} ₴
                </div>
                <div className="text-3xs text-emerald-800 truncate">
                  {summary.qualifiedStoresCount} ТТ × {params.motivationAmount} ₴
                </div>
              </div>

              {/* Card 2: Qualified Stores */}
              <div className="p-2 sm:p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
                <div className="flex items-center justify-between text-3xs text-slate-500 font-semibold">
                  <span>Виконали умови</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </div>
                <div className="text-base sm:text-lg font-bold text-slate-900 font-mono leading-tight mt-0.5">
                  {summary.qualifiedStoresCount}{' '}
                  <span className="text-3xs font-normal text-slate-500 font-sans">
                    з {summary.totalStoresChecked}
                  </span>
                </div>
                <div className="text-3xs text-slate-500 truncate">
                  {summary.totalStoresChecked > 0
                    ? Math.round((summary.qualifiedStoresCount / summary.totalStoresChecked) * 100)
                    : 0}
                  % перевірених
                </div>
              </div>

              {/* Card 3: Candidates */}
              <div className="p-2 sm:p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 shadow-2xs">
                <div className="flex items-center justify-between text-3xs text-amber-900 font-semibold">
                  <span>Кандидати</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                </div>
                <div className="text-base sm:text-lg font-bold text-amber-950 font-mono leading-tight mt-0.5">
                  {summary.nearQualifiedCount}{' '}
                  <span className="text-3xs font-normal text-amber-800 font-sans">ТТ</span>
                </div>
                <div className="text-3xs text-amber-800 truncate">
                  ≥{params.minPercentage}%, &lt;{params.minAudits} ауд.
                </div>
              </div>

              {/* Card 4: Monthly Audits Count */}
              <div className="p-2 sm:p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
                <div className="flex items-center justify-between text-3xs text-slate-500 font-semibold">
                  <span>Перевірок</span>
                  <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                </div>
                <div className="text-base sm:text-lg font-bold text-slate-900 font-mono leading-tight mt-0.5">
                  {summary.totalAuditsInMonth}
                </div>
                <div className="text-3xs text-slate-500 truncate">
                  Сер. бал: <strong className="text-blue-700">{summary.networkAvgPercentage}%</strong>
                </div>
              </div>
            </div>

            {/* Slim Rules Strip */}
            <div className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-500/8 via-indigo-500/8 to-emerald-500/8 border border-blue-200/70 text-3xs sm:text-2xs text-slate-700 flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex items-center gap-1.5 min-w-0">
                <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate">
                  Умови ({summary.selectedMonthLabel}): <strong className="text-emerald-800">{params.motivationAmount} ₴</strong> при <strong>≥{params.minAudits} ауд.</strong> та <strong>≥{params.minPercentage}%</strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFormAmount(params.motivationAmount);
                  setFormAudits(params.minAudits);
                  setFormPercentage(params.minPercentage);
                  setIsParamsDialogOpen(true);
                }}
                className="px-2 py-0.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold rounded-md transition-all cursor-pointer inline-flex items-center gap-1 text-3xs shadow-2xs shrink-0 active:scale-95"
              >
                <SlidersHorizontal className="w-3 h-3 text-emerald-600" />
                <span>Параметри</span>
              </button>
            </div>

            {/* List of Stores */}
            {stores.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-white border border-slate-200 space-y-2">
                <Store className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-xs sm:text-sm font-bold text-slate-800">
                  За обраними фільтрами перевірок не знайдено
                </div>
                <p className="text-2xs text-slate-500 max-w-md mx-auto">
                  У місяці {summary.selectedMonthLabel} немає записів за обраними критеріями.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-3xs sm:text-2xs text-slate-500 font-semibold px-0.5">
                  <span>
                    Знайдено ТТ: <strong className="text-slate-800 font-mono">{stores.length}</strong>
                  </span>
                  <span>
                    До виплати:{' '}
                    <strong className="text-emerald-700 font-bold font-mono">
                      {stores
                        .reduce((sum, s) => sum + s.motivationAmount, 0)
                        .toLocaleString('uk-UA')}{' '}
                      ₴
                    </strong>
                  </span>
                </div>

                {stores.map((storeRow) => {
                  const isExpanded = !!expandedStoreMap[storeRow.storeKey];

                  return (
                    <div
                      key={storeRow.storeKey}
                      className={`rounded-xl border transition-all overflow-hidden ${
                        storeRow.isQualified
                          ? 'bg-gradient-to-r from-emerald-500/8 via-white to-white border-emerald-300/80 shadow-2xs'
                          : storeRow.statusType === 'need_more_audits'
                          ? 'bg-amber-50/40 border-amber-200/90'
                          : 'bg-white border-slate-200/90'
                      }`}
                    >
                      {/* Compact Main Row / Header */}
                      <div className="p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                        {/* Qualification badge icon */}
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            storeRow.isQualified
                              ? 'bg-emerald-600 text-white shadow-[0_2px_8px_rgba(5,150,105,0.35)]'
                              : storeRow.statusType === 'need_more_audits'
                              ? 'bg-amber-500 text-white shadow-2xs'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {storeRow.isQualified ? (
                            <Award className="w-5 h-5 drop-shadow-xs" />
                          ) : storeRow.statusType === 'need_more_audits' ? (
                            <Sparkles className="w-4 h-4" />
                          ) : (
                            <Store className="w-4 h-4" />
                          )}
                        </div>

                        {/* Store info */}
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900">
                              {storeRow.storeNumber}
                            </span>
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              «{storeRow.storeName}»
                            </span>
                            {storeRow.isQualified && (
                              <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                Премія {params.motivationAmount} ₴
                              </span>
                            )}
                          </div>

                          <div className="text-2xs text-slate-500 flex items-center gap-2 flex-wrap">
                            <span>{storeRow.factory}</span>
                            <span>•</span>
                            <span>{storeRow.city}, {storeRow.address}</span>
                          </div>

                          {/* Status explanation */}
                          <div className="pt-0.5 text-2xs">
                            {storeRow.isQualified ? (
                              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{storeRow.statusLabel}</span>
                              </span>
                            ) : storeRow.statusType === 'need_more_audits' ? (
                              <span className="text-amber-700 font-semibold flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                <span>{storeRow.statusLabel}</span>
                              </span>
                            ) : (
                              <span className="text-slate-500 flex items-center gap-1">
                                <XCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>{storeRow.statusLabel}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Score, Audit count, Amount & Details Toggle */}
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                        {/* Audit count badge */}
                        <div className="text-center sm:text-right">
                          <div className="text-3xs uppercase font-semibold text-slate-400">
                            Перевірок
                          </div>
                          <div
                            className={`text-xs font-bold font-mono px-2 py-0.5 rounded-lg inline-block ${
                              storeRow.auditCount >= params.minAudits
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {storeRow.auditCount} з {params.minAudits}
                          </div>
                        </div>

                        {/* Average percentage */}
                        <div className="text-center sm:text-right min-w-[70px]">
                          <div className="text-3xs uppercase font-semibold text-slate-400">
                            Сер. відсоток
                          </div>
                          <div
                            className={`text-base font-extrabold font-mono tabular-nums ${
                              storeRow.avgPercentage >= params.minPercentage
                                ? 'text-emerald-700'
                                : storeRow.avgPercentage >= 90
                                ? 'text-blue-700'
                                : 'text-slate-700'
                            }`}
                          >
                            {storeRow.avgPercentage}%
                          </div>
                          <div className="text-3xs text-slate-400 font-mono">
                            сер. {storeRow.avgScore} б.
                          </div>
                        </div>

                        {/* Motivation Amount */}
                        <div className="text-right min-w-[90px]">
                          <div className="text-3xs uppercase font-semibold text-slate-400">
                            Мотивація
                          </div>
                          <div
                            className={`text-base sm:text-lg font-black font-mono tracking-tight ${
                              storeRow.isQualified
                                ? 'text-emerald-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {storeRow.motivationAmount.toLocaleString('uk-UA')} ₴
                          </div>
                        </div>

                        {/* Expand individual audits toggle */}
                        <button
                          type="button"
                          onClick={() => toggleExpand(storeRow.storeKey)}
                          className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                          title={isExpanded ? 'Згорнути перевірки' : 'Переглянути окремі перевірки'}
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expanded individual audits details */}
                    {isExpanded && (
                      <div className="bg-slate-50/90 border-t border-slate-200/80 p-3.5 space-y-2 text-2xs animate-in fade-in duration-150">
                        <div className="font-bold text-slate-700 flex items-center justify-between">
                          <span>
                            Усі перевірки за {summary.selectedMonthLabel} ({storeRow.audits.length}):
                          </span>
                          <span className="text-3xs text-slate-400 font-normal">
                            Натисніть на перевірку для повного акта А4
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {storeRow.audits.map((a, idx) => {
                            const fullAudit = findFullAudit(a.id);

                            return (
                              <div
                                key={a.id}
                                className="p-2.5 rounded-xl bg-white border border-slate-200/90 hover:border-blue-300 transition-all flex items-center justify-between gap-2 shadow-2xs"
                              >
                                <div className="space-y-0.5 min-w-0">
                                   <div className="flex items-center gap-1.5 font-bold text-slate-900">
                                    <span className="text-slate-400 font-mono text-3xs">
                                      #{idx + 1}
                                    </span>
                                    <span>{a.date}</span>
                                    {a.time && (
                                      <span className="text-slate-400 font-mono text-3xs">
                                        {a.time}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-3xs text-slate-500 truncate">
                                    Аудитор: {a.auditorName}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <div className="text-right">
                                    <div
                                      className={`text-xs font-bold font-mono ${
                                        a.percentage >= params.minPercentage
                                          ? 'text-emerald-700'
                                          : 'text-slate-800'
                                      }`}
                                    >
                                      {a.percentage}%
                                    </div>
                                    <div className="text-3xs text-slate-400 font-mono">
                                      {a.totalScore}/{a.totalMax} б.
                                    </div>
                                  </div>

                                  {fullAudit && onSelectAudit && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSelectAudit(fullAudit);
                                      }}
                                      className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                      title="Відкрити протокол перевірки"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>

        {/* Compact Modal Footer */}
        <div className="px-3 sm:px-4 py-1.5 sm:py-2 border-t border-slate-200 bg-white flex items-center justify-between gap-2 text-2xs shrink-0 print:hidden">
          <div className="text-3xs sm:text-2xs text-slate-500 truncate">
            Разом ({summary.selectedMonthLabel}):{' '}
            <strong className="text-emerald-700 font-bold font-mono">
              {summary.totalMotivationFund.toLocaleString('uk-UA')} ₴
            </strong>{' '}
            ({summary.qualifiedStoresCount} ТТ)
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-2xs transition-colors cursor-pointer shrink-0"
          >
            Закрити
          </button>
        </div>

        {/* ========================================================================= */}
        {/* Launch Parameter Selection Dialog (Діалогове вікно вибору параметрів)    */}
        {/* ========================================================================= */}
        {isParamsDialogOpen && (
          <div className="absolute inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
            <div className="ios-glass-card bg-white rounded-3xl w-full max-w-lg shadow-[0_25px_60px_rgba(15,23,42,0.35)] border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]">
              
              {/* Dialog Header */}
              <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <SlidersHorizontal className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base tracking-tight">
                      Параметри розрахунку мотивації ТТ
                    </h3>
                    <p className="text-3xs sm:text-2xs text-slate-300">
                      Вкажіть критерії або скористайтеся значеннями за замовчуванням
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsParamsDialogOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
                  title="Закрити діалог"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Dialog Body / Form */}
              <form onSubmit={handleApplyParams} className="p-5 overflow-y-auto space-y-4 text-xs">
                
                {/* Parameter 1: Motivation Amount */}
                <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Coins className="w-4 h-4 text-emerald-600" />
                      <span>1) Сума мотивації на ТТ (грн)</span>
                    </label>
                    <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                      за замовчуванням: 1500 грн
                    </span>
                  </div>

                  <div className="relative mt-1">
                    <input
                      type="number"
                      min="100"
                      step="50"
                      required
                      value={formAmount}
                      onChange={(e) => setFormAmount(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 font-mono"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      грн / ТТ
                    </span>
                  </div>

                  {/* Quick pills */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {[1000, 1500, 2000, 2500, 3000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setFormAmount(val)}
                        className={`px-2.5 py-1 text-2xs rounded-lg font-semibold border transition-all cursor-pointer ${
                          formAmount === val
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {val} ₴ {val === 1500 && '★'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Parameter 2: Audit count */}
                <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-blue-600" />
                      <span>2) Кількість аудитів ТТ (мінімум за місяць)</span>
                    </label>
                    <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                      за замовчуванням: 1
                    </span>
                  </div>

                  <div className="relative mt-1">
                    <input
                      type="number"
                      min="1"
                      max="10"
                      step="1"
                      required
                      value={formAudits}
                      onChange={(e) => setFormAudits(Math.max(1, Math.floor(Number(e.target.value))))}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 font-mono"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      перевірка(ок)
                    </span>
                  </div>

                  {/* Quick pills */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {[
                      { val: 1, label: '1 перевірка ★' },
                      { val: 2, label: '2 перевірки' },
                      { val: 3, label: '3 перевірки' },
                    ].map((item) => (
                      <button
                        key={item.val}
                        type="button"
                        onClick={() => setFormAudits(item.val)}
                        className={`px-2.5 py-1 text-2xs rounded-lg font-semibold border transition-all cursor-pointer ${
                          formAudits === item.val
                            ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Parameter 3: Threshold Percentage */}
                <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>3) Середній бал аудиту для мотивації (%)</span>
                    </label>
                    <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      за замовчуванням: 95%
                    </span>
                  </div>

                  <div className="relative mt-1">
                    <input
                      type="number"
                      min="50"
                      max="100"
                      step="0.5"
                      required
                      value={formPercentage}
                      onChange={(e) => setFormPercentage(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 font-mono"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      % або вище
                    </span>
                  </div>

                  {/* Quick pills */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {[90, 95, 98, 100].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setFormPercentage(val)}
                        className={`px-2.5 py-1 text-2xs rounded-lg font-semibold border transition-all cursor-pointer ${
                          formPercentage === val
                            ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        ≥{val}% {val === 95 && '★'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scenario Summary Box */}
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-2xs text-emerald-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Підсумкове правило розрахунку:</span>
                  </div>
                  <p className="leading-relaxed">
                    Магазин отримує <strong>{formAmount} грн</strong> мотивації, якщо за обраний місяць має не менше 
                    <strong> {formAudits} перевірки(ок)</strong> із середнім балом <strong>≥ {formPercentage}%</strong>.
                  </p>
                </div>

                {/* Dialog Actions */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={handleResetToDefaults}
                    className="w-full sm:w-auto px-3 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 text-xs order-2 sm:order-1"
                    title="Скинути до стандартних значень (1500 грн / 1 перевірка / 95%)"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>За замовчуванням (1500 / 1 / 95%)</span>
                  </button>

                  <div className="flex items-center gap-2 w-full sm:w-auto order-1 sm:order-2">
                    <button
                      type="button"
                      onClick={() => setIsParamsDialogOpen(false)}
                      className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                    >
                      Скасувати
                    </button>

                    <button
                      type="submit"
                      className="flex-1 sm:flex-none px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Розрахувати мотивацію</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
