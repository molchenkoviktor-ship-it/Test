import React, { useState, useMemo } from 'react';
import {
  X,
  MapPin,
  Search,
  Filter,
  Building,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Navigation,
  ExternalLink,
  Layers,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { AuditRecord } from '../types/audit';
import { FACTORIES, StoreDirectoryItem } from '../data/storesDirectory';
import { InteractiveMap, MapMarkerItem } from './InteractiveMap';
import { formatCoordinates, formatGpsAccuracy, getGoogleMapsUrl } from '../utils/geolocation';

interface InteractiveStoresMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  audits: AuditRecord[];
  customStores?: StoreDirectoryItem[];
  onOpenAuditDetail: (audit: AuditRecord) => void;
}

export const InteractiveStoresMapModal: React.FC<InteractiveStoresMapModalProps> = ({
  isOpen,
  onClose,
  audits,
  customStores,
  onOpenAuditDetail,
}) => {
  const [selectedFactory, setSelectedFactory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [tierFilter, setTierFilter] = useState<'all' | 'excellent' | 'good' | 'satisfactory' | 'critical'>('all');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [mobileTab, setMobileTab] = useState<'map' | 'list'>('map');
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState<boolean>(false);

  // Group audits by store to get the latest audit for each unique store
  const latestAuditsWithGps = useMemo(() => {
    // Coordinate map from customStores / store directory
    const storeCoordMap = new Map<string, { lat: number; lng: number; acc?: number }>();
    if (customStores) {
      customStores.forEach((cs) => {
        if (typeof cs.latitude === 'number' && typeof cs.longitude === 'number' && !isNaN(cs.latitude) && !isNaN(cs.longitude)) {
          if (cs.storeNumber) storeCoordMap.set(cs.storeNumber.trim().toLowerCase(), { lat: cs.latitude, lng: cs.longitude, acc: cs.gpsAccuracy });
          if (cs.storeName) storeCoordMap.set(cs.storeName.trim().toLowerCase(), { lat: cs.latitude, lng: cs.longitude, acc: cs.gpsAccuracy });
        }
      });
    }

    // Enrich audits with coordinates if store has known GPS in directory
    const enrichedAudits = audits.map((a) => {
      if (typeof a.latitude === 'number' && typeof a.longitude === 'number' && !isNaN(a.latitude) && !isNaN(a.longitude)) {
        return a;
      }
      const match =
        (a.storeNumber && storeCoordMap.get(a.storeNumber.trim().toLowerCase())) ||
        (a.storeName && storeCoordMap.get(a.storeName.trim().toLowerCase()));
      if (match) {
        return {
          ...a,
          latitude: match.lat,
          longitude: match.lng,
          gpsAccuracy: match.acc,
        };
      }
      return a;
    });

    // Filter audits that have valid GPS coordinates
    const withGps = enrichedAudits.filter(
      (a) =>
        typeof a.latitude === 'number' &&
        typeof a.longitude === 'number' &&
        !isNaN(a.latitude) &&
        !isNaN(a.longitude)
    );

    // Group by store name + factory (or storeNumber) to get the most recent audit per location
    const storeMap = new Map<string, AuditRecord>();
    withGps.forEach((a) => {
      const key = `${a.factory || ''}_${a.storeNumber || ''}_${a.storeName}`.toLowerCase();
      const existing = storeMap.get(key);
      if (!existing) {
        storeMap.set(key, a);
      } else {
        // Keep the one with newer date
        const timeA = `${a.date || ''}T${a.time || '00:00'}`;
        const timeB = `${existing.date || ''}T${existing.time || '00:00'}`;
        if (timeA > timeB) {
          storeMap.set(key, a);
        }
      }
    });

    return Array.from(storeMap.values());
  }, [audits, customStores]);

  // Filtered store audits
  const filteredAudits = useMemo(() => {
    return latestAuditsWithGps.filter((a) => {
      // Factory filter
      if (selectedFactory !== 'all' && a.factory !== selectedFactory) {
        return false;
      }

      // Tier filter
      const pct = typeof a.percentage === 'number' ? a.percentage : 100;
      if (tierFilter === 'excellent' && pct < 90) return false;
      if (tierFilter === 'good' && (pct < 80 || pct >= 90)) return false;
      if (tierFilter === 'satisfactory' && (pct < 60 || pct >= 80)) return false;
      if (tierFilter === 'critical' && pct >= 60) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const inNum = (a.storeNumber || '').toLowerCase().includes(q);
        const inName = (a.storeName || '').toLowerCase().includes(q);
        const inCity = (a.city || '').toLowerCase().includes(q);
        const inAddr = (a.address || '').toLowerCase().includes(q);
        const inAuditor = (a.auditorName || '').toLowerCase().includes(q);
        return inNum || inName || inCity || inAddr || inAuditor;
      }

      return true;
    });
  }, [latestAuditsWithGps, selectedFactory, tierFilter, searchQuery]);

  // Map markers
  const markers: MapMarkerItem[] = useMemo(() => {
    return filteredAudits.map((a) => ({
      id: a.id,
      latitude: a.latitude!,
      longitude: a.longitude!,
      accuracy: a.gpsAccuracy,
      title: a.storeName,
      storeNumber: a.storeNumber,
      factory: a.factory,
      city: a.city,
      address: a.address,
      date: a.date,
      time: a.time,
      auditorName: a.auditorName,
      score: a.totalScore,
      maxScore: a.totalMax || 100,
      percentage: a.percentage,
      status: a.status,
      onViewDetail: () => {
        onOpenAuditDetail(a);
      },
    }));
  }, [filteredAudits, onOpenAuditDetail]);

  // Summary statistics
  const stats = useMemo(() => {
    const total = filteredAudits.length;
    if (total === 0) return { total: 0, avgScore: 0, avgPct: 0, excellent: 0, critical: 0 };
    const sumScore = filteredAudits.reduce((acc, a) => acc + (a.totalScore || 0), 0);
    const sumPct = filteredAudits.reduce((acc, a) => acc + (a.percentage || 0), 0);
    const excellent = filteredAudits.filter((a) => (a.percentage || 0) >= 90).length;
    const critical = filteredAudits.filter((a) => (a.percentage || 0) < 60).length;
    return {
      total,
      avgScore: Math.round(sumScore / total),
      avgPct: Math.round(sumPct / total),
      excellent,
      critical,
    };
  }, [filteredAudits]);

  const selectedAudit = useMemo(() => {
    if (!selectedStoreId) return null;
    return filteredAudits.find((a) => a.id === selectedStoreId) || null;
  }, [filteredAudits, selectedStoreId]);

  const activeFiltersCount =
    (selectedFactory !== 'all' ? 1 : 0) +
    (tierFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const handleResetFilters = () => {
    setSelectedFactory('all');
    setTierFilter('all');
    setSearchQuery('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-0 sm:p-3 lg:p-4">
      <div className="ios-glass-card rounded-none sm:rounded-3xl w-full max-w-7xl h-full sm:h-[94vh] flex flex-col shadow-[0_24px_70px_rgba(15,23,42,0.3),inset_0_1.5px_1px_#fff] border-0 sm:border border-white/80 overflow-hidden animate-in fade-in zoom-in-95 duration-150 bg-slate-50">
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-3 border-b border-white/20 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-blue-300 shadow-inner shrink-0">
              <Navigation className="w-4 h-4 sm:w-5 sm:h-5 text-blue-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-lg font-bold text-white tracking-tight truncate">
                  Карта торгових точок
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 text-3xs font-bold uppercase tracking-wider shrink-0">
                  GPS
                </span>
              </div>
              <p className="text-3xs sm:text-2xs text-blue-200/80 mt-0.5 hidden sm:block truncate">
                Географічне розташування та оцінки торгових точок мережі за результатами аудитів
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Desktop toggle for sidebar */}
            <button
              type="button"
              onClick={() => setIsSidebarOpen((p) => !p)}
              className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white border border-white/20 transition-all cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isSidebarOpen ? 'Сховати список ТТ' : 'Показати список ТТ'}</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Закрити карту"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile View Segmented Switcher (Карта / Список ТТ) */}
        <div className="lg:hidden px-3 py-2 bg-slate-900 border-b border-white/10 shrink-0">
          <div className="flex items-center p-0.5 bg-slate-800/90 rounded-xl border border-white/15 w-full">
            <button
              type="button"
              onClick={() => setMobileTab('map')}
              className={`flex-1 py-1.5 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                mobileTab === 'map'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Карта ({markers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('list')}
              className={`flex-1 py-1.5 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                mobileTab === 'list'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Список ТТ ({filteredAudits.length})</span>
            </button>
          </div>
        </div>

        {/* Desktop Filter Toolbar */}
        <div className="hidden lg:flex p-3 sm:px-5 sm:py-3 bg-white border-b border-slate-200/80 shrink-0 flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Пошук ТТ за номером, назвою чи містом..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Factory Selector */}
            <div className="flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={selectedFactory}
                onChange={(e) => setSelectedFactory(e.target.value)}
                className="py-1.5 px-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-slate-50 focus:bg-white cursor-pointer"
              >
                <option value="all">Усі підприємства / заводи</option>
                {FACTORIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Score Tier Filter */}
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value as any)}
                className="py-1.5 px-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-slate-50 focus:bg-white cursor-pointer"
              >
                <option value="all">Усі рівні оцінок</option>
                <option value="excellent">🟢 Зразкові (≥90%)</option>
                <option value="good">🔵 Добре (80–89%)</option>
                <option value="satisfactory">🟡 Задовільно (60–79%)</option>
                <option value="critical">🔴 Критичні (&lt;60%)</option>
              </select>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-2 text-2xs">
            <span className="font-bold text-slate-800 bg-blue-50 text-blue-900 border border-blue-200 px-2.5 py-1 rounded-xl">
              На карті: <strong>{stats.total} ТТ</strong>
            </span>
            {stats.total > 0 && (
              <>
                <span className="font-semibold text-slate-600">
                  Сер. бал: <strong className="text-blue-700">{stats.avgScore}/100 ({stats.avgPct}%)</strong>
                </span>
                <span className="text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-xl">
                  Зразкових: {stats.excellent}
                </span>
                {stats.critical > 0 && (
                  <span className="text-rose-700 font-semibold bg-rose-50 border border-rose-200 px-2 py-1 rounded-xl">
                    Критичних: {stats.critical}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Mobile Filter Toolbar (Compact + Collapsible) */}
        <div className="lg:hidden p-2.5 bg-white border-b border-slate-200/80 shrink-0 space-y-2">
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Пошук ТТ чи міста..."
                className="w-full pl-7 pr-7 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Toggle Filters Button */}
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                isMobileFiltersOpen || activeFiltersCount > 0
                  ? 'bg-blue-50 border-blue-300 text-blue-700'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Фільтри</span>
              {activeFiltersCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-3xs font-bold flex items-center justify-center">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>

          {/* Collapsible Mobile Filters */}
          {isMobileFiltersOpen && (
            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 animate-in slide-in-from-top-1 duration-150">
              <div>
                <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Підприємство
                </label>
                <select
                  value={selectedFactory}
                  onChange={(e) => setSelectedFactory(e.target.value)}
                  className="w-full py-1.5 px-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-slate-50"
                >
                  <option value="all">Усі заводи</option>
                  {FACTORIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Рівень оцінки
                </label>
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value as any)}
                  className="w-full py-1.5 px-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-slate-50"
                >
                  <option value="all">Усі оцінки</option>
                  <option value="excellent">🟢 Зразкові (≥90%)</option>
                  <option value="good">🔵 Добре (80–89%)</option>
                  <option value="satisfactory">🟡 Задовільно (60–79%)</option>
                  <option value="critical">🔴 Критичні (&lt;60%)</option>
                </select>
              </div>

              {activeFiltersCount > 0 && (
                <div className="col-span-2 flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-2xs font-semibold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Скинути фільтри</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Map Area */}
          <div
            className={`flex-1 h-full w-full relative ${
              mobileTab === 'list' ? 'hidden lg:block' : 'block'
            }`}
          >
            {markers.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 z-10 p-6 text-center">
                <MapPin className="w-12 h-12 text-slate-300 mb-3" />
                <h3 className="text-sm font-bold text-slate-700">Немає точок з GPS-координатами за обраними фільтрами</h3>
                <p className="text-2xs text-slate-500 max-w-sm mt-1">
                  При збереженні нових перевірок GPS-координати визначаються автоматично і точки зʼявлятимуться на цій карті.
                </p>
              </div>
            ) : null}

            <InteractiveMap
              markers={markers}
              height="100%"
              className="w-full h-full rounded-none border-0"
              selectedMarkerId={selectedStoreId || undefined}
              onSelectMarker={(m) => {
                setSelectedStoreId(m.id);
              }}
            />

            {/* Mobile Floating Action Button: Switch to list */}
            <div className="lg:hidden absolute bottom-3 left-1/2 -translate-x-1/2 z-[420] pointer-events-auto">
              <button
                type="button"
                onClick={() => setMobileTab('list')}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/90 hover:bg-slate-900 text-white font-bold text-xs shadow-xl border border-white/20 backdrop-blur-md active:scale-95 transition-transform cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-blue-400" />
                <span>Список ТТ ({filteredAudits.length})</span>
              </button>
            </div>

            {/* Mobile Floating Selected Store Bottom Card */}
            {selectedAudit && (
              <div className="lg:hidden absolute bottom-14 inset-x-2.5 z-[430] pointer-events-auto animate-in slide-in-from-bottom-3 duration-150">
                <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-2xl p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {selectedAudit.storeNumber && (
                          <span className="font-mono font-bold text-2xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200">
                            {selectedAudit.storeNumber}
                          </span>
                        )}
                        <span className="text-3xs uppercase tracking-wider font-bold text-blue-700">
                          {selectedAudit.factory || 'ТТ'}
                        </span>
                      </div>
                      <h4 className="font-bold text-xs text-slate-900 mt-0.5 truncate">
                        {selectedAudit.storeName}
                      </h4>
                      <p className="text-3xs text-slate-500 truncate">
                        {selectedAudit.city ? `м. ${selectedAudit.city}, ` : ''}{selectedAudit.address || selectedAudit.storeName}
                      </p>
                      <div className="text-3xs text-slate-400 mt-0.5 font-mono">
                        GPS: {formatCoordinates(selectedAudit.latitude, selectedAudit.longitude, 5)}
                        {selectedAudit.gpsAccuracy ? ` (±${selectedAudit.gpsAccuracy}м)` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="text-right">
                        <span className={`inline-block font-mono font-bold text-xs px-2 py-0.5 rounded-lg border ${
                          (selectedAudit.percentage || 0) >= 90
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : (selectedAudit.percentage || 0) >= 80
                            ? 'bg-blue-100 text-blue-900 border-blue-200'
                            : (selectedAudit.percentage || 0) >= 60
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-rose-100 text-rose-900 border-rose-300'
                        }`}>
                          {selectedAudit.percentage || 0}%
                        </span>
                        <div className="text-3xs text-slate-400 font-mono text-center">
                          {selectedAudit.totalScore} б.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedStoreId(null)}
                        className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center ml-1 cursor-pointer"
                        title="Закрити"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuditDetail(selectedAudit)}
                      className="flex-1 py-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs text-center flex items-center justify-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
                    >
                      <span>Акт перевірки</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    {selectedAudit.latitude && selectedAudit.longitude && (
                      <a
                        href={getGoogleMapsUrl(selectedAudit.latitude, selectedAudit.longitude)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all"
                      >
                        <span>Маршрут</span>
                        <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar List of Stores */}
          <div
            className={`${
              mobileTab === 'list' ? 'flex w-full' : 'hidden'
            } lg:${isSidebarOpen ? 'flex' : 'hidden'} lg:w-96 border-l border-slate-200 bg-white flex-col h-full shrink-0 shadow-lg z-20`}
          >
            <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                <span>Список торгових точок ({filteredAudits.length})</span>
              </div>
              
              {/* Mobile button to switch back to map */}
              <button
                type="button"
                onClick={() => setMobileTab('map')}
                className="lg:hidden text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>На карту</span>
              </button>

              {/* Desktop close sidebar button */}
              <button
                type="button"
                onClick={() => setIsSidebarOpen(false)}
                className="hidden lg:block text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                title="Сховати список"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2 space-y-1.5">
              {filteredAudits.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Точок за запитом не знайдено
                </div>
              ) : (
                filteredAudits.map((audit) => {
                  const isSelected = selectedStoreId === audit.id;
                  const pct = audit.percentage || 0;
                  let badgeColor = 'bg-blue-100 text-blue-900 border-blue-200';
                  if (pct >= 90) badgeColor = 'bg-emerald-100 text-emerald-900 border-emerald-300';
                  else if (pct >= 80) badgeColor = 'bg-blue-100 text-blue-900 border-blue-200';
                  else if (pct >= 60) badgeColor = 'bg-amber-100 text-amber-900 border-amber-300';
                  else badgeColor = 'bg-rose-100 text-rose-900 border-rose-300';

                  return (
                    <div
                      key={audit.id}
                      onClick={() => {
                        setSelectedStoreId(audit.id);
                        setMobileTab('map');
                      }}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 border-blue-300 shadow-sm ring-2 ring-blue-400/30'
                          : 'bg-white border-slate-200/80 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {audit.storeNumber && (
                              <span className="font-mono font-bold text-2xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200">
                                {audit.storeNumber}
                              </span>
                            )}
                            <span className="font-bold text-xs text-slate-900 truncate">
                              {audit.storeName}
                            </span>
                          </div>

                          <p className="text-3xs text-slate-500 mt-1 truncate">
                            {audit.city ? `м. ${audit.city}, ` : ''}{audit.address || audit.storeName}
                          </p>

                          <div className="text-3xs text-slate-400 mt-0.5 font-mono">
                            GPS: {formatCoordinates(audit.latitude, audit.longitude, 5)}
                            {audit.gpsAccuracy ? ` (±${audit.gpsAccuracy}м)` : ''}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`inline-block font-mono font-bold text-xs px-2 py-0.5 rounded-lg border ${badgeColor}`}>
                            {pct}%
                          </span>
                          <div className="text-3xs text-slate-400 mt-0.5 font-mono">
                            {audit.totalScore} б.
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-2xs">
                        <span className="text-slate-400 text-3xs">
                          {audit.date} • {audit.auditorName}
                        </span>

                        <div className="flex items-center gap-2">
                          <span className="lg:hidden text-3xs font-semibold text-blue-600">
                            Показати на карті →
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenAuditDetail(audit);
                            }}
                            className="font-bold text-blue-600 hover:text-blue-800 flex items-center gap-0.5 cursor-pointer"
                          >
                            <span>Акт перевірки</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
