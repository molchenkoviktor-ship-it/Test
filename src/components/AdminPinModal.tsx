import React, { useState, useEffect, useRef } from 'react';
import { ShieldAlert, Lock, KeyRound, Eye, EyeOff, X, Check, Delete } from 'lucide-react';

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  correctPin: string;
  actionDescription?: string;
  title?: string;
  subtitle?: string;
  badgeText?: string;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  correctPin,
  actionDescription = 'Для доступу до налаштувань мережі та видалення даних',
  title = 'Вхід адміністратора',
  subtitle = 'Захист системи аудиту',
  badgeText,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pin.trim() === correctPin.trim()) {
      setError(false);
      onSuccess();
    } else {
      setError(true);
      setPin('');
      inputRef.current?.focus();
    }
  };

  const handleNumpadClick = (digit: string) => {
    setError(false);
    if (pin.length < 8) {
      const nextPin = pin + digit;
      setPin(nextPin);
      if (nextPin === correctPin) {
        setTimeout(() => onSuccess(), 150);
      }
    }
  };

  const handleBackspace = () => {
    setError(false);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="ios-glass-card w-full max-w-sm rounded-3xl overflow-hidden shadow-[0_24px_64px_-12px_rgba(15,23,42,0.18)] border border-white/85 transform transition-all"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 px-5 py-4 text-white flex items-center justify-between border-b border-white/20 backdrop-blur-2xl">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-xs shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]">
              <ShieldAlert className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-sm tracking-tight">{title}</h3>
                {badgeText && (
                  <span className="text-3xs px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 font-bold shadow-2xs">
                    {badgeText}
                  </span>
                )}
              </div>
              <p className="text-2xs text-blue-100">{subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-white/10 active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed text-center">
            {actionDescription}. Введіть захисний PIN-код:
          </p>

          {/* PIN Input with Eye Toggle */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <KeyRound className="w-4 h-4" />
              </div>
              <input
                ref={inputRef}
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                value={pin}
                onChange={(e) => {
                  setError(false);
                  setPin(e.target.value);
                }}
                placeholder="Введіть PIN..."
                className={`w-full pl-10 pr-10 py-2.5 text-center text-lg font-mono tracking-widest rounded-2xl focus:outline-hidden focus:ring-2 transition-all ${
                  error
                    ? 'border border-rose-400 bg-rose-50/70 text-rose-900 focus:ring-rose-400 shadow-[inset_0_1px_2px_rgba(244,63,94,0.1)]'
                    : 'bg-white/80 border border-white/90 text-slate-900 focus:ring-blue-500/30 focus:bg-white shadow-[inset_0_1.5px_2px_rgba(0,0,0,0.04)]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                title={showPin ? 'Приховати' : 'Показати'}
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && (
              <div className="text-center text-xs font-semibold text-rose-700 bg-rose-50/90 border border-rose-300 py-1.5 px-3 rounded-xl animate-in fade-in shadow-2xs">
                Невірний PIN-код! Спробуйте ще раз.
              </div>
            )}

            {/* Quick Touch Numpad (iOS Glass Buttons) */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleNumpadClick(digit)}
                  className="ios-glass-btn py-2.5 text-sm font-bold font-mono text-slate-800 rounded-2xl cursor-pointer active:scale-95"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  setError(false);
                }}
                className="ios-glass-btn py-2.5 text-2xs font-semibold text-slate-500 hover:text-slate-700 rounded-2xl cursor-pointer active:scale-95"
              >
                Очистити
              </button>
              <button
                type="button"
                onClick={() => handleNumpadClick('0')}
                className="ios-glass-btn py-2.5 text-sm font-bold font-mono text-slate-800 rounded-2xl cursor-pointer active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                className="ios-glass-btn py-2.5 flex items-center justify-center text-slate-600 hover:text-slate-800 rounded-2xl cursor-pointer active:scale-95"
                title="Видалити цифру"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="ios-glass-btn w-1/2 py-2.5 px-3 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-2xl cursor-pointer active:scale-95"
              >
                Скасувати
              </button>
              <button
                type="submit"
                className="ios-glass-btn-primary w-1/2 py-2.5 px-3 text-xs font-bold rounded-2xl shadow-[0_6px_20px_rgba(37,99,235,0.4)] flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>Увійти</span>
              </button>
            </div>
          </form>

          {/* Hint */}
          <div className="pt-2 border-t border-white/60 text-center">
            <span className="text-2xs text-slate-400">
              Стандартний заводський PIN: <strong className="text-slate-600 font-mono">2026</strong> (змінюється в налаштуваннях)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
