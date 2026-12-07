import React, { useState } from 'react';
import { UserPlus, X, Building, Phone, Mail, ShieldAlert, Check, Sparkles } from 'lucide-react';
import { AuditorProfile } from '../types/audit';
import { FACTORIES } from '../data/storesDirectory';
import { isProtectedAuditorName } from '../utils/storage';

interface RegisterAuditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegister: (newAuditor: AuditorProfile, setAsDevice: boolean) => void;
  existingAuditors?: AuditorProfile[];
  title?: string;
  subtitle?: string;
}

export const RegisterAuditorModal: React.FC<RegisterAuditorModalProps> = ({
  isOpen,
  onClose,
  onRegister,
  existingAuditors = [],
  title = 'Внести себе в довідник аудиторів',
  subtitle = 'Створіть свій особистий профіль для проведення перевірок та формування звітів',
}) => {
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('Аудитор торговельної мережі');
  const [factory, setFactory] = useState(FACTORIES[0] || 'all');
  const [isCustomFactory, setIsCustomFactory] = useState(false);
  const [customFactory, setCustomFactory] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [setAsDeviceAuditor, setSetAsDeviceAuditor] = useState(true);
  const [selectedExistingId, setSelectedExistingId] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Filter available existing auditors that are not protected
  const nonProtectedAuditors = existingAuditors.filter(
    (a) => !isProtectedAuditorName(a.fullName)
  );

  const handleSelectExisting = () => {
    if (!selectedExistingId) return;
    const found = nonProtectedAuditors.find((a) => a.id === selectedExistingId);
    if (found) {
      onRegister(found, setAsDeviceAuditor);
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError('Будь ласка, вкажіть ваше ПІБ');
      return;
    }

    if (trimmedName.length < 3) {
      setError('ПІБ має містити щонайменше 3 символи');
      return;
    }

    // Protect Viktor's and Test identities from self-registration
    if (isProtectedAuditorName(trimmedName)) {
      setError(
        'Ім\'я «Мольченко Віктор» та «Тестовий» закріплені виключно за автором системи. Будь ласка, вкажіть ваше власне ПІБ.'
      );
      return;
    }

    const finalFactory = isCustomFactory ? customFactory.trim() || 'all' : factory;

    const newAuditor: AuditorProfile = {
      id: `auditor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fullName: trimmedName,
      role: role.trim() || 'Аудитор торговельної мережі',
      factory: finalFactory,
      phone: phone.trim(),
      email: email.trim(),
      createdAt: new Date().toISOString(),
    };

    onRegister(newAuditor, setAsDeviceAuditor);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/40 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div
        className="ios-glass-card rounded-3xl w-full max-w-lg shadow-[0_24px_64px_-12px_rgba(15,23,42,0.18)] border border-white/85 overflow-hidden animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 px-5 sm:px-6 py-4.5 text-white flex items-center justify-between border-b border-white/20 backdrop-blur-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-xs text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base tracking-tight">{title}</h3>
              <p className="text-2xs text-blue-100 max-w-sm line-clamp-1">{subtitle}</p>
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50/90 border border-rose-300 text-rose-800 text-xs flex items-center gap-2 animate-in fade-in shadow-2xs">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Notice about protected owner account */}
          <div className="p-4 rounded-2xl bg-amber-50/85 border border-amber-300/80 text-amber-950 text-xs flex items-start gap-2.5 shadow-2xs">
            <span className="text-base leading-none">🔒</span>
            <div className="leading-relaxed">
              <span className="font-bold">Акаунти «Мольченко Віктор» та «Тестовий» закріплені за автором</span>
              <p className="text-3xs text-amber-800 mt-0.5">
                Для фіксації ваших перевірок, будь ласка, внесіть своє ПІБ у довідник або оберіть себе, якщо ви вже були зареєстровані раніше.
              </p>
            </div>
          </div>

          {/* Quick pick from existing registered auditors */}
          {nonProtectedAuditors.length > 0 && (
            <div className="p-4 rounded-2xl bg-white/70 border border-white/90 shadow-[0_2px_8px_rgba(0,0,0,0.02),inset_0_1px_1px_#fff]">
              <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Ви вже є у довіднику аудиторів?</span>
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedExistingId}
                  onChange={(e) => setSelectedExistingId(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Оберіть своє ім'я зі списку --</option>
                  {nonProtectedAuditors.map((a, idx) => (
                    <option key={`${a.id}-${idx}`} value={a.id}>
                      {a.fullName} {a.role ? `(${a.role})` : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedExistingId}
                  onClick={handleSelectExisting}
                  className="px-3.5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors cursor-pointer shrink-0 shadow-2xs"
                >
                  Обрати себе
                </button>
              </div>
              <div className="mt-2 text-center text-3xs text-slate-400 font-medium">
                — або заповніть форму нижче для створення нового профілю —
              </div>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Ваше ПІБ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={fullName}
              onChange={(e) => {
                setError(null);
                setFullName(e.target.value);
              }}
              placeholder="напр. Петренко Василь Іванович"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 font-medium"
            />
            <p className="text-3xs text-slate-400 mt-1">
              Під цим іменем будуть фіксуватися всі заповнені вами акти перевірки торговельних точок
            </p>
          </div>

          {/* Factory Binding */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Прив'язка до хлібозаводу
            </label>
            <select
              value={isCustomFactory ? 'custom' : factory}
              onChange={(e) => {
                if (e.target.value === 'custom') {
                  setIsCustomFactory(true);
                } else {
                  setIsCustomFactory(false);
                  setFactory(e.target.value);
                }
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-800"
            >
              <option value="all">🌐 Усі хлібозаводи холдингу</option>
              {FACTORIES.map((f) => (
                <option key={f} value={f}>
                  🏭 {f}
                </option>
              ))}
              <option value="custom">✏️ Інший завод або підрозділ...</option>
            </select>

            {isCustomFactory && (
              <input
                type="text"
                value={customFactory}
                onChange={(e) => setCustomFactory(e.target.value)}
                placeholder="Введіть назву заводу або підрозділу"
                className="mt-2 w-full px-3 py-2 text-xs bg-white border border-blue-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              />
            )}
          </div>

          {/* Role */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Посада
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="напр. Аудитор якості, Ревізор, Керуючий ТТ"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-800"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {[
                'Аудитор торговельної мережі',
                'Інспектор контролю якості',
                'Керуючий ТТ',
                'Провідний аудитор',
              ].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className="px-2 py-0.5 text-3xs rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Phone and Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-2xs font-semibold text-slate-600 mb-1">
                Телефон (необов'язково)
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+380..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-2xs font-semibold text-slate-600 mb-1">
                Email (необов'язково)
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hlibni.com.ua"
                  className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Set as current device checkbox */}
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex items-start gap-2.5">
            <input
              id="set-device-auditor"
              type="checkbox"
              checked={setAsDeviceAuditor}
              onChange={(e) => setSetAsDeviceAuditor(e.target.checked)}
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="set-device-auditor" className="text-xs text-blue-900 cursor-pointer">
              <span className="font-bold">Закріпити цей профіль за моїм телефоном / браузером</span>
              <p className="text-3xs text-blue-700 mt-0.5">
                Всі нові чек-листи на цьому пристрої будуть автоматично створюватися від вашого імені
              </p>
            </label>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="ios-glass-btn px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-2xl cursor-pointer active:scale-95"
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="ios-glass-btn-primary flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold rounded-2xl shadow-[0_6px_20px_rgba(37,99,235,0.4)] cursor-pointer active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>Зберегти та закріпити</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
