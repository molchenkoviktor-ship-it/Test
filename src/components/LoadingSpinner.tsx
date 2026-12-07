import React from 'react';
import { Loader2, Cloud, Database } from 'lucide-react';

interface LoadingSpinnerProps {
  isLoading: boolean;
  message?: string;
  subMessage?: string;
  isOverlay?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  isLoading,
  message = 'Синхронізація з Firebase...',
  subMessage,
  isOverlay = false,
}) => {
  if (!isLoading) return null;

  // Modal / overlay mode (used during data import or critical batch updates)
  if (isOverlay) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
        role="status"
        aria-live="polite"
      >
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 max-w-sm w-full text-center space-y-4">
          <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin" />
            <Cloud className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{message}</h3>
            {subMessage && (
              <p className="text-xs text-slate-500 mt-1">{subMessage}</p>
            )}
          </div>
          <div className="flex items-center justify-center gap-1.5 text-2xs text-blue-700 bg-blue-50 py-1.5 px-3 rounded-full font-medium border border-blue-200/60">
            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
            <span>Оновлення бази даних у реальному часі</span>
          </div>
        </div>
      </div>
    );
  }

  // Floating notification badge (non-blocking, displayed on bottom-right or top-right)
  return (
    <div
      className="fixed bottom-5 right-5 z-40 animate-in slide-in-from-bottom-3 duration-200 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div className="bg-white/95 backdrop-blur-md border border-blue-200 text-slate-800 px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-3">
        <div className="relative w-5 h-5 flex items-center justify-center shrink-0">
          <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
        </div>
        <div className="text-xs">
          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
            <span>{message}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping" />
          </div>
          {subMessage ? (
            <div className="text-2xs text-slate-500">{subMessage}</div>
          ) : (
            <div className="text-2xs text-slate-400">Firebase Firestore Cloud</div>
          )}
        </div>
      </div>
    </div>
  );
};
