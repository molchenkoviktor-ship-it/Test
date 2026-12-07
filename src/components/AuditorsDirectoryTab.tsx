import React, { useState, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Check,
  Edit2,
  Trash2,
  Phone,
  Mail,
  Building,
  ShieldCheck,
  Sparkles,
  X,
  Save,
  CheckCircle2,
  AlertCircle,
  Pin,
  Lock,
} from 'lucide-react';
import { AuditorProfile } from '../types/audit';
import { FACTORIES } from '../data/storesDirectory';
import { isProtectedAuditorName } from '../utils/storage';

export function getFactoryBadge(factory?: string): { label: string; shortLabel: string; className: string } {
  if (!factory || factory === 'all') {
    return {
      label: 'Усі хлібозаводи мережі',
      shortLabel: 'Всі заводи',
      className: 'bg-slate-100 text-slate-700 border-slate-300',
    };
  }
  if (factory.includes('Перший столичний')) {
    return {
      label: 'ТОВ «Перший столичний хлібозавод»',
      shortLabel: '1-й Столичний ХЗ',
      className: 'bg-blue-50 text-blue-800 border-blue-200 font-semibold',
    };
  }
  if (factory.includes('Івано-Франківськ')) {
    return {
      label: 'ТДВ «Івано-Франківський хлібокомбінат»',
      shortLabel: 'Івано-Франківський ХК',
      className: 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold',
    };
  }
  if (factory.includes('БЕРДИЧІВ') || factory.includes('Бердичів')) {
    return {
      label: 'ТОВ «БЕРДИЧІВСЬКИЙ ХЛІБОЗАВОД»',
      shortLabel: 'Бердичівський ХЗ',
      className: 'bg-amber-50 text-amber-900 border-amber-300 font-semibold',
    };
  }
  if (factory.includes('ТЕРЕМНО') || factory.includes('Теремно')) {
    return {
      label: 'ПрАТ «ТЕРЕМНО ХЛІБ»',
      shortLabel: 'Теремно Хліб',
      className: 'bg-purple-50 text-purple-800 border-purple-200 font-semibold',
    };
  }
  return {
    label: factory,
    shortLabel: factory,
    className: 'bg-indigo-50 text-indigo-800 border-indigo-200 font-semibold',
  };
}

interface AuditorsDirectoryTabProps {
  auditors: AuditorProfile[];
  onSaveAuditors: (auditors: AuditorProfile[]) => Promise<void> | void;
  deviceAuditor: string;
  onSetDeviceAuditor: (name: string) => void;
  adminPin?: string;
  isAdmin?: boolean;
  onRequestAdminPin?: (onSuccess: () => void, description?: string) => void;
  isOwnerAuthorized?: boolean;
  isModal?: boolean;
  onClose?: () => void;
}

export const AuditorsDirectoryTab: React.FC<AuditorsDirectoryTabProps> = ({
  auditors,
  onSaveAuditors,
  deviceAuditor,
  onSetDeviceAuditor,
  isAdmin = true,
  onRequestAdminPin,
  isOwnerAuthorized = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFactory, setSelectedFactory] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingAuditor, setEditingAuditor] = useState<AuditorProfile | null>(null);
  const [auditorToDelete, setAuditorToDelete] = useState<AuditorProfile | null>(null);

  // Form state
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('');
  const [factory, setFactory] = useState('all');
  const [isCustomFactory, setIsCustomFactory] = useState(false);
  const [customFactory, setCustomFactory] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [setAsCurrentDevice, setSetAsCurrentDevice] = useState(true);
  const [formError, setFormError] = useState('');
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setActionSuccessNotice(msg);
    setTimeout(() => setActionSuccessNotice(null), 3000);
  };

  const ensureAdminAccess = (action: () => void, description: string): boolean => {
    if (isAdmin) return true;
    if (onRequestAdminPin) {
      onRequestAdminPin(action, description);
      return false;
    }
    return false;
  };

  const handleOpenAdd = () => {
    setEditingAuditor(null);
    setFullName('');
    setRole('Аудитор якості');
    setFactory('all');
    setIsCustomFactory(false);
    setCustomFactory('');
    setPhone('');
    setEmail('');
    setSetAsCurrentDevice(true);
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (auditor: AuditorProfile) => {
    if (
      !ensureAdminAccess(
        () => handleOpenEdit(auditor),
        `Для редагування аудитора «${auditor.fullName}» потрібні права адміністратора`
      )
    ) {
      return;
    }
    setEditingAuditor(auditor);
    setFullName(auditor.fullName);
    setRole(auditor.role || '');

    const currentFactory = auditor.factory || 'all';
    const isStandard =
      currentFactory === 'all' ||
      FACTORIES.includes(currentFactory);

    if (isStandard) {
      setFactory(currentFactory);
      setIsCustomFactory(false);
      setCustomFactory('');
    } else {
      setFactory('custom');
      setIsCustomFactory(true);
      setCustomFactory(currentFactory);
    }

    setPhone(auditor.phone || '');
    setEmail(auditor.email || '');
    setSetAsCurrentDevice(deviceAuditor === auditor.fullName);
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleSaveAuditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = fullName.trim();
    if (!cleanName) {
      setFormError('Будь ласка, введіть ПІБ аудитора');
      return;
    }

    if (isProtectedAuditorName(cleanName) && !isOwnerAuthorized && !isAdmin) {
      setFormError(
        'Ім\'я «Мольченко Віктор» та «Тестовий» закріплені виключно за автором системи. Будь ласка, вкажіть ваше власне ПІБ.'
      );
      return;
    }

    const assignedFactory = isCustomFactory
      ? customFactory.trim() || 'all'
      : factory;

    if (editingAuditor) {
      // Update existing (коригування)
      const updatedList = auditors.map((a) =>
        a.id === editingAuditor.id
          ? {
              ...a,
              fullName: cleanName,
              role: role.trim() || 'Аудитор',
              factory: assignedFactory,
              phone: phone.trim(),
              email: email.trim(),
            }
          : a
      );
      await onSaveAuditors(updatedList);
      if (setAsCurrentDevice) {
        onSetDeviceAuditor(cleanName);
      }
      showNotification(`Дані аудитора «${cleanName}» успішно оновлено`);
    } else {
      // Create new (додавання)
      const newAuditor: AuditorProfile = {
        id: `auditor_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fullName: cleanName,
        role: role.trim() || 'Аудитор якості',
        factory: assignedFactory,
        phone: phone.trim(),
        email: email.trim(),
        createdAt: new Date().toISOString(),
      };
      const updatedList = [newAuditor, ...auditors];
      await onSaveAuditors(updatedList);
      if (setAsCurrentDevice) {
        onSetDeviceAuditor(cleanName);
      }
      showNotification(`Аудитора «${cleanName}» додано до довідника`);
    }

    setIsAddModalOpen(false);
  };

  const handleDeleteClick = (auditor: AuditorProfile) => {
    if (
      !ensureAdminAccess(
        () => handleDeleteClick(auditor),
        `Для вилучення аудитора «${auditor.fullName}» потрібні права адміністратора`
      )
    ) {
      return;
    }
    setAuditorToDelete(auditor);
  };

  const confirmDeleteAuditor = async () => {
    if (!auditorToDelete) return;
    const target = auditorToDelete;
    const updatedList = auditors.filter((a) => a.id !== target.id);
    await onSaveAuditors(updatedList);

    // If currently remembered on this phone, update or clear device auditor
    if (deviceAuditor === target.fullName) {
      const fallback = updatedList.find((a) => !isProtectedAuditorName(a.fullName))?.fullName || '';
      onSetDeviceAuditor(fallback);
    }

    setAuditorToDelete(null);
    showNotification(`Аудитора «${target.fullName}» успішно видалено з довідника`);
  };

  const handleSelectAsDeviceAuditor = (name: string) => {
    if (isProtectedAuditorName(name) && !isAdmin && !isOwnerAuthorized) {
      if (onRequestAdminPin) {
        onRequestAdminPin(
          () => {
            onSetDeviceAuditor(name);
            showNotification(`📌 Аудитора «${name}» закріплено за цим пристроєм!`);
          },
          `Для входу під захищеним обліковим записом «${name}»`
        );
      }
      return;
    }
    onSetDeviceAuditor(name);
    showNotification(`📌 Аудитора «${name}» закріплено за цим пристроєм!`);
  };

  // Distinct factories across directory
  const availableFactories = useMemo(() => {
    const set = new Set<string>(FACTORIES);
    auditors.forEach((a) => {
      if (a.factory && a.factory !== 'all') {
        set.add(a.factory);
      }
    });
    return Array.from(set);
  }, [auditors]);

  // Filtered list
  const filteredAuditors = useMemo(() => {
    return auditors.filter((a) => {
      if (
        selectedFactory !== 'all' &&
        a.factory &&
        a.factory !== 'all' &&
        a.factory !== selectedFactory
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = a.fullName.toLowerCase().includes(q);
        const matchRole = (a.role || '').toLowerCase().includes(q);
        const matchPhone = (a.phone || '').toLowerCase().includes(q);
        const matchEmail = (a.email || '').toLowerCase().includes(q);
        const matchFactory = (a.factory || '').toLowerCase().includes(q);
        return matchName || matchRole || matchPhone || matchEmail || matchFactory;
      }
      return true;
    });
  }, [auditors, selectedFactory, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {actionSuccessNotice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 p-3.5 rounded-xl text-xs flex items-center justify-between gap-3 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{actionSuccessNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccessNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Banner: Device Auditor Status & Action Controls */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-blue-200 text-2xs uppercase tracking-wider font-bold">
            <Pin className="w-3.5 h-3.5 text-blue-300" />
            <span>Ідентифікація на поточному пристрої</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg font-bold text-white">
              {deviceAuditor ? deviceAuditor : 'Аудитор не закріплений'}
            </h3>
            <span className="inline-flex items-center gap-1 text-2xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span>Запам'ятовано на телефоні</span>
            </span>
            {isAdmin ? (
              <span className="inline-flex items-center gap-1 text-2xs font-semibold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30">
                <Check className="w-3 h-3 text-blue-300" />
                <span>Права адміністратора</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-2xs font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30">
                <Lock className="w-3 h-3 text-amber-300" />
                <span>Редагування захищено PIN-кодом</span>
              </span>
            )}
          </div>
          <p className="text-xs text-blue-100/80">
            Всі нові чек-листи на цьому телефоні будуть автоматично створюватися від цього імені.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => handleSelectAsDeviceAuditor('Тестовий')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              deviceAuditor === 'Тестовий'
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
            }`}
            title="Швидко закріпити тестового аудитора для перевірки програми (захищено PIN)"
          >
            {isOwnerAuthorized || isAdmin ? (
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-amber-300" />
            )}
            <span>Обрати «Тестовий» {!(isOwnerAuthorized || isAdmin) && '(🔒 PIN)'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-blue-500 hover:bg-blue-400 text-white rounded-lg shadow-xs transition-colors cursor-pointer active:scale-98"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Додати аудитора</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Пошук за ПІБ, хлібозаводом, посадою або контактами..."
            className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-800"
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

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
            <Building className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <select
              value={selectedFactory}
              onChange={(e) => setSelectedFactory(e.target.value)}
              className="text-xs bg-transparent border-none text-slate-700 font-medium focus:ring-0 focus:outline-hidden cursor-pointer"
            >
              <option value="all">Усі хлібозаводи ({auditors.length})</option>
              {availableFactories.map((f) => {
                const count = auditors.filter((a) => a.factory === f).length;
                const badge = getFactoryBadge(f);
                return (
                  <option key={f} value={f}>
                    {badge.shortLabel} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          <span className="text-2xs text-slate-500 font-mono shrink-0 px-2 py-1 bg-slate-100 rounded-md">
            Знайдено: {filteredAuditors.length}
          </span>
        </div>
      </div>

      {/* Auditors List Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-2xs">
                <th className="py-3 px-4">ПІБ Аудитора</th>
                <th className="py-3 px-4">Посада</th>
                <th className="py-3 px-4">Прив'язка до хлібозаводу</th>
                <th className="py-3 px-4">Контакти</th>
                <th className="py-3 px-4 text-center">Статус на пристрої</th>
                <th className="py-3 px-4 text-right">Дії (Адмін)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAuditors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-medium">Аудиторів не знайдено</p>
                    <p className="text-2xs text-slate-400 mt-1">
                      Спробуйте змінити пошук або додайте нового аудитора
                    </p>
                  </td>
                </tr>
              ) : (
                filteredAuditors.map((auditor, idx) => {
                  const isCurrent = deviceAuditor === auditor.fullName;
                  const isTestAuditor = auditor.fullName.toLowerCase().includes('тестов');
                  const factoryBadge = getFactoryBadge(auditor.factory);

                  return (
                    <tr
                      key={`${auditor.id}-${idx}`}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isCurrent ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-2xs shrink-0 ${
                              isTestAuditor
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : isCurrent
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {auditor.fullName.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900">{auditor.fullName}</span>
                              {isProtectedAuditorName(auditor.fullName) && (
                                <span className="inline-flex items-center gap-0.5 text-3xs font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                  <Lock className="w-2.5 h-2.5 text-amber-700" />
                                  <span>Захищено PIN (Власник)</span>
                                </span>
                              )}
                            </div>
                            <span className="text-3xs text-slate-400 font-mono block">
                              ID: {auditor.id.slice(0, 12)}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-700">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-2xs font-medium">
                          {auditor.role || 'Аудитор якості'}
                        </span>
                      </td>

                      {/* Прив'язка до заводу */}
                      <td className="py-3 px-4 text-slate-600">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-2xs border ${factoryBadge.className}`}
                        >
                          <Building className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          <span className="truncate max-w-[210px]" title={factoryBadge.label}>
                            {factoryBadge.label}
                          </span>
                        </span>
                      </td>

                      <td className="py-3 px-4 text-slate-600 space-y-0.5">
                        {auditor.phone ? (
                          <div className="flex items-center gap-1 text-2xs">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{auditor.phone}</span>
                          </div>
                        ) : null}
                        {auditor.email ? (
                          <div className="flex items-center gap-1 text-2xs text-slate-500">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{auditor.email}</span>
                          </div>
                        ) : null}
                        {!auditor.phone && !auditor.email && (
                          <span className="text-slate-400 text-2xs">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center">
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1 text-2xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-2.5 py-1 rounded-full shadow-2xs">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Закріплено за мною</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSelectAsDeviceAuditor(auditor.fullName)}
                            className="inline-flex items-center gap-1 text-2xs font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                            title="Закріпити цього аудитора як основного для цього пристрою"
                          >
                            <Pin className="w-3 h-3 text-blue-600" />
                            <span>Закріпити за мною</span>
                          </button>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(auditor)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-2xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors cursor-pointer"
                            title="Коригувати дані та прив'язку до заводу"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Коригувати</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(auditor)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                            title={`Вилучити аудитора «${auditor.fullName}»`}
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
          </table>
        </div>
      </div>

      {/* Add / Edit Auditor Modal (Коригування та додавання) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingAuditor ? 'Коригування аудитора' : 'Новий аудитор у довіднику'}
                  </h3>
                  <p className="text-2xs text-slate-500">
                    Прив'язка до хлібозаводу та контактні дані
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveAuditor} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ПІБ Аудитора *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="напр. Мольченко Віктор або Тестовий"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Посада / Роль
                </label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="напр. Провідний аудитор якості"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              {/* Прив'язка до заводу */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Прив'язка до хлібозаводу *</span>
                  <span className="text-3xs text-slate-400 font-normal">
                    Оберіть завод зі списку або вкажіть власний
                  </span>
                </label>
                <select
                  value={isCustomFactory ? 'custom' : factory}
                  onChange={(e) => {
                    if (e.target.value === 'custom') {
                      setIsCustomFactory(true);
                      setFactory('custom');
                    } else {
                      setIsCustomFactory(false);
                      setFactory(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden bg-white text-xs font-medium"
                >
                  <option value="all">🌐 Усі хлібозаводи мережі (загальний доступ)</option>
                  {FACTORIES.map((f) => {
                    const badge = getFactoryBadge(f);
                    return (
                      <option key={f} value={f}>
                        🏭 {badge.label}
                      </option>
                    );
                  })}
                  <option value="custom">✏️ Інший завод (ввести назву вручну)...</option>
                </select>

                {isCustomFactory && (
                  <div className="mt-2.5 space-y-1">
                    <input
                      type="text"
                      required
                      value={customFactory}
                      onChange={(e) => setCustomFactory(e.target.value)}
                      placeholder="Введіть повну або коротку назву заводу..."
                      className="w-full px-3 py-2 border border-indigo-300 bg-indigo-50/30 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden text-xs"
                    />
                    <p className="text-3xs text-indigo-700">
                      Вкажіть точну назву заводу для прив'язки до чек-листів та звітів
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Телефон</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+380..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="auditor@..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-lg bg-blue-50/70 border border-blue-200">
                  <input
                    type="checkbox"
                    checked={setAsCurrentDevice}
                    onChange={(e) => setSetAsCurrentDevice(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-blue-900 block">
                      Закріпити за цим пристроєм
                    </span>
                    <span className="text-3xs text-blue-700">
                      Нові перевірки на цьому телефоні одразу будуть заповнюватися цим іменем
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-xs cursor-pointer active:scale-98"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingAuditor ? 'Зберегти зміни' : 'Додати до довідника'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Вилучення аудитора) */}
      {auditorToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 mb-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Вилучити аудитора?</h3>
                <p className="text-2xs text-slate-500">Вилучення з довідника мережі</p>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 mb-4 text-xs text-slate-700 space-y-1.5">
              <div>
                Ви дійсно бажаєте вилучити аудитора:
              </div>
              <div className="font-bold text-slate-900 text-sm">
                «{auditorToDelete.fullName}»
              </div>
              {auditorToDelete.role && (
                <div className="text-2xs text-slate-500">
                  Посада: {auditorToDelete.role}
                </div>
              )}
              {auditorToDelete.factory && (
                <div className="text-2xs text-slate-500">
                  Завод: {getFactoryBadge(auditorToDelete.factory).label}
                </div>
              )}
              <div className="text-3xs text-rose-600 pt-1">
                ⚠️ Аудитор перестане відображатися у випадаючих списках створення нових перевірок на всіх пристроях мережі.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAuditorToDelete(null)}
                className="px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg font-medium cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={confirmDeleteAuditor}
                className="px-4 py-2 text-xs bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-98"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Так, вилучити</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
