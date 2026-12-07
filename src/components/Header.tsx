import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ClipboardCheck,
  Table,
  BarChart3,
  PlusCircle,
  Download,
  Share2,
  Check,
  Settings,
  ShieldCheck,
  Lock,
  LogOut,
  QrCode,
  Loader2,
  User,
  X,
  Menu,
  ChevronRight,
  Shield,
  FileSpreadsheet,
  Users,
  UserCog,
  HardDrive,
  BookOpen,
  Store,
  TrendingDown,
  TrendingUp,
  Navigation,
  MapPin,
  Award,
  RefreshCw,
} from 'lucide-react';
import { ShareModal } from './ShareModal';
import { InstructionModal } from './InstructionModal';
import { AuditorProfile, OfflineSyncState } from '../types/audit';
import { subscribeToSyncState, getOfflineSyncState } from '../utils/offlineSyncManager';
import { isProtectedAuditorName } from '../utils/storage';

interface HeaderProps {
  activeTab: 'table' | 'form' | 'analytics' | 'settings';
  setActiveTab: (tab: 'table' | 'form' | 'analytics' | 'settings') => void;
  onNewAudit: () => void;
  onExportCSV: () => void;
  onOpenBackup?: () => void;
  onResetDemo: () => void;
  auditCount: number;
  isCloudConnected?: boolean;
  isSyncing?: boolean;
  isAdmin: boolean;
  onOpenAdminModal: (onSuccess?: () => void, description?: string) => void;
  onAdminLogout: () => void;
  deviceAuditor?: string;
  onSelectDeviceAuditor?: (name: string) => void;
  auditorsList?: AuditorProfile[];
  onOpenAuditorsModal?: () => void;
  onOpenStoresDirectory?: () => void;
  onOpenDynamicsReport?: () => void;
  onOpenStoresMap?: () => void;
  isOwnerAuthorized?: boolean;
  onDeauthorizeOwner?: () => void;
  isMainMenuOpen?: boolean;
  setIsMainMenuOpen?: (open: boolean) => void;
  testAuditsCount?: number;
  onOpenClearTestModal?: () => void;
  onOpenMotivationReport?: () => void;
  onOpenGrowthReport?: () => void;
  onOpenCoverageReport?: () => void;
  coverageProgress?: { audited: number; total: number };
  onSyncNow?: () => void;
  onOptimizeCloudPhotos?: () => void;
  isMigratingPhotos?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onNewAudit,
  onExportCSV,
  onOpenBackup,
  onResetDemo,
  auditCount,
  isCloudConnected = true,
  isSyncing = false,
  isAdmin,
  onOpenAdminModal,
  onAdminLogout,
  deviceAuditor,
  onSelectDeviceAuditor,
  auditorsList = [],
  onOpenAuditorsModal,
  onOpenStoresDirectory,
  onOpenDynamicsReport,
  onOpenStoresMap,
  isOwnerAuthorized = false,
  onDeauthorizeOwner,
  isMainMenuOpen: controlledIsMainMenuOpen,
  setIsMainMenuOpen: controlledSetIsMainMenuOpen,
  testAuditsCount = 0,
  onOpenClearTestModal,
  onOpenMotivationReport,
  onOpenGrowthReport,
  onOpenCoverageReport,
  coverageProgress,
  onSyncNow,
  onOptimizeCloudPhotos,
  isMigratingPhotos = false,
}) => {
  const [internalIsMainMenuOpen, setInternalIsMainMenuOpen] = useState(false);
  const isMainMenuOpen = controlledIsMainMenuOpen !== undefined ? controlledIsMainMenuOpen : internalIsMainMenuOpen;
  const setIsMainMenuOpen = controlledSetIsMainMenuOpen || setInternalIsMainMenuOpen;
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isInstructionModalOpen, setIsInstructionModalOpen] = useState(false);
  const [isProfilePopoverOpen, setIsProfilePopoverOpen] = useState(false);
  const [isAuditorPickerOpen, setIsAuditorPickerOpen] = useState(false);
  const [syncState, setSyncState] = useState<OfflineSyncState>(getOfflineSyncState());

  useEffect(() => {
    const unsub = subscribeToSyncState((state) => {
      setSyncState(state);
    });
    return unsub;
  }, []);

  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  const handleNavigate = (tab: 'table' | 'form' | 'analytics' | 'settings') => {
    setActiveTab(tab);
    setIsMainMenuOpen(false);
  };

  const handleNewAuditClick = () => {
    onNewAudit();
    setIsMainMenuOpen(false);
  };

  const handleSettingsClick = () => {
    setIsMainMenuOpen(false);
    if (isAdmin) {
      setActiveTab('settings');
    } else {
      onOpenAdminModal();
    }
  };

  const handleAuditorsClick = () => {
    setIsMainMenuOpen(false);
    if (isAdmin) {
      onOpenAuditorsModal?.();
    } else {
      onOpenAdminModal(
        () => onOpenAuditorsModal?.(),
        'Для редагування довідника аудиторів потрібні права адміністратора'
      );
    }
  };

  const handleStoresClick = () => {
    setIsMainMenuOpen(false);
    if (isAdmin) {
      onOpenStoresDirectory?.();
    } else {
      onOpenAdminModal(
        () => onOpenStoresDirectory?.(),
        'Для редагування довідника ТТ та проставлення номерів потрібні права адміністратора'
      );
    }
  };

  const handleBackupClick = () => {
    setIsMainMenuOpen(false);
    if (isAdmin) {
      onOpenBackup?.();
    } else {
      onOpenAdminModal();
    }
  };

  return (
    <header className="ios-glass-header sticky top-0 z-30 no-print transition-all">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 min-h-16 py-2.5">
          {/* Zone 1: Логотип + Назва програми + Статус */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-[0_4px_16px_rgba(37,99,235,0.35),inset_0_1px_1px_rgba(255,255,255,0.4)] border border-white/30 shrink-0">
              <ClipboardCheck className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow-xs" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base lg:text-lg font-bold text-slate-900 tracking-tight leading-tight truncate">
                Аудит Торгових Точок
              </div>
              {isSyncing ? (
                <div className="flex items-center gap-1.5 text-2xs text-blue-700 font-medium whitespace-nowrap">
                  <Loader2 className="w-2.5 h-2.5 animate-spin text-blue-600 shrink-0" />
                  <span className="hidden sm:inline">Синхронізація з Firebase...</span>
                  <span className="sm:hidden">Синхронізація...</span>
                </div>
              ) : !isCloudConnected || !syncState.isOnline ? (
                <div className="flex items-center gap-1.5 text-2xs text-amber-700 font-medium whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>
                  <span>Офлайн-режим</span>
                  {syncState.pendingCount > 0 && (
                    <span className="bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 rounded-full text-3xs font-bold">
                      {syncState.pendingCount} очікують
                    </span>
                  )}
                </div>
              ) : syncState.pendingCount > 0 ? (
                <div className="flex items-center gap-1.5 text-2xs text-blue-700 font-medium whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shrink-0"></span>
                  <span>{syncState.pendingCount} очікують синхронізації</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-2xs text-emerald-700 font-medium whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                  <span className="hidden sm:inline">Хмарна синхронізація онлайн</span>
                  <span className="sm:hidden">Онлайн</span>
                </div>
              )}
            </div>
          </div>

          {/* Zone 1.5: Desktop Navigation Dock (Показується тільки на великих екранах 1280px+, де достатньо місця) */}
          <nav className="hidden xl:flex items-center p-1 rounded-2xl ios-glass-dock shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('table')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'table'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <Table className="w-3.5 h-3.5 text-blue-600" />
              <span>Чек-листи</span>
              <span className="px-1.5 py-0.2 rounded-full bg-slate-200/80 text-slate-700 text-3xs font-mono font-bold">
                {auditCount}
              </span>
            </button>

            <button
              type="button"
              onClick={handleNewAuditClick}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'form'
                  ? 'ios-glass-btn-primary font-bold shadow-[0_4px_16px_rgba(37,99,235,0.4)]'
                  : 'text-blue-700 hover:text-blue-950 hover:bg-blue-50/60 font-semibold'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+ Новий</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('analytics')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Аналітика</span>
            </button>

            {onOpenDynamicsReport && (
              <button
                type="button"
                onClick={onOpenDynamicsReport}
                className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 hover:text-rose-950 hover:bg-rose-50/80 border border-rose-200/60 transition-all cursor-pointer shadow-2xs"
                title="Окремий звіт динаміки ТТ (стагнація та регрес балів)"
              >
                <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                <span>Звіт динаміки ТТ</span>
              </button>
            )}

            {onOpenStoresMap && (
              <button
                type="button"
                onClick={onOpenStoresMap}
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-700 hover:text-blue-950 hover:bg-blue-50/80 border border-blue-200/60 transition-all cursor-pointer shadow-2xs"
                title="Інтерактивна карта розташування торгових точок з GPS-координатами"
              >
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                <span>Карта ТТ</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSettingsClick}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white/95 text-blue-950 shadow-[0_4px_14px_rgba(0,0,0,0.06),inset_0_1.5px_1px_#fff] border border-white font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 border border-transparent'
              }`}
            >
              <Settings className="w-3.5 h-3.5 text-slate-700" />
              <span>Налаштування</span>
              {!isAdmin && <Lock className="w-3 h-3 text-slate-400" />}
            </button>
          </nav>

          {/* Zone 2: Кнопка «Оновити» + «Профіль аудитора» + «Головне меню» */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {onSyncNow && (
              <button
                type="button"
                onClick={onSyncNow}
                disabled={isSyncing}
                className="ios-glass-btn inline-flex items-center justify-center px-2.5 py-1.5 gap-1.5 rounded-full text-2xs font-semibold text-blue-800 border-blue-200/70 select-none cursor-pointer active:scale-95 disabled:opacity-60"
                title="Оновити зміни з Firebase (економний режим: 0 зайвих запитів при перезавантаженні)"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Оновити</span>
              </button>
            )}

            {/* Local-only Auditor Profile Switcher (ZERO Firebase presence requests) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsProfilePopoverOpen((prev) => !prev)}
                className={`ios-glass-btn inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-2xs font-semibold select-none cursor-pointer active:scale-95 ${
                  isProfilePopoverOpen
                    ? 'bg-blue-100/90 border-blue-400 text-blue-950 ring-2 ring-blue-400/30'
                    : 'text-slate-800 border-slate-300/60'
                }`}
                title="Ваш закріплений аудитор на цьому пристрої"
                aria-expanded={isProfilePopoverOpen}
              >
                <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {deviceAuditor || 'Аудитор'}
                </span>
              </button>

              {isProfilePopoverOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => {
                      setIsProfilePopoverOpen(false);
                      setIsAuditorPickerOpen(false);
                    }}
                  />

                  <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 ios-glass-card rounded-3xl p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/60">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-xl bg-blue-500/15 border border-blue-300/50 flex items-center justify-center text-blue-700 shrink-0">
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900">
                          Профіль на цьому пристрої
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfilePopoverOpen(false);
                          setIsAuditorPickerOpen(false);
                        }}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Закрити"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                      <div className="flex items-center justify-between text-2xs mb-1.5">
                        <span className="text-slate-500">Ваш закріплений аудитор:</span>
                        <div className="flex items-center gap-2">
                          {isProtectedAuditorName(deviceAuditor) && isOwnerAuthorized && onDeauthorizeOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                onDeauthorizeOwner();
                                setIsAuditorPickerOpen(false);
                              }}
                              className="text-rose-600 hover:text-rose-800 font-semibold cursor-pointer text-3xs underline"
                              title="Заблокувати персональний доступ на цьому пристрої"
                            >
                              Заблокувати
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setIsAuditorPickerOpen((prev) => !prev)}
                            className="text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
                          >
                            {isAuditorPickerOpen ? 'Згорнути' : 'Змінити'}
                          </button>
                        </div>
                      </div>
                      <div className="font-bold text-xs text-slate-900 flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 truncate">
                          <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span className="truncate">{deviceAuditor || 'Не вибрано'}</span>
                        </div>
                        {isProtectedAuditorName(deviceAuditor) && (
                          <span
                            className={`inline-flex items-center gap-1 text-3xs font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                              isOwnerAuthorized
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            <Lock className="w-2.5 h-2.5" />
                            <span>{isOwnerAuthorized ? 'Власник' : 'Захищено'}</span>
                          </span>
                        )}
                      </div>

                      {isAuditorPickerOpen && onSelectDeviceAuditor && (
                        <div className="mt-2.5 space-y-1 bg-white p-2 rounded-xl border border-slate-200 shadow-xs max-h-44 overflow-y-auto">
                          <div className="text-3xs text-slate-400 font-bold uppercase px-1 pb-1">
                            Оберіть себе зі списку аудиторів:
                          </div>
                          {auditorsList.map((auditor) => {
                            const isProtected = isProtectedAuditorName(auditor.fullName);
                            return (
                              <button
                                key={auditor.id}
                                type="button"
                                onClick={() => {
                                  onSelectDeviceAuditor(auditor.fullName);
                                  setIsAuditorPickerOpen(false);
                                }}
                                className={`w-full text-left p-1.5 rounded-lg text-xs flex items-center justify-between cursor-pointer transition-colors ${
                                  deviceAuditor === auditor.fullName
                                    ? 'bg-blue-50 text-blue-900 font-bold'
                                    : 'hover:bg-slate-100 text-slate-700'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span>{auditor.fullName}</span>
                                    {isProtected && (
                                      <span className="text-3xs font-semibold px-1 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-0.5">
                                        <Lock className="w-2.5 h-2.5 text-amber-600" />
                                        PIN
                                      </span>
                                    )}
                                  </div>
                                  {auditor.role && (
                                    <div className="text-3xs text-slate-400 font-normal">{auditor.role}</div>
                                  )}
                                </div>
                                {deviceAuditor === auditor.fullName && (
                                  <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Main Menu Toggle Button */}
            <button
              type="button"
              onClick={() => setIsMainMenuOpen(true)}
              className="ios-glass-menu-trigger flex items-center gap-2 px-4 py-2 rounded-2xl font-bold text-xs sm:text-sm cursor-pointer select-none active:scale-95"
              title="Головне меню додатку"
              aria-label="Головне меню"
            >
              <Menu className="w-4 h-4 text-white" />
              <span>Меню</span>
              {isAdmin && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-emerald-950/20 shadow-[0_0_8px_#34d399]" title="Режим адміністратора активний" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* UNIFIED MAIN MENU DRAWER (ГОЛОВНЕ МЕНЮ - iOS 27 GLASSMORPHISM)             */}
      {/* ========================================================================= */}
      {isMainMenuOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-md transition-opacity animate-in fade-in duration-200"
            onClick={() => setIsMainMenuOpen(false)}
          />

          {/* Slide-over Drawer Panel */}
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-sm sm:max-w-md ios-glass-drawer flex flex-col animate-in slide-in-from-right duration-250">
              {/* Drawer Header */}
              <div className="px-6 py-5 bg-gradient-to-r from-slate-950/95 via-slate-900/90 to-blue-950/95 text-white flex items-center justify-between border-b border-white/15 backdrop-blur-3xl shadow-[0_4px_20px_rgba(0,0,0,0.1)]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-blue-500/25 border border-blue-400/40 flex items-center justify-center text-blue-300 shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.4),0_2px_10px_rgba(37,99,235,0.3)] shrink-0">
                    <ClipboardCheck className="w-4 h-4 drop-shadow-xs" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">Головне меню</h3>
                    <p className="text-2xs text-slate-300 truncate max-w-[200px]">
                      {deviceAuditor ? `Аудитор: ${deviceAuditor}` : 'Аудит Торгових Точок'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMainMenuOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95 border border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]"
                  title="Закрити меню"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
                {/* 1. Primary Action: Нова оцінка */}
                <div>
                  <button
                    type="button"
                    onClick={handleNewAuditClick}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3.5 ios-glass-btn-primary font-bold text-sm rounded-2xl shadow-[0_10px_28px_-4px_rgba(37,99,235,0.48)] cursor-pointer active:scale-98"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>+ Нова оцінка (ввести чек-лист)</span>
                  </button>
                </div>

                {/* 2. Navigation Section */}
                <div className="space-y-2">
                  <div className="text-3xs font-bold uppercase tracking-wider text-slate-400 px-2 pb-0.5">
                    Розділи програми
                  </div>

                  <button
                    type="button"
                    onClick={() => handleNavigate('table')}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ${
                      activeTab === 'table'
                        ? 'ios-glass-menu-item-active'
                        : 'ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                        <Table className="w-4 h-4" />
                      </div>
                      <span className="text-xs sm:text-sm font-semibold">Заповнені чек-листи</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 font-mono text-2xs font-bold tabular-nums">
                      {auditCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleNavigate('analytics')}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ${
                      activeTab === 'analytics'
                        ? 'ios-glass-menu-item-active'
                        : 'ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                        <BarChart3 className="w-4 h-4" />
                      </div>
                      <span className="text-xs sm:text-sm font-semibold">Аналітика мережі</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSettingsClick}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ${
                      activeTab === 'settings'
                        ? 'ios-glass-menu-item-active'
                        : 'ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                        <Settings className="w-4 h-4" />
                      </div>
                      <span className="text-xs sm:text-sm font-semibold">Налаштування мережі та чек-листа</span>
                    </div>
                    {!isAdmin && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                    {isAdmin && <ChevronRight className="w-4 h-4 text-slate-400" />}
                  </button>

                  <button
                    type="button"
                    onClick={handleStoresClick}
                    className="w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                        <Store className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="text-xs sm:text-sm font-semibold text-slate-900">
                          Довідник Торгових Точок (ТТ)
                        </div>
                        <div className="text-3xs text-slate-500">
                          Коригування номерів, міст та адрес під адміном
                        </div>
                      </div>
                    </div>
                    {!isAdmin ? (
                      <div className="flex items-center gap-1 text-2xs font-semibold text-amber-700 bg-amber-500/10 border border-amber-300/40 px-2 py-0.5 rounded-lg shrink-0">
                        <Lock className="w-3 h-3 text-amber-600" />
                        <span>Адмін</span>
                      </div>
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleAuditorsClick}
                    className="w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                        <UserCog className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="text-xs sm:text-sm font-semibold text-slate-900">
                          Редагування довідника аудиторів
                        </div>
                        <div className="text-3xs text-slate-500">
                          Коригування, додавання або вилучення з прив'язкою до заводів
                        </div>
                      </div>
                    </div>
                    {!isAdmin ? (
                      <div className="flex items-center gap-1 text-2xs font-semibold text-amber-700 bg-amber-500/10 border border-amber-300/40 px-2 py-0.5 rounded-lg shrink-0">
                        <Lock className="w-3 h-3 text-amber-600" />
                        <span>Адмін</span>
                      </div>
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {onOpenCoverageReport && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMainMenuOpen(false);
                        onOpenCoverageReport();
                      }}
                      className="w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                          <ClipboardCheck className="w-4 h-4" />
                        </div>
                        <div className="text-left min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <span>Покриття аудитів по заводах</span>
                            {coverageProgress && coverageProgress.total > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-900 text-3xs font-mono font-bold">
                                {coverageProgress.audited}/{coverageProgress.total}
                              </span>
                            )}
                          </div>
                          <div className="text-3xs text-slate-500">
                            Скільки ТТ вже пройшли аудит, а скільки залишилось оцінити
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  )}

                  {onOpenGrowthReport && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMainMenuOpen(false);
                        onOpenGrowthReport();
                      }}
                      className="w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                          <TrendingUp className="w-4 h-4" />
                        </div>
                        <div className="text-left">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                            <span>Звіт динаміки ТТ</span>
                            <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-900 text-3xs font-bold">
                              Покращення/Ріст
                            </span>
                          </div>
                          <div className="text-3xs text-slate-500">
                            ТТ, де оцінки покращились після 1-ї або попер. перевірки
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsMainMenuOpen(false);
                      if (onOpenDynamicsReport) onOpenDynamicsReport();
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center text-rose-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                        <TrendingDown className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="text-xs sm:text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                          <span>Звіт динаміки ТТ</span>
                          <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-900 text-3xs font-bold">
                            Стагнація/Регрес
                          </span>
                        </div>
                        <div className="text-3xs text-slate-500">
                          ТТ, де бали не зросли та зауваження не виправлено
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {onOpenStoresMap && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMainMenuOpen(false);
                        onOpenStoresMap();
                      }}
                      className="w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="text-left">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                            <span>Інтерактивна карта ТТ</span>
                            <span className="px-1.5 py-0.2 rounded bg-blue-100 text-blue-900 text-3xs font-bold">
                              GPS
                            </span>
                          </div>
                          <div className="text-3xs text-slate-500">
                            Геолокація мережі торгових точок, маршрути, оцінки
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  )}

                  {onOpenMotivationReport && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMainMenuOpen(false);
                        if (isAdmin) {
                          onOpenMotivationReport();
                        } else {
                          onOpenAdminModal(
                            () => onOpenMotivationReport(),
                            'Для доступу до звіту мотивації ТТ потрібні права адміністратора'
                          );
                        }
                      }}
                      className="w-full flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer ios-glass-menu-item text-slate-700 hover:text-slate-950 font-medium"
                      title="Розрахунок мотивації ТТ (вибір параметрів: сума, к-сть перевірок, поріг)"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-600 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                          <Award className="w-4 h-4" />
                        </div>
                        <div className="text-left">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                            <span>Звіт мотивації ТТ</span>
                            <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-900 text-3xs font-bold">
                              1500 ₴
                            </span>
                          </div>
                          <div className="text-3xs text-slate-500">
                            Розрахунок премії (за замовчуванням 1500 ₴ / 1 аудит / 95%)
                          </div>
                        </div>
                      </div>
                      {!isAdmin ? (
                        <div className="flex items-center gap-1 text-2xs font-semibold text-amber-700 bg-amber-500/10 border border-amber-300/40 px-2 py-0.5 rounded-lg shrink-0">
                          <Lock className="w-3 h-3 text-amber-600" />
                          <span>Адмін</span>
                        </div>
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                  )}
                </div>

                {/* 3. Administration Menu (Меню адміна) */}
                <div className="pt-2 border-t border-white/50 space-y-2">
                  <div className="text-3xs font-bold uppercase tracking-wider text-slate-400 px-2 pb-0.5">
                    Меню адміністратора
                  </div>

                  {isAdmin ? (
                    <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-500/12 via-emerald-500/8 to-teal-500/5 border border-emerald-300/60 backdrop-blur-xl space-y-3 shadow-[0_8px_28px_rgba(16,185,129,0.1),inset_0_1.5px_1px_rgba(255,255,255,0.95)]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          <span className="text-xs font-bold text-emerald-950">
                            Адміністратор (повний доступ)
                          </span>
                        </div>
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]"></span>
                      </div>
                      <p className="text-2xs text-emerald-800 leading-relaxed">
                        Доступні редагування 100-бального шаблону, довідників ТТ, аудиторів та очищення тестових даних.
                      </p>
                      {onOpenGrowthReport && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMainMenuOpen(false);
                            onOpenGrowthReport();
                          }}
                          className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-emerald-950 ios-glass-menu-item rounded-xl transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-emerald-600" />
                            <span>Звіт по ТТ з покращенням оцінок (Ріст)</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-emerald-400" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsMainMenuOpen(false);
                          if (onOpenDynamicsReport) onOpenDynamicsReport();
                        }}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-rose-950 ios-glass-menu-item rounded-xl transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <TrendingDown className="w-4 h-4 text-rose-600" />
                          <span>Звіт по незмінних та погіршених ТТ</span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-rose-400" />
                      </button>
                      {onOpenMotivationReport && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMainMenuOpen(false);
                            onOpenMotivationReport();
                          }}
                          className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-emerald-950 ios-glass-menu-item rounded-xl transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <Award className="w-4 h-4 text-emerald-600" />
                            <span>Звіт мотивації ТТ (вибір параметрів)</span>
                          </div>
                          <span className="text-3xs bg-emerald-200/90 text-emerald-900 px-1.5 py-0.5 rounded-full font-bold font-mono">
                            1500 ₴
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleStoresClick}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-blue-950 ios-glass-menu-item rounded-xl transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Store className="w-4 h-4 text-blue-600" />
                          <span>Коригувати довідник ТТ (номери)</span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-blue-400" />
                      </button>
                      {onOpenStoresMap && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMainMenuOpen(false);
                            onOpenStoresMap();
                          }}
                          className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-blue-950 ios-glass-menu-item rounded-xl transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-blue-600" />
                            <span>Карта торгових точок (GPS)</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-blue-400" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleAuditorsClick}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-indigo-950 ios-glass-menu-item rounded-xl transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <UserCog className="w-4 h-4 text-indigo-600" />
                          <span>Редагувати довідник аудиторів (заводи)</span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-indigo-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onAdminLogout();
                          setIsMainMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-rose-800 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-300/50 rounded-xl transition-colors cursor-pointer shadow-xs active:scale-98"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Вийти з режиму адміністратора</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsMainMenuOpen(false);
                          onOpenAdminModal();
                        }}
                        className="w-full flex items-center justify-between p-3.5 rounded-2xl ios-glass-menu-item text-slate-800 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-slate-200/70 flex items-center justify-center text-slate-700 border border-white/80 shadow-[inset_0_1px_1px_#fff]">
                            <Lock className="w-4 h-4" />
                          </div>
                          <div className="text-left">
                            <div className="text-xs font-bold text-slate-900">Вхід адміністратора</div>
                            <div className="text-3xs text-slate-500">Введіть PIN-код для налаштувань мережі</div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </button>
                    </div>
                  )}
                </div>

                {/* 4. Quick Actions & Tools */}
                <div className="pt-2 border-t border-white/50 space-y-2">
                  <div className="text-3xs font-bold uppercase tracking-wider text-slate-400 px-2 pb-0.5">
                    Швидкі дії та експорт
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMainMenuOpen(false);
                      handleShare();
                    }}
                    className="w-full flex items-center gap-3 p-3 rounded-2xl ios-glass-menu-item text-slate-800 hover:text-slate-950 transition-all cursor-pointer text-xs font-semibold"
                  >
                    <div className="w-8 h-8 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-600 border border-blue-400/30 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <span>Поділитися посиланням & QR-код</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMainMenuOpen(false);
                      onExportCSV();
                    }}
                    className="w-full flex items-center gap-3 p-3 rounded-2xl ios-glass-menu-item text-slate-800 hover:text-slate-950 transition-all cursor-pointer text-xs font-semibold"
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-600 border border-emerald-400/30 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <span>Експорт усіх даних в Excel (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBackupClick}
                    className="w-full flex items-center justify-between p-3 rounded-2xl ios-glass-menu-item text-slate-800 hover:text-slate-950 transition-all cursor-pointer text-xs font-semibold"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-indigo-500/15 flex items-center justify-center text-indigo-600 border border-indigo-400/30 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                        <HardDrive className="w-4 h-4" />
                      </div>
                      <span>Бекап & Відкат (Back copy)</span>
                    </div>
                    {!isAdmin && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                  </button>

                  {onSyncNow && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMainMenuOpen(false);
                        onSyncNow();
                      }}
                      className="w-full flex items-center justify-between p-3 rounded-2xl ios-glass-menu-item text-slate-800 hover:text-slate-950 transition-all cursor-pointer text-xs font-semibold"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-600 border border-blue-400/30 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                        </div>
                        <div className="text-left">
                          <div>Синхронізувати зміни з хмари</div>
                          <div className="text-3xs font-normal text-slate-500">
                            Перевірка маніфесту (~2–3 одиниці ліміту)
                          </div>
                        </div>
                      </div>
                    </button>
                  )}

                  {onOptimizeCloudPhotos && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMainMenuOpen(false);
                        if (isAdmin) {
                          onOptimizeCloudPhotos();
                        } else {
                          onOpenAdminModal(
                            () => onOptimizeCloudPhotos(),
                            'Для оптимізації фото у хмарній базі потрібні права адміністратора'
                          );
                        }
                      }}
                      disabled={isMigratingPhotos}
                      className="w-full flex items-center justify-between p-3 rounded-2xl ios-glass-menu-item text-slate-800 hover:text-slate-950 transition-all cursor-pointer text-xs font-semibold disabled:opacity-60"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-600 border border-amber-400/30 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                          <HardDrive className="w-4 h-4" />
                        </div>
                        <div className="text-left">
                          <div>Очистити старі фото в базі Firebase</div>
                          <div className="text-3xs font-normal text-slate-500">
                            Прибрати важкі Base64-фото з хмари (економія ліміту ×100)
                          </div>
                        </div>
                      </div>
                      {!isAdmin && <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsMainMenuOpen(false);
                      setIsInstructionModalOpen(true);
                    }}
                    className="w-full flex items-center gap-3 p-3 rounded-2xl ios-glass-menu-item text-slate-800 hover:text-slate-950 transition-all cursor-pointer text-xs font-semibold"
                  >
                    <div className="w-8 h-8 rounded-xl bg-sky-500/15 flex items-center justify-center text-sky-600 border border-sky-400/30 shrink-0 shadow-[inset_0_1px_1px_#fff]">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <span>Інструкція до додатку (.txt)</span>
                  </button>
                </div>

                {/* 5. Device Auditor & Info Card */}
                {deviceAuditor && (
                  <div className="p-4 bg-gradient-to-br from-blue-500/12 via-blue-500/8 to-indigo-500/5 border border-blue-300/60 rounded-3xl text-2xs space-y-1 shadow-[0_8px_24px_rgba(37,99,235,0.08),inset_0_1.5px_1px_rgba(255,255,255,0.95)] backdrop-blur-xl">
                    <div className="font-semibold text-blue-900 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-blue-600" />
                      <span>Закріплений аудитор на цьому пристрої:</span>
                    </div>
                    <div className="font-bold text-blue-950 text-xs pl-5">
                      {deviceAuditor}
                    </div>
                  </div>
                )}
              </div>

              {/* Drawer Footer */}
              <div className="px-6 py-4 border-t border-white/60 bg-white/70 backdrop-blur-2xl flex items-center justify-between text-3xs text-slate-600">
                <span className="font-medium text-slate-800">Концерн «Хлібні Інвестиції»</span>
                <span className="font-mono text-slate-500">v1.2 (Хмарна база Firebase)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share & QR Code Modal */}
      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
      />

      {/* Instructions Modal */}
      <InstructionModal
        isOpen={isInstructionModalOpen}
        onClose={() => setIsInstructionModalOpen(false)}
      />
    </header>
  );
};



