import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Download,
  CheckCircle2,
  X,
  FileCode,
  ShieldCheck,
  CheckSquare,
  HelpCircle,
  Eye,
} from 'lucide-react';
import { AuditBlock } from '../types/audit';
import {
  exportChecklistToCSV,
  exportChecklistToWord,
  exportChecklistToTXT,
} from '../utils/checklistExport';

interface DownloadChecklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  blocks: AuditBlock[];
}

export const DownloadChecklistModal: React.FC<DownloadChecklistModalProps> = ({
  isOpen,
  onClose,
  blocks,
}) => {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeItemsCount = blocks.reduce((acc, b) => {
    return acc + b.items.filter((i) => i.isActive !== false).length;
  }, 0);

  const archivedItemsCount = blocks.reduce((acc, b) => {
    return acc + b.items.filter((i) => i.isActive === false).length;
  }, 0);

  const totalScore = blocks.reduce((acc, b) => {
    return (
      acc +
      b.items
        .filter((i) => i.isActive !== false)
        .reduce((s, it) => s + (Number(it.maxScore) || 0), 0)
    );
  }, 0);

  const handleDownload = (format: 'csv' | 'word' | 'txt') => {
    try {
      if (format === 'csv') {
        exportChecklistToCSV(blocks, includeArchived);
        setDownloadSuccess('Таблицю Excel (.csv) успішно завантажено!');
      } else if (format === 'word') {
        exportChecklistToWord(blocks, includeArchived);
        setDownloadSuccess('Документ Word (.doc) успішно завантажено!');
      } else if (format === 'txt') {
        exportChecklistToTXT(blocks, includeArchived);
        setDownloadSuccess('Текстовий список (.txt) успішно завантажено!');
      }
      setTimeout(() => setDownloadSuccess(null), 4000);
    } catch (err) {
      console.error('Export error:', err);
      alert('Помилка при експорті: ' + String(err));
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
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur-xs">
              <FileSpreadsheet className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm tracking-tight">Експорт чек-листа (Питання — Оцінки)</h3>
                <span className="text-2xs bg-white/20 text-white px-2 py-0.5 rounded-full font-semibold">
                  Тільки Адміністратор
                </span>
              </div>
              <p className="text-2xs text-blue-100">
                Завантаження переліку актуальних критеріїв перевірки та балів шкали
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
          {/* Summary Badges */}
          <div className="grid grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
            <div>
              <div className="text-2xs text-slate-500 font-medium">Тематичних блоків</div>
              <div className="text-base font-bold text-slate-900 font-mono">{blocks.length}</div>
            </div>
            <div>
              <div className="text-2xs text-slate-500 font-medium">Активних питань</div>
              <div className="text-base font-bold text-blue-600 font-mono">{activeItemsCount}</div>
            </div>
            <div>
              <div className="text-2xs text-slate-500 font-medium">Сума балів (шкала)</div>
              <div className="text-base font-bold text-emerald-600 font-mono">{totalScore} б.</div>
            </div>
          </div>

          {/* Archived toggle */}
          {archivedItemsCount > 0 && (
            <label className="flex items-center gap-2 text-xs text-slate-700 bg-amber-50/70 border border-amber-200/80 p-2.5 rounded-xl cursor-pointer hover:bg-amber-50">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
              />
              <span className="font-medium">
                Включати деактивовані архівні питання ({archivedItemsCount} шт.)
              </span>
            </label>
          )}

          {/* Success Banner */}
          {downloadSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs flex items-center gap-2 font-semibold animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{downloadSuccess}</span>
            </div>
          )}

          {/* Export Options Cards */}
          <div className="space-y-2.5">
            <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">
              Оберіть зручний формат завантаження:
            </div>

            {/* 1. Excel / CSV */}
            <div className="p-3.5 bg-white border border-slate-200 hover:border-emerald-300 rounded-xl flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs transition-all">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Таблиця Excel (CSV з розділювачами)
                  </div>
                  <p className="text-2xs text-slate-500 mt-0.5">
                    Колонки: № Блоку, Назва, № Питання, Формулювання, Оцінка (макс. бал), Шкала
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDownload('csv')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg shrink-0 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Завантажити .csv</span>
              </button>
            </div>

            {/* 2. Word / Print Doc */}
            <div className="p-3.5 bg-white border border-slate-200 hover:border-blue-300 rounded-xl flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs transition-all">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Документ Word (.doc / друкований стандарт)
                  </div>
                  <p className="text-2xs text-slate-500 mt-0.5">
                    Готовий фірмовий документ з таблицями для друку, затвердження та інструкцій
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDownload('word')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-lg shrink-0 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Завантажити .doc</span>
              </button>
            </div>

            {/* 3. Plain Text */}
            <div className="p-3.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs transition-all">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <FileCode className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Текстовий файл (.txt)
                  </div>
                  <p className="text-2xs text-slate-500 mt-0.5">
                    Структурований список для швидкого вставляння у чати, месенджери або листи
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDownload('txt')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg shrink-0 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Завантажити .txt</span>
              </button>
            </div>
          </div>

          {/* Quick Preview Table of First Few Questions */}
          <div className="space-y-1.5 pt-1">
            <div className="text-2xs font-semibold text-slate-500 flex items-center gap-1">
              <Eye className="w-3 h-3 text-slate-400" />
              <span>Зразок формату експорту (перші питання):</span>
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 max-h-36 overflow-y-auto">
              <table className="w-full text-left text-2xs">
                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="py-1 px-2.5">№</th>
                    <th className="py-1 px-2">Питання (критерій)</th>
                    <th className="py-1 px-2 text-center">Оцінка</th>
                    <th className="py-1 px-2 text-center">Шкала</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 bg-white">
                  {blocks.flatMap((b) => b.items).slice(0, 5).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2.5 font-bold text-slate-900">{item.number}</td>
                      <td className="py-1.5 px-2 text-slate-800 truncate max-w-[240px]">{item.text}</td>
                      <td className="py-1.5 px-2 text-center font-bold text-blue-700">{item.maxScore} б.</td>
                      <td className="py-1.5 px-2 text-center font-mono text-slate-500">
                        0..{item.maxScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Закрити
          </button>
        </div>
      </div>
    </div>
  );
};
