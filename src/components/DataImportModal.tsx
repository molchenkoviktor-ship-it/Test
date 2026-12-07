import React, { useState, useMemo } from 'react';
import {
  Upload,
  FileSpreadsheet,
  Calendar,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Download,
  X,
  FileText,
  Clock,
  Sparkles,
  ArrowRight,
  Database,
  Building2,
} from 'lucide-react';
import { AuditRecord, AuditBlock } from '../types/audit';
import {
  parseImportedAudits,
  downloadSampleCSVTemplate,
  ImportParsedResult,
} from '../utils/importAudits';
import {
  PeriodType,
  getDateRangeForPeriod,
  formatDateToISO,
  UKRAINIAN_MONTHS,
} from '../utils/datePeriodUtils';

interface DataImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (importedRecords: AuditRecord[]) => Promise<void> | void;
  checklistTemplate?: AuditBlock[];
}

export const DataImportModal: React.FC<DataImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
  checklistTemplate,
}) => {
  const [activeTab, setActiveTab] = useState<'file' | 'paste'>('file');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Period filter for import (default: current month)
  const [periodType, setPeriodType] = useState<PeriodType>('current_month');
  const [customStartDate, setCustomStartDate] = useState(() => {
    const d = new Date();
    return formatDateToISO(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [customEndDate, setCustomEndDate] = useState(() => {
    const d = new Date();
    return formatDateToISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  });

  // Calculate effective date boundaries
  const activeDateRange = useMemo(() => {
    return getDateRangeForPeriod(periodType, customStartDate, customEndDate);
  }, [periodType, customStartDate, customEndDate]);

  // Parse result dynamically based on content & period
  const parseResult: ImportParsedResult = useMemo(() => {
    if (!rawText.trim()) {
      return {
        records: [],
        totalInFile: 0,
        filteredCount: 0,
        skippedCount: 0,
        errors: [],
      };
    }
    return parseImportedAudits(
      rawText,
      activeDateRange.startDate,
      activeDateRange.endDate,
      checklistTemplate
    );
  }, [rawText, activeDateRange, checklistTemplate]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setRawText(content);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleExecuteImport = async () => {
    if (parseResult.records.length === 0) return;

    try {
      setIsProcessing(true);
      await onImport(parseResult.records);
      setImportStatus(`Успішно імпортовано ${parseResult.records.length} перевірок у таблицю!`);
      setTimeout(() => {
        setImportStatus(null);
        onClose();
      }, 1800);
    } catch (err) {
      console.error('Import failed:', err);
      alert('Помилка імпорту даних: ' + String(err));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden transform transition-all flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur-xs">
              <Upload className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight">Імпорт масиву даних у таблицю</h3>
              <p className="text-2xs text-blue-100">
                Завантаження перевірок за період (за замовчуванням — поточний місяць)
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

        {/* Content body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* STEP 1: Period Selection (Default: Current Month) */}
          <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>Фільтр періоду імпорту:</span>
                <span className="text-2xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-semibold">
                  {activeDateRange.label}
                </span>
              </div>

              {/* Download Sample Template Link */}
              <button
                type="button"
                onClick={downloadSampleCSVTemplate}
                className="text-2xs text-blue-700 hover:text-blue-900 underline flex items-center gap-1 font-semibold cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Завантажити шаблон CSV</span>
              </button>
            </div>

            {/* Period preset buttons */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setPeriodType('current_month')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  periodType === 'current_month'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                📅 Поточний місяць (за замовч.)
              </button>
              <button
                type="button"
                onClick={() => setPeriodType('prev_month')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  periodType === 'prev_month'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                Минулий місяць
              </button>
              <button
                type="button"
                onClick={() => setPeriodType('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  periodType === 'all'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                Весь файл (без фільтра дат)
              </button>
              <button
                type="button"
                onClick={() => setPeriodType('custom')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  periodType === 'custom'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                Власний період...
              </button>
            </div>

            {/* Custom date range picker if custom selected */}
            {periodType === 'custom' && (
              <div className="flex items-center gap-2 pt-1">
                <div className="flex items-center gap-1 text-2xs text-slate-600">
                  <span>З:</span>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div className="flex items-center gap-1 text-2xs text-slate-600">
                  <span>По:</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: Input Method Tabs */}
          <div className="space-y-3">
            <div className="flex border-b border-slate-200 gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('file')}
                className={`pb-2 px-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'file'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Завантажити файл (.csv, .xlsx, .txt)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('paste')}
                className={`pb-2 px-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'paste'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Вставити текст із таблиці
              </button>
            </div>

            {activeTab === 'file' ? (
              <div className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-2xl p-6 text-center transition-colors bg-slate-50/50">
                <input
                  type="file"
                  id="audit-file-input"
                  accept=".csv,.tsv,.txt,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <label
                  htmlFor="audit-file-input"
                  className="cursor-pointer flex flex-col items-center justify-center space-y-2"
                >
                  <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-2xs">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-blue-700 hover:underline">
                      Оберіть CSV файл на комп'ютері
                    </span>
                    <p className="text-2xs text-slate-500 mt-0.5">
                      Підтримуються файли CSV, TSV або вивантаження з Excel
                    </p>
                  </div>
                  {fileName && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-emerald-300 text-emerald-800 rounded-lg text-xs font-medium mt-2 shadow-2xs">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Обрано файл: {fileName}</span>
                    </div>
                  )}
                </label>
              </div>
            ) : (
              <div className="space-y-1.5">
                <textarea
                  rows={5}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Вставте сюди скопійовані рядки з Excel або CSV..."
                  className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-800"
                />
                <p className="text-2xs text-slate-500">
                  Ви можете виділити дані в Excel, натиснути Ctrl+C та вставити сюди (Ctrl+V).
                </p>
              </div>
            )}
          </div>

          {/* STEP 3: Preview & Validation Stats */}
          {rawText.trim().length > 0 && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">Результат аналізу даних:</span>
                <div className="flex items-center gap-2">
                  <span className="text-2xs text-slate-500">
                    У файлі всього: <strong>{parseResult.totalInFile}</strong>
                  </span>
                  <span className="text-2xs bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full font-bold">
                    Готово до імпорту: {parseResult.filteredCount}
                  </span>
                  {parseResult.skippedCount > 0 && (
                    <span className="text-2xs bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
                      Поза періодом: {parseResult.skippedCount}
                    </span>
                  )}
                </div>
              </div>

              {parseResult.records.length > 0 ? (
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-white max-h-44 overflow-y-auto">
                  <table className="w-full text-left text-2xs">
                    <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="py-1.5 px-2">№ ТТ</th>
                        <th className="py-1.5 px-2">Дата</th>
                        <th className="py-1.5 px-2">Місто</th>
                        <th className="py-1.5 px-2">Аудитор</th>
                        <th className="py-1.5 px-2 text-right">Бал</th>
                        <th className="py-1.5 px-2 text-right">%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {parseResult.records.slice(0, 8).map((rec, idx) => (
                        <tr key={idx} className="hover:bg-blue-50/40">
                          <td className="py-1 px-2 font-bold text-slate-900">{rec.storeNumber}</td>
                          <td className="py-1 px-2 font-mono">{rec.date}</td>
                          <td className="py-1 px-2">{rec.city}</td>
                          <td className="py-1 px-2 truncate max-w-[120px]">{rec.auditorName}</td>
                          <td className="py-1 px-2 text-right font-bold">{rec.totalScore}</td>
                          <td className="py-1 px-2 text-right font-semibold text-blue-700">
                            {rec.percentage}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {parseResult.records.length > 8 && (
                    <div className="py-1 text-center text-2xs text-slate-500 bg-slate-50 border-t border-slate-100">
                      ...та ще {parseResult.records.length - 8} перевірок
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-2xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    У файлі немає записів, що відповідають обраному періоду ({activeDateRange.label}).
                    Спробуйте переключитися на <strong>«Весь файл (без фільтра дат)»</strong>.
                  </span>
                </div>
              )}
            </div>
          )}

          {importStatus && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 font-bold animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{importStatus}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Скасувати
          </button>

          <button
            type="button"
            disabled={parseResult.records.length === 0 || isProcessing}
            onClick={handleExecuteImport}
            className={`flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-xs ${
              parseResult.records.length > 0 && !isProcessing
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>
              {isProcessing
                ? 'Збереження в базу...'
                : `Імпортувати в таблицю (${parseResult.records.length} шт.)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
