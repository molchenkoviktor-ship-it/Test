import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Store,
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  MapPin,
  Building,
  Filter,
  Hash,
  Check,
  Building2,
  AlertTriangle,
  Navigation,
  Crosshair,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import {
  StoreDirectoryItem,
  FACTORIES,
  extractCityFromStore,
  parseStoreAddress,
  getMergedStores,
  getStandardStoreId,
} from '../data/storesDirectory';
import { ALL_DIRECTORY_STORES } from '../data/storesList';
import {
  getGoogleMapsUrl,
  formatCoordinates,
  getCurrentCoordinates,
  isGeolocationSupported,
} from '../utils/geolocation';

interface StoresDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  customStores: StoreDirectoryItem[];
  onSaveStore: (store: StoreDirectoryItem) => Promise<void> | void;
  onDeleteCustomStore: (storeId: string) => Promise<void> | void;
  isAdmin: boolean;
  onRequestAdminPin?: (onSuccess: () => void, description?: string) => void;
  initialStoreToEdit?: StoreDirectoryItem | null;
  onStoreUpdated?: (updatedStore: StoreDirectoryItem) => void;
}

export const StoresDirectoryModal: React.FC<StoresDirectoryModalProps> = ({
  isOpen,
  onClose,
  customStores,
  onSaveStore,
  onDeleteCustomStore,
  isAdmin,
  onRequestAdminPin,
  initialStoreToEdit,
  onStoreUpdated,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFactory, setSelectedFactory] = useState<string>('all');
  const [numberFilter, setNumberFilter] = useState<'all' | 'without_number' | 'with_number'>('all');
  
  // Edit state
  const [editingStore, setEditingStore] = useState<StoreDirectoryItem | null>(null);
  const [editStoreNumber, setEditStoreNumber] = useState('');
  const [editStoreName, setEditStoreName] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editFactory, setEditFactory] = useState('');
  const [editLatitude, setEditLatitude] = useState<number | undefined>(undefined);
  const [editLongitude, setEditLongitude] = useState<number | undefined>(undefined);
  const [isGpsLocating, setIsGpsLocating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Add new store state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newFactory, setNewFactory] = useState(FACTORIES[0]);
  const [newCustomFactory, setNewCustomFactory] = useState('');
  const [newStoreNumber, setNewStoreNumber] = useState('');
  const [newStoreName, setNewStoreName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newAddress, setNewAddress] = useState('');

  // Combined merged stores
  const mergedStores = useMemo(() => {
    return getMergedStores(ALL_DIRECTORY_STORES, customStores);
  }, [customStores]);

  // Statistics
  const stats = useMemo(() => {
    const total = mergedStores.length;
    const withNum = mergedStores.filter((s) => Boolean(s.storeNumber && s.storeNumber.trim())).length;
    const withoutNum = total - withNum;
    return { total, withNum, withoutNum };
  }, [mergedStores]);

  // Filtered stores
  const filteredStores = useMemo(() => {
    return mergedStores.filter((s) => {
      // Factory filter
      if (selectedFactory !== 'all' && s.factory !== selectedFactory) {
        return false;
      }

      // Number filter
      const hasNum = Boolean(s.storeNumber && s.storeNumber.trim());
      if (numberFilter === 'without_number' && hasNum) return false;
      if (numberFilter === 'with_number' && !hasNum) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const inName = (s.storeName || '').toLowerCase().includes(q);
        const inNum = (s.storeNumber || '').toLowerCase().includes(q);
        const inCity = (s.city || '').toLowerCase().includes(q);
        const inAddr = (s.address || '').toLowerCase().includes(q);
        const inFactory = (s.factory || '').toLowerCase().includes(q);
        return inName || inNum || inCity || inAddr || inFactory;
      }

      return true;
    });
  }, [mergedStores, selectedFactory, numberFilter, searchQuery]);

  const handleStartEdit = (store: StoreDirectoryItem) => {
    if (!isAdmin && onRequestAdminPin) {
      onRequestAdminPin(() => {
        setupEditForm(store);
      }, 'Для редагування довідника ТТ та проставлення номерів потрібні права адміністратора');
      return;
    }
    setupEditForm(store);
  };

  const setupEditForm = (store: StoreDirectoryItem) => {
    setEditingStore(store);
    setEditStoreNumber(store.storeNumber || '');
    setEditStoreName(store.storeName);
    setEditCity(store.city || '');
    setEditAddress(store.address || store.storeName);
    setEditFactory(store.factory);
    setEditLatitude(store.latitude);
    setEditLongitude(store.longitude);
    setSuccessNotice(null);
  };

  const handleGetDeviceLocation = async () => {
    if (!isGeolocationSupported()) return;
    setIsGpsLocating(true);
    try {
      const coords = await getCurrentCoordinates({ enableHighAccuracy: true });
      setEditLatitude(coords.latitude);
      setEditLongitude(coords.longitude);
    } catch (err) {
      console.warn('GPS location failed in store modal:', err);
    } finally {
      setIsGpsLocating(false);
    }
  };

  useEffect(() => {
    if (isOpen && initialStoreToEdit) {
      setupEditForm(initialStoreToEdit);
    }
  }, [isOpen, initialStoreToEdit]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStore) return;

    setIsSaving(true);
    try {
      const cleanNumber = editStoreNumber.trim() === 'ТТ' || editStoreNumber.trim() === 'ТТ №' ? '' : editStoreNumber.trim();
      const updatedStore: StoreDirectoryItem = {
        ...editingStore,
        factory: editFactory,
        storeName: editStoreName.trim(),
        storeNumber: cleanNumber,
        city: editCity.trim(),
        address: editAddress.trim(),
        latitude: typeof editLatitude === 'number' ? editLatitude : undefined,
        longitude: typeof editLongitude === 'number' ? editLongitude : undefined,
        gpsUpdatedAt: typeof editLatitude === 'number' ? new Date().toISOString() : undefined,
        isCustom: true,
        updatedAt: new Date().toISOString(),
      };

      await onSaveStore(updatedStore);
      if (onStoreUpdated) {
        onStoreUpdated(updatedStore);
      }
      setSuccessNotice(`Торгову точку «${updatedStore.storeName}» успішно оновлено!`);
      setEditingStore(null);
      setTimeout(() => setSuccessNotice(null), 4000);
    } catch (err) {
      console.error('Failed to save store edit:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddNewStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim() && !newStoreNumber.trim()) return;

    if (!isAdmin && onRequestAdminPin) {
      onRequestAdminPin(() => {
        executeAddNewStore();
      }, 'Для додавання нової ТТ у довідник мережі потрібні права адміністратора');
      return;
    }

    await executeAddNewStore();
  };

  const executeAddNewStore = async () => {
    const finalFactory = newFactory === 'Інший завод' ? newCustomFactory.trim() || 'Інший завод' : newFactory;
    const finalName = newStoreName.trim() || `${newStoreNumber.trim()} ${newCity.trim()}`;
    const cleanNumber = newStoreNumber.trim() === 'ТТ' || newStoreNumber.trim() === 'ТТ №' ? '' : newStoreNumber.trim();

    const newStore: StoreDirectoryItem = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      factory: finalFactory,
      storeName: finalName,
      storeNumber: cleanNumber,
      city: newCity.trim(),
      address: newAddress.trim() || finalName,
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };

    setIsSaving(true);
    try {
      await onSaveStore(newStore);
      setSuccessNotice(`Нову ТТ «${finalName}» успішно додано до довідника!`);
      setIsAddOpen(false);
      setNewStoreNumber('');
      setNewStoreName('');
      setNewCity('');
      setNewAddress('');
      setTimeout(() => setSuccessNotice(null), 4000);
    } catch (err) {
      console.error('Failed to add new store:', err);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="ios-glass-card rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-[0_24px_70px_rgba(15,23,42,0.22),inset_0_1.5px_1px_#fff] border border-white/80 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/20 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-blue-300 shadow-inner">
              <Store className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Довідник Торгових Точок (ТТ) мережі
                </h2>
                <span className="inline-flex items-center gap-1 text-3xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  <span>Режим адміністратора</span>
                </span>
              </div>
              <p className="text-xs text-blue-100 mt-0.5">
                Коригування номерів, міст, адрес та додавання нових ТТ для автоматичного підтягування в чек-листи
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-white/10 active:scale-95"
            title="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Success notification banner */}
        {successNotice && (
          <div className="px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successNotice}</span>
          </div>
        )}

        {/* Stats & Filter Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/70 space-y-3 shrink-0">
          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 text-xs">
            <button
              type="button"
              onClick={() => setNumberFilter('all')}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                numberFilter === 'all'
                  ? 'bg-white border-blue-500 shadow-xs ring-2 ring-blue-500/20'
                  : 'bg-white/80 border-slate-200 hover:bg-white'
              }`}
            >
              <div className="text-2xs text-slate-500 font-medium">Всього в базі</div>
              <div className="text-sm sm:text-base font-bold text-slate-900 font-mono">
                {stats.total} ТТ
              </div>
            </button>

            <button
              type="button"
              onClick={() => setNumberFilter('with_number')}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                numberFilter === 'with_number'
                  ? 'bg-emerald-50/90 border-emerald-500 shadow-xs ring-2 ring-emerald-500/20'
                  : 'bg-white/80 border-slate-200 hover:bg-white'
              }`}
            >
              <div className="text-2xs text-emerald-700 font-medium">З проставленим номером</div>
              <div className="text-sm sm:text-base font-bold text-emerald-800 font-mono">
                {stats.withNum} ТТ
              </div>
            </button>

            <button
              type="button"
              onClick={() => setNumberFilter('without_number')}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                numberFilter === 'without_number'
                  ? 'bg-amber-50/90 border-amber-500 shadow-xs ring-2 ring-amber-500/20'
                  : 'bg-white/80 border-slate-200 hover:bg-white'
              }`}
            >
              <div className="text-2xs text-amber-700 font-medium flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                <span>Потребують номерів</span>
              </div>
              <div className="text-sm sm:text-base font-bold text-amber-900 font-mono">
                {stats.withoutNum} ТТ
              </div>
            </button>
          </div>

          {/* Search and Factory Select */}
          <div className="flex flex-col sm:flex-row items-center gap-2.5">
            {/* Search */}
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Пошук за номером, назвою, містом чи вулицею..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Factory Selector */}
            <div className="w-full sm:w-64">
              <select
                value={selectedFactory}
                onChange={(e) => setSelectedFactory(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              >
                <option value="all">Усі підприємства / заводи</option>
                {FACTORIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Add New Store Toggle */}
            <button
              type="button"
              onClick={() => setIsAddOpen((prev) => !prev)}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>+ Додати нову ТТ</span>
            </button>
          </div>
        </div>

        {/* Add New Store Drawer / Form */}
        {isAddOpen && (
          <div className="p-4 sm:p-5 bg-blue-50/60 border-b border-blue-200 animate-in fade-in duration-150 shrink-0">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-blue-200/60">
              <h3 className="text-xs sm:text-sm font-bold text-blue-950 flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                <span>Додати нову торгову точку до довідника мережі</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddNewStore} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Завод / Підприємство *</label>
                  <select
                    value={newFactory}
                    onChange={(e) => setNewFactory(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  >
                    {FACTORIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                    <option value="Інший завод">+ Інший завод</option>
                  </select>
                  {newFactory === 'Інший завод' && (
                    <input
                      type="text"
                      value={newCustomFactory}
                      onChange={(e) => setNewCustomFactory(e.target.value)}
                      placeholder="Введіть назву заводу..."
                      className="mt-1.5 w-full px-3 py-1.5 bg-white border border-blue-300 rounded-lg"
                    />
                  )}
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    № Торгової Точки
                    <span className="text-3xs text-blue-600 ml-1 font-normal">(напр. Кіоск №7 або ФМ №12)</span>
                  </label>
                  <input
                    type="text"
                    value={newStoreNumber}
                    onChange={(e) => setNewStoreNumber(e.target.value)}
                    placeholder="Кіоск №85 / Магазин №3"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Місто / Населений пункт</label>
                  <input
                    type="text"
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="Київ / Бердичів / Луцьк"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Повна адреса</label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="вул. Шевченка, 12"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block font-medium text-slate-700 mb-1">Повна назва / Рядок ТТ для вибору в списку *</label>
                  <input
                    type="text"
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    placeholder="наприклад: Кіоск №85 с.Нові Петрівці, вул.Соборна, 85"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Додати ТТ у довідник</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Edit Store Modal / Drawer */}
        {editingStore && (
          <div className="p-4 sm:p-5 bg-amber-50/70 border-b border-amber-200 animate-in fade-in duration-150 shrink-0">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-amber-200/60">
              <h3 className="text-xs sm:text-sm font-bold text-amber-950 flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-amber-600" />
                <span>Редагування торгової точки та проставлення номера</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingStore(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                {/* Store Number */}
                <div className="md:col-span-1">
                  <label className="block font-bold text-slate-900 mb-1 flex items-center gap-1">
                    <Hash className="w-3.5 h-3.5 text-blue-600" />
                    <span>№ Торгової Точки</span>
                  </label>
                  <input
                    type="text"
                    value={editStoreNumber}
                    onChange={(e) => setEditStoreNumber(e.target.value)}
                    placeholder="напр. Кіоск №7, ФМ №12, Цар-Хліб №1"
                    className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-slate-900 font-bold focus:ring-2 focus:ring-blue-500"
                    autoFocus
                  />
                  <span className="text-3xs text-slate-500 mt-0.5 block">
                    Тягнеться автоматично в поле аудитора
                  </span>
                </div>

                {/* City */}
                <div className="md:col-span-1">
                  <label className="block font-medium text-slate-700 mb-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    <span>Місто / Населений пункт</span>
                  </label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    placeholder="напр. Київ, Луцьк, Бердичів"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Factory */}
                <div className="md:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1 flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-slate-600" />
                    <span>Підприємство / Завод</span>
                  </label>
                  <select
                    value={editFactory}
                    onChange={(e) => setEditFactory(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  >
                    {FACTORIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                    <option value="Інший завод">Інший завод</option>
                  </select>
                </div>

                {/* Full Store Name */}
                <div className="md:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">
                    Повна назва ТТ (як відображається у списку)
                  </label>
                  <input
                    type="text"
                    value={editStoreName}
                    onChange={(e) => setEditStoreName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  />
                </div>

                {/* Full Address */}
                <div className="md:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">
                    Повна адреса (вулиця, будинок, орієнтир)
                  </label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  />
                </div>

                {/* GPS Coordinates */}
                <div className="md:col-span-4 p-3 bg-white/80 rounded-xl border border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-800 mb-0.5 flex items-center gap-1.5">
                        <Navigation className="w-3.5 h-3.5 text-blue-600" />
                        <span>GPS-координати торгової точки</span>
                      </label>
                      <div className="flex items-center gap-2 mt-1">
                        {typeof editLatitude === 'number' && typeof editLongitude === 'number' ? (
                          <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                            <span>{formatCoordinates(editLatitude, editLongitude, 6)}</span>
                            <a
                              href={getGoogleMapsUrl(editLatitude, editLongitude)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-3xs font-sans text-blue-600 hover:text-blue-800 underline flex items-center gap-0.5"
                            >
                              <ExternalLink className="w-2.5 h-2.5" />
                              <span>Карта</span>
                            </a>
                          </div>
                        ) : (
                          <span className="text-3xs text-slate-400">
                            Координати не зафіксовані (будуть записані автоматично при збереженні аудиту)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isGpsLocating}
                        onClick={handleGetDeviceLocation}
                        className="px-2.5 py-1 text-2xs font-semibold rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        {isGpsLocating ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Crosshair className="w-3 h-3" />
                        )}
                        <span>Встановити поточний GPS</span>
                      </button>

                      {typeof editLatitude === 'number' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditLatitude(undefined);
                            setEditLongitude(undefined);
                          }}
                          className="text-slate-400 hover:text-rose-600 p-1 text-2xs"
                          title="Очистити GPS"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-3xs text-slate-500">
                  Зміни миттєво зберігаються в хмарі та будуть видимі усім аудиторам на всіх телефонах та комп'ютерах.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingStore(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    Скасувати
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Зберегти зміни ТТ</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Stores Table / List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {filteredStores.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              <Store className="w-10 h-10 mx-auto text-slate-300 mb-2 stroke-1" />
              <p className="font-semibold text-slate-600">Торгових точок за вашими критеріями не знайдено</p>
              <p className="text-2xs text-slate-400 mt-1">
                Спробуйте змінити пошуковий запит або обрати інше підприємство.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredStores.map((store, idx) => {
                const hasNumber = Boolean(store.storeNumber && store.storeNumber.trim());
                return (
                  <div
                    key={store.id || `${store.factory}_${idx}`}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                      !hasNumber
                        ? 'bg-amber-50/40 border-amber-200/80 hover:bg-amber-50/80'
                        : 'bg-white border-slate-200/80 hover:border-blue-200 hover:bg-blue-50/20'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      {/* Badge row */}
                      <div className="flex flex-wrap items-center gap-2">
                        {hasNumber ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-200 font-bold text-2xs font-mono">
                            <Hash className="w-3 h-3 text-blue-600" />
                            <span>{store.storeNumber}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-semibold text-3xs">
                            <AlertTriangle className="w-2.5 h-2.5 text-amber-700" />
                            <span>Номер не проставлено</span>
                          </span>
                        )}

                        <span className="text-blue-800 font-medium text-2xs truncate max-w-xs sm:max-w-md">
                          {store.factory}
                        </span>

                        {store.isCustom && (
                          <span className="px-1.5 py-0.2 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-3xs font-semibold">
                            Відредаговано в базі
                          </span>
                        )}

                        {typeof store.latitude === 'number' && typeof store.longitude === 'number' && (
                          <a
                            href={getGoogleMapsUrl(store.latitude, store.longitude)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title={`GPS: ${store.latitude.toFixed(6)}, ${store.longitude.toFixed(6)}. Натисніть, щоб відкрити на Google Maps`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 text-3xs font-semibold shadow-2xs transition-colors"
                          >
                            <Navigation className="w-2.5 h-2.5 text-emerald-700" />
                            <span>GPS: {formatCoordinates(store.latitude, store.longitude, 4)}</span>
                          </a>
                        )}
                      </div>

                      {/* Store name */}
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">
                        {store.storeName}
                      </div>

                      {/* Details: city and address */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-slate-500">
                        {store.city && (
                          <span className="flex items-center gap-1 text-slate-700">
                            <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                            <span>м./с. {store.city}</span>
                          </span>
                        )}
                        {store.address && (
                          <span className="text-slate-600 truncate max-w-sm sm:max-w-xl">
                            {store.address}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(store)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-200 font-semibold transition-all cursor-pointer text-xs"
                        title="Редагувати торгову точку та проставити номер"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>{!hasNumber ? 'Проставити №' : 'Коригувати'}</span>
                      </button>

                      {store.isCustom && store.id && (
                        <button
                          type="button"
                          onClick={() => store.id && onDeleteCustomStore(store.id)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-all cursor-pointer"
                          title="Видалити користувацький запис ТТ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-slate-200/80 bg-slate-50 flex items-center justify-between text-2xs text-slate-500 shrink-0">
          <div>
            Показано <strong className="text-slate-800 font-mono">{filteredStores.length}</strong> з{' '}
            <strong className="text-slate-800 font-mono">{mergedStores.length}</strong> ТТ мережі
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer shadow-2xs"
          >
            Закрити довідник
          </button>
        </div>
      </div>
    </div>
  );
};
