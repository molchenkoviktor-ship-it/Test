import React from 'react';
import { X, Users, ShieldCheck, Building } from 'lucide-react';
import { AuditorProfile } from '../types/audit';
import { AuditorsDirectoryTab } from './AuditorsDirectoryTab';

interface AuditorsDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditors: AuditorProfile[];
  onSaveAuditors: (auditors: AuditorProfile[]) => Promise<void> | void;
  deviceAuditor: string;
  onSetDeviceAuditor: (name: string) => void;
  isAdmin: boolean;
  onRequestAdminPin?: (onSuccess: () => void, description?: string) => void;
  isOwnerAuthorized?: boolean;
}

export const AuditorsDirectoryModal: React.FC<AuditorsDirectoryModalProps> = ({
  isOpen,
  onClose,
  auditors,
  onSaveAuditors,
  deviceAuditor,
  onSetDeviceAuditor,
  isAdmin,
  onRequestAdminPin,
  isOwnerAuthorized = false,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="ios-glass-card rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-[0_24px_70px_rgba(15,23,42,0.22),inset_0_1.5px_1px_#fff] border border-white/80 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/20 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-blue-300 shadow-inner">
              <Users className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Довідник аудиторів мережі
                </h2>
                <span className="inline-flex items-center gap-1 text-3xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  <span>Доступ адміністратора</span>
                </span>
              </div>
              <p className="text-xs text-blue-100 mt-0.5">
                Коригування, додавання або вилучення аудиторів із прив'язкою до хлібозаводів
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-white/10 active:scale-95"
            title="Закрити"
            aria-label="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-white/40">
          <AuditorsDirectoryTab
            auditors={auditors}
            onSaveAuditors={onSaveAuditors}
            deviceAuditor={deviceAuditor}
            onSetDeviceAuditor={onSetDeviceAuditor}
            isAdmin={isAdmin}
            isOwnerAuthorized={isOwnerAuthorized}
            onRequestAdminPin={onRequestAdminPin}
            isModal={true}
            onClose={onClose}
          />
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-white/60 bg-white/60 flex items-center justify-between text-2xs text-slate-500 shrink-0">
          <div className="flex items-center gap-2 font-medium text-slate-600">
            <Building className="w-3.5 h-3.5 text-blue-600" />
            <span>Всі зміни синхронізуються у хмару Firebase та оновлюються на телефонах аудиторів</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ios-glass-btn px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 rounded-2xl cursor-pointer"
          >
            Закрити
          </button>
        </div>
      </div>
    </div>
  );
};
