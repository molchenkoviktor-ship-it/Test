import React, { useState } from 'react';
import {
  AlertTriangle,
  Trash2,
  Download,
  CheckCircle2,
  X,
  FileSpreadsheet,
  FileJson,
  ShieldAlert,
  Archive,
} from 'lucide-react';
import { AuditRecord } from '../types/audit';
import { exportAuditsAsCSV, exportAuditsToExcel, exportAuditsAsJSON } from '../utils/storage';

interface ClearTestAuditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  testAudits: AuditRecord[];
  onConfirmDelete: () => Promise<void> | void;
}

export const ClearTestAuditsModal: React.FC<ClearTestAuditsModalProps> = ({
  isOpen,
  onClose,
  testAudits,
  onConfirmDelete,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [backupType, setBackupType] = useState<'xlsx' | 'json' | null>(null);

  if (!isOpen) return null;

  const handleDownloadExcel = () => {
    const today = new Date().toISOString().slice(0, 10);
    exportAuditsToExcel(testAudits, `backup_test_audits_${today}.xlsx`);
    setBackupDownloaded(true);
    setBackupType('xlsx');
  };

  const handleDownloadJSON = () => {
    const today = new Date().toISOString().slice(0, 10);
    exportAuditsAsJSON(testAudits, `backup_test_audits_${today}.json`);
    setBackupDownloaded(true);
    setBackupType('json');
  };

  const handleExecuteDelete = async () => {
    try {
      setIsDeleting(true);
      await onConfirmDelete();
      onClose();
    } catch (err) {
      console.error('Failed to clear test audits:', err);
      alert('Помилка при видаленні: ' + String(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden transform transition-all flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-rose-600 to-amber-700 px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur-xs">
              <ShieldAlert className="w-5 h-5 text-amber-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm tracking-tight">Очищення тестових перевірок</h3>
                <span className="text-2xs bg-white/20 text-white px-2 py-0.5 rounded-full font-semibold">
                  Тільки Адміністратор
                </span>
              </div>
              <p className="text-2xs text-amber-100">
                Видалення початкових та демонстраційних перевірок з бази даних
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Main Warning Alert */}
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-1.5 text-rose-950">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Попередження про безповоротне видалення</span>
            </div>
            <p className="text-2xs text-rose-800 leading-relaxed">
              Ви збираєтеся видалити <strong>{testAudits.length}</strong> тестових записів із центральної хмарної бази даних.
              Після видалення ці дані зникнуть з усіх синхронізованих телефонів та планшетів.
            </p>
          </div>

          {/* Backup Offer Card (Prominent & Helpful) */}
          <div className="p-4 bg-gradient-to-br from-blue-50 to-indigo-50/70 border border-blue-200/80 rounded-xl space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Archive className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-blue-950">
                  Рекомендуємо створити резервну копію (бекап)
                </h4>
                <p className="text-2xs text-blue-800 mt-0.5 leading-relaxed">
                  Збережіть ці перевірки у файл перед очищенням. Якщо пізніше вони знадобляться для звіту, ви зможете відновити їх через меню <strong>«Імпорт даних»</strong>.
                </p>
              </div>
            </div>

            {/* Backup download buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Завантажити Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJSON}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-indigo-600" />
                <span>Завантажити JSON бекап</span>
              </button>
            </div>

            {/* Success indicator after download */}
            {backupDownloaded && (
              <div className="p-2 bg-emerald-100/90 border border-emerald-300 text-emerald-900 rounded-lg text-2xs flex items-center gap-1.5 font-semibold animate-in fade-in">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Резервну копію ({backupType?.toUpperCase()}) успішно збережено у «Завантаження»! Тепер можна безпечно очистити базу.
                </span>
              </div>
            )}
          </div>

          {/* List of audits to be deleted */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-2xs text-slate-500 font-semibold px-1">
              <span>Записи, які буде видалено ({testAudits.length}):</span>
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 max-h-36 overflow-y-auto">
              <table className="w-full text-left text-2xs">
                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="py-1 px-2.5">№ ТТ</th>
                    <th className="py-1 px-2">Місто / Адреса</th>
                    <th className="py-1 px-2">Дата</th>
                    <th className="py-1 px-2">Аудитор</th>
                    <th className="py-1 px-2 text-right">Бал</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 bg-white">
                  {testAudits.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2.5 font-bold text-slate-900">{a.storeNumber}</td>
                      <td className="py-1.5 px-2 truncate max-w-[130px]">{a.city}, {a.address}</td>
                      <td className="py-1.5 px-2 font-mono text-slate-500">{a.date}</td>
                      <td className="py-1.5 px-2 text-slate-600">{a.auditorName}</td>
                      <td className="py-1.5 px-2 text-right font-bold text-blue-700">{a.totalScore} б.</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Скасувати
          </button>

          <button
            type="button"
            disabled={isDeleting}
            onClick={handleExecuteDelete}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all cursor-pointer shadow-xs"
          >
            <Trash2 className="w-4 h-4" />
            <span>
              {isDeleting
                ? 'Видалення...'
                : backupDownloaded
                ? `Підтвердити видалення (${testAudits.length})`
                : `Видалити без бекапу (${testAudits.length})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
