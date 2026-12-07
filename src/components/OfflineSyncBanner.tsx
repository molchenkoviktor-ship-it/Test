import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, CheckCircle2, AlertCircle, CloudUpload, ArrowRight } from 'lucide-react';
import {
  subscribeToSyncState,
  syncPendingAuditsNow,
  getOfflineSyncState,
} from '../utils/offlineSyncManager';
import { OfflineSyncState } from '../types/audit';

interface OfflineSyncBannerProps {
  onSyncSuccess?: (syncedCount: number) => void;
}

export const OfflineSyncBanner: React.FC<OfflineSyncBannerProps> = ({ onSyncSuccess }) => {
  const [syncState, setSyncState] = useState<OfflineSyncState>(getOfflineSyncState());
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToSyncState((state) => {
      setSyncState(state);
    });
    return unsubscribe;
  }, []);

  const handleManualSync = async () => {
    if (!syncState.isOnline) {
      setNotification({
        type: 'error',
        message: 'Інтернет наразі недоступний. Підключіться до мережі (Wi-Fi або мобільні дані), щоб передати дані.',
      });
      setTimeout(() => setNotification(null), 4000);
      return;
    }

    const res = await syncPendingAuditsNow();
    if (res.success && res.syncedCount > 0) {
      setNotification({
        type: 'success',
        message: `Успішно синхронізовано ${res.syncedCount} чек-лист(ів) з хмарною базою!`,
      });
      if (onSyncSuccess) onSyncSuccess(res.syncedCount);
      setTimeout(() => setNotification(null), 4000);
    } else if (res.errors.length > 0) {
      setNotification({
        type: 'error',
        message: res.errors[0] || 'Помилка під час синхронізації.',
      });
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // If online, not syncing, and no pending items or notifications, don't show the banner
  if (syncState.isOnline && syncState.pendingCount === 0 && !syncState.isSyncing && !notification) {
    return null;
  }

  return (
    <div className="w-full transition-all duration-300">
      {/* 1. Offline Mode Banner */}
      {!syncState.isOnline && (
        <div className="bg-amber-500 text-white px-4 py-2.5 text-xs font-medium shadow-xs flex flex-wrap items-center justify-between gap-2 border-b border-amber-600">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-full bg-amber-600 shrink-0">
              <WifiOff className="w-3.5 h-3.5" />
            </span>
            <span>
              <strong>Офлайн-режим (інтернет відсутній):</strong> Ви можете повноцінно проводити та зберігати аудити ТТ на цьому пристрої.
            </span>
          </div>
          <div className="flex items-center gap-2 text-2xs bg-amber-600/70 px-2 py-1 rounded-md">
            <span>{syncState.pendingCount > 0 ? `Очікують відправки: ${syncState.pendingCount} чек-лист(ів)` : 'Усі дані надішлються автоматично при появі зв’язку'}</span>
          </div>
        </div>
      )}

      {/* 2. Online with Pending Audits Banner */}
      {syncState.isOnline && syncState.pendingCount > 0 && (
        <div className="bg-blue-600 text-white px-4 py-2 text-xs font-medium shadow-xs flex flex-wrap items-center justify-between gap-2 border-b border-blue-700 animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-full bg-blue-700 shrink-0">
              <CloudUpload className="w-3.5 h-3.5" />
            </span>
            <span>
              <strong>Зв'язок є:</strong> На пристрої збережено <strong>{syncState.pendingCount}</strong> офлайн чек-лист(ів), які очікують передачі в центральну базу.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncState.isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-blue-700 hover:bg-blue-50 font-bold rounded-lg shadow-2xs transition-all cursor-pointer text-2xs disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncState.isSyncing ? 'animate-spin' : ''}`} />
              <span>{syncState.isSyncing ? 'Синхронізація...' : 'Синхронізувати зараз'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Sync Notification Pop-up */}
      {notification && (
        <div
          className={`px-4 py-2 text-xs font-medium text-white flex items-center justify-between gap-2 shadow-xs transition-all ${
            notification.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-white/80 hover:text-white text-2xs cursor-pointer font-bold px-1"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};
