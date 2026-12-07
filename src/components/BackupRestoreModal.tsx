import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  HardDrive,
  Download,
  Upload,
  RotateCcw,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  FileSpreadsheet,
  Trash2,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Database,
  History,
  Info,
  Calendar,
} from 'lucide-react';
import { AuditRecord, AuditBlock, AuditorProfile } from '../types/audit';
import { StoreDirectoryItem } from '../data/storesDirectory';
import {
  BackupSnapshot,
  BackupSettings,
  getBackupSettings,
  saveBackupSettings,
  loadBackupSnapshots,
  createBackupSnapshot,
  deleteBackupSnapshot,
  downloadBackupAsJSON,
  parseAndValidateBackupFile,
  formatBackupDate,
  AppFullBackup,
} from '../utils/backupService';
import { exportAuditsToExcel } from '../utils/excelExport';

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  audits: AuditRecord[];
  checklistTemplate: AuditBlock[];
  customStores: StoreDirectoryItem[];
  auditors: AuditorProfile[];
  onRollbackAudits: (targetAudits: AuditRecord[], mode: 'replace' | 'merge') => Promise<void>;
  onSaveChecklistTemplate?: (template: AuditBlock[]) => Promise<void> | void;
  onSaveAuditors?: (auditors: AuditorProfile[]) => Promise<void> | void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  onClose,
  audits,
  checklistTemplate,
  customStores,
  auditors,
  onRollbackAudits,
  onSaveChecklistTemplate,
  onSaveAuditors,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'snapshots' | 'settings'>('create');
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([]);
  const [settings, setSettings] = useState<BackupSettings>(getBackupSettings());
  
  // File restore state
  const [selectedFileBackup, setSelectedFileBackup] = useState<AppFullBackup | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [restoreMode, setRestoreMode] = useState<'replace' | 'merge'>('replace');
  const [restoreInProgress, setRestoreInProgress] = useState<boolean>(false);
  
  // Snapshot rollback confirmation
  const [snapshotToRollback, setSnapshotToRollback] = useState<BackupSnapshot | null>(null);
  
  // Feedback notices
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Refresh snapshots when opened or activeTab changes
  useEffect(() => {
    if (isOpen) {
      setSnapshots(loadBackupSnapshots());
      setSettings(getBackupSettings());
      setSuccessNotice(null);
      setErrorMessage(null);
      setSelectedFileBackup(null);
      setSnapshotToRollback(null);
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const showSuccess = (msg: string) => {
    setSuccessNotice(msg);
    setErrorMessage(null);
    setTimeout(() => setSuccessNotice(null), 5000);
  };

  const showError = (msg: string) => {
    setErrorMessage(msg);
    setSuccessNotice(null);
  };

  // 1. Manual Backup Now
  const handleCreateManualBackup = (downloadFile: boolean = true) => {
    try {
      const snap = createBackupSnapshot(
        'manual',
        `Ручний бекап (${audits.length} чек-листів)`,
        audits,
        checklistTemplate,
        customStores,
        auditors
      );
      setSnapshots(loadBackupSnapshots());

      if (downloadFile) {
        downloadBackupAsJSON(snap);
        showSuccess('Ручну резервну копію успішно створено та завантажено у файл .json!');
      } else {
        showSuccess('Локальну точку відновлення (Snapshot) успішно зафіксовано!');
      }
    } catch (e: any) {
      showError(`Помилка створення бекапу: ${e.message}`);
    }
  };

  // 2. Export Excel copy
  const handleExportExcel = () => {
    const today = new Date().toISOString().slice(0, 10);
    exportAuditsToExcel(audits, `back_copy_audits_${today}.xlsx`);
    showSuccess('Таблицю Excel (.xlsx) успішно збережено!');
  };

  // 3. File selection for restore
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setSelectedFileName(file.name);
      const text = await file.text();
      const result = parseAndValidateBackupFile(text);

      if (!result.valid || !result.data) {
        showError(result.error || 'Недійсний формат файлу бекапу.');
        setSelectedFileBackup(null);
        return;
      }

      setSelectedFileBackup(result.data);
      setErrorMessage(null);
    } catch (err: any) {
      showError(`Не вдалося зчитати файл: ${err.message}`);
      setSelectedFileBackup(null);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  // 4. Execute File Rollback
  const handleExecuteFileRollback = async () => {
    if (!selectedFileBackup) return;
    setRestoreInProgress(true);
    setErrorMessage(null);

    try {
      // Create safety snapshot before rollback
      createBackupSnapshot(
        'auto',
        `Авто-зліпок перед відкатом бази з файлу «${selectedFileName}»`,
        audits,
        checklistTemplate,
        customStores,
        auditors
      );

      // Perform rollback of audits
      await onRollbackAudits(selectedFileBackup.audits, restoreMode);

      // Restore checklist template if present and user confirmed
      if (selectedFileBackup.checklistTemplate && onSaveChecklistTemplate) {
        await onSaveChecklistTemplate(selectedFileBackup.checklistTemplate);
      }

      // Restore auditors if present
      if (selectedFileBackup.auditors && onSaveAuditors) {
        await onSaveAuditors(selectedFileBackup.auditors);
      }

      setSnapshots(loadBackupSnapshots());
      setSelectedFileBackup(null);
      showSuccess(
        `Базу успішно відкочено до стану з файлу «${selectedFileName}» (${selectedFileBackup.audits.length} чек-листів)!`
      );
    } catch (err: any) {
      showError(`Помилка під час відкату бази: ${err.message}`);
    } finally {
      setRestoreInProgress(false);
    }
  };

  // 5. Execute Snapshot Rollback
  const handleExecuteSnapshotRollback = async () => {
    if (!snapshotToRollback) return;
    setRestoreInProgress(true);
    setErrorMessage(null);

    try {
      // Create safety checkpoint of current state
      createBackupSnapshot(
        'auto',
        `Авто-зліпок перед відкатом до точки від ${formatBackupDate(snapshotToRollback.timestamp)}`,
        audits,
        checklistTemplate,
        customStores,
        auditors
      );

      await onRollbackAudits(snapshotToRollback.data.audits, 'replace');

      if (snapshotToRollback.data.checklistTemplate && onSaveChecklistTemplate) {
        await onSaveChecklistTemplate(snapshotToRollback.data.checklistTemplate);
      }

      if (snapshotToRollback.data.auditors && onSaveAuditors) {
        await onSaveAuditors(snapshotToRollback.data.auditors);
      }

      setSnapshots(loadBackupSnapshots());
      const label = snapshotToRollback.label;
      setSnapshotToRollback(null);
      showSuccess(`Базу успішно відкочено до точки «${label}»!`);
    } catch (err: any) {
      showError(`Помилка відкату: ${err.message}`);
    } finally {
      setRestoreInProgress(false);
    }
  };

  // 6. Delete snapshot
  const handleDeleteSnapshot = (id: string) => {
    deleteBackupSnapshot(id);
    setSnapshots(loadBackupSnapshots());
    showSuccess('Точку відновлення видалено.');
  };

  // 7. Save settings
  const handleUpdateSettings = (partial: Partial<BackupSettings>) => {
    const updated = { ...settings, ...partial };
    setSettings(updated);
    saveBackupSettings(updated);
    showSuccess('Налаштування автобекапу збережено!');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex justify-center items-start p-3 sm:p-5"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full my-4 sm:my-8 overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>Резервні копії та відкат бази (Back Copy)</span>
              </h2>
              <p className="text-xs text-slate-500">
                Збереження всіх заповнених чек-листів та відновлення попереднього стану бази
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
            title="Закрити вікно"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div className="flex items-center border-b border-slate-200 px-5 bg-white gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'create'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Створити резервну копію</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('snapshots')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'snapshots'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Точки відновлення & Відкат</span>
            {snapshots.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-3xs font-bold bg-blue-100 text-blue-800">
                {snapshots.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'settings'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Автоматичний back copy</span>
            {settings.autoBackupEnabled && (
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            )}
          </button>
        </div>

        {/* Global Notices */}
        {successNotice && (
          <div className="mx-5 mt-4 p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{successNotice}</span>
          </div>
        )}

        {errorMessage && (
          <div className="mx-5 mt-4 p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorMessage}</span>
          </div>
        )}

        {/* Tab Content */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto max-h-[70vh]">
          {/* TAB 1: CREATE BACKUP */}
          {activeTab === 'create' && (
            <div className="space-y-5">
              {/* Status Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold uppercase text-slate-500">
                    Поточний стан бази
                  </div>
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Database className="w-4 h-4 text-blue-600" />
                    <span>Заповнених чек-листів у системі:</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-xs font-mono font-bold">
                      {audits.length}
                    </span>
                  </div>
                  <div className="text-2xs text-slate-500">
                    Усі оцінки, коментарі, торгові точки та стандарти готові до резервного копіювання.
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCreateManualBackup(false)}
                    className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                    title="Створити точку відновлення в пам'яті браузера"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                    <span>Зберегти точку (Snapshot)</span>
                  </button>
                </div>
              </div>

              {/* Main Backup Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* JSON Full Backup */}
                <div className="p-5 rounded-2xl border-2 border-blue-200 bg-blue-50/50 hover:bg-blue-50 transition-colors flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                      <FileJson className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      Повний Back Copy бази (.json)
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Ідеальний формат для <strong>100% збереження та відкату</strong>. Містить усі заповнені анкети, блоки, критерії, списки магазинів та аудиторів.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCreateManualBackup(true)}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Завантажити Back Copy (.json)</span>
                  </button>
                </div>

                {/* Excel Backup */}
                <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50 transition-colors flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      Таблиця Excel (.xlsx)
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Зручна копія для відкриття в Microsoft Excel, перегляду реєстру перевірок, зведених балів та деталізації по критеріях.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Експорт в Excel (.xlsx)</span>
                  </button>
                </div>
              </div>

              {/* Quick Info Box */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-slate-800">
                    Надійність зберігання даних:
                  </div>
                  <p className="leading-relaxed">
                    Рекомендується зберігати файл <strong>.json</strong> на локальний диск комп'ютера або корпоративне сховище (Google Drive / хмару) наприкінці кожного робочого періоду або аудиторської зміни. У разі будь-яких форс-мажорів цей файл повертає базу за 1 секунду.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RESTORE / ROLLBACK & SNAPSHOTS */}
          {activeTab === 'snapshots' && (
            <div className="space-y-6">
              {/* Rollback from external file */}
              <div className="p-5 rounded-2xl border-2 border-indigo-200 bg-indigo-50/40 space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Відкат (імпорт) збереженої копії з файлу
                    </h3>
                    <p className="text-xs text-slate-500">
                      Оберіть раніше збережений файл <strong>.json</strong> для повернення бази до його стану
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-white hover:bg-slate-50 text-indigo-700 font-bold text-xs border border-indigo-300 rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Обрати файл бекапу (.json)</span>
                  </button>

                  {selectedFileBackup && (
                    <div className="text-xs text-slate-700 flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-indigo-200 flex-1">
                      <FileJson className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span className="font-semibold truncate">{selectedFileName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-indigo-700 font-bold whitespace-nowrap">
                        {selectedFileBackup.audits.length} чек-листів
                      </span>
                    </div>
                  )}
                </div>

                {/* Preview & Rollback Actions for Selected File */}
                {selectedFileBackup && (
                  <div className="p-4 rounded-xl bg-white border border-indigo-200 space-y-3 animate-in fade-in">
                    <div className="text-xs text-slate-700 space-y-1">
                      <div className="font-bold text-slate-900">
                        Параметри відновлення з файлу:
                      </div>
                      <div className="text-slate-500 text-2xs">
                        Дата експорту копії: {formatBackupDate(selectedFileBackup.exportedAt)}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-1">
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="restoreMode"
                          checked={restoreMode === 'replace'}
                          onChange={() => setRestoreMode('replace')}
                          className="text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>
                          <strong>Повний відкат (Замінити поточну базу)</strong> — рекомендовано
                        </span>
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="restoreMode"
                          checked={restoreMode === 'merge'}
                          onChange={() => setRestoreMode('merge')}
                          className="text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>
                          <strong>Об'єднати (Merge)</strong> — додати відсутні
                        </span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={restoreInProgress}
                        onClick={handleExecuteFileRollback}
                        className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-2 disabled:opacity-50"
                      >
                        {restoreInProgress ? (
                          <>
                            <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                            <span>Виконується відкат бази...</span>
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-4 h-4" />
                            <span>Підтвердити та виконати відкат</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedFileBackup(null)}
                        className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Скасувати
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Confirmation Dialog for Snapshot Rollback */}
              {snapshotToRollback && (
                <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 space-y-3 animate-in fade-in">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-amber-900 text-sm">
                        Підтвердження відкату бази:
                      </div>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Ви збираєтеся відкотити базу до точки «<strong>{snapshotToRollback.label}</strong>» ({formatBackupDate(snapshotToRollback.timestamp)}).
                        У базі буде рівно <strong>{snapshotToRollback.auditsCount}</strong> чек-листів. Перед відкатом система автоматично створить захисний зліпок поточного стану.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-amber-200">
                    <button
                      type="button"
                      disabled={restoreInProgress}
                      onClick={handleExecuteSnapshotRollback}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Так, відкотити базу зараз</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSnapshotToRollback(null)}
                      className="px-3 py-2 text-xs font-semibold text-amber-800 hover:text-amber-950 cursor-pointer"
                    >
                      Скасувати
                    </button>
                  </div>
                </div>
              )}

              {/* Local Snapshots List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <History className="w-4 h-4 text-slate-600" />
                    <span>Збережені точки відновлення (Snapshots)</span>
                    <span className="text-xs text-slate-400">({snapshots.length})</span>
                  </h3>
                  {snapshots.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleCreateManualBackup(false)}
                      className="text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                    >
                      + Створити нову точку
                    </button>
                  )}
                </div>

                {snapshots.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <History className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-xs text-slate-600">
                      Ще немає збережених точок відновлення. Натисніть «Створити резервну копію», або вони будуть створюватися автоматично під час роботи.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCreateManualBackup(false)}
                      className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
                    >
                      Створити першу точку відновлення
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {snapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-3xs font-bold uppercase tracking-wider ${
                                snap.type === 'auto'
                                  ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                  : 'bg-blue-100 text-blue-800 border border-blue-200'
                              }`}
                            >
                              {snap.type === 'auto' ? 'Автоматичний' : 'Ручний'}
                            </span>
                            <span className="text-xs font-bold text-slate-900">
                              {snap.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-2xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatBackupDate(snap.timestamp)}
                            </span>
                            <span>·</span>
                            <span className="font-semibold text-slate-700">
                              {snap.auditsCount} заповнених чек-листів
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSnapshotToRollback(snap)}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs border border-amber-300 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                            title="Відкотити стан бази до цієї точки"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                            <span>Відкотити базу</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => downloadBackupAsJSON(snap)}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors cursor-pointer"
                            title="Завантажити цей бекап як файл .json"
                          >
                            <Download className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteSnapshot(snap.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Видалити цю точку"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: AUTOMATIC BACK COPY SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* Auto backup master switch */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Автоматичний back copy (Резервне копіювання)</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Система автоматично зберігає захисні точки відновлення без вашої участі
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoBackupEnabled}
                    onChange={(e) =>
                      handleUpdateSettings({ autoBackupEnabled: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:width-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {/* Triggers */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Тригери автоматичного збереження
                </h4>

                <div className="p-4 rounded-xl border border-slate-200 space-y-3">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.autoBackupOnFormSubmit}
                      disabled={!settings.autoBackupEnabled}
                      onChange={(e) =>
                        handleUpdateSettings({ autoBackupOnFormSubmit: e.target.checked })
                      }
                      className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        Автоматично створювати зліпок при кожному заповненні / збереженні чек-листа
                      </div>
                      <div className="text-2xs text-slate-500">
                        Щоразу, коли аудитор натискає «Завершити та зафіксувати» або зберігає зміни, стан бази фіксується у точках відновлення.
                      </div>
                    </div>
                  </label>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-700">
                    <div>
                      <span className="font-semibold">Періодичність створення зліпків:</span>
                      <div className="text-2xs text-slate-500">
                        Автоматичний фоновий зліпок бази та довідників
                      </div>
                    </div>
                    <select
                      value={settings.autoBackupIntervalHours || 24}
                      disabled={!settings.autoBackupEnabled}
                      onChange={(e) =>
                        handleUpdateSettings({ autoBackupIntervalHours: Number(e.target.value) })
                      }
                      className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:ring-blue-500 disabled:opacity-50 cursor-pointer"
                    >
                      <option value={12}>Двічі на добу (кожні 12 год)</option>
                      <option value={24}>Щодоби (кожні 24 год, рекомендовано)</option>
                      <option value={48}>Кожні 2 дні (48 год)</option>
                      <option value={168}>Щотижня (168 год)</option>
                    </select>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-700">
                    <div>
                      <span className="font-semibold">Зберігати максимум точок відновлення:</span>
                      <div className="text-2xs text-slate-500">
                        Старіші зліпки автоматично оновлюються
                      </div>
                    </div>
                    <select
                      value={settings.maxLocalSnapshots}
                      disabled={!settings.autoBackupEnabled}
                      onChange={(e) =>
                        handleUpdateSettings({ maxLocalSnapshots: Number(e.target.value) })
                      }
                      className="px-2 py-1 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:ring-blue-500 disabled:opacity-50 cursor-pointer"
                    >
                      <option value={5}>5 останніх точок</option>
                      <option value={10}>10 останніх точок (рекомендовано)</option>
                      <option value={20}>20 останніх точок</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Status info & Instant Daily Trigger */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Статус автоматичного бекапу:</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {settings.lastAutoBackupTimestamp ? (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Останній автобекап створено: {formatBackupDate(settings.lastAutoBackupTimestamp)}
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        Автобекап очікує збереження першого чек-листа
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCreateManualBackup(false)}
                  className="px-3.5 py-2 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 self-start sm:self-auto shadow-2xs active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                  <span>Зафіксувати щоденний зліпок зараз</span>
                </button>
              </div>

              {/* Strategy 3-2-1 Information Box */}
              <div className="p-4.5 rounded-2xl bg-gradient-to-br from-indigo-50/70 via-blue-50/50 to-slate-50 border border-indigo-100/80 space-y-2 text-xs text-indigo-950">
                <div className="flex items-center gap-2 font-bold text-indigo-900">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Трирівневий захист даних та гарантія відкату (3-2-1)</span>
                </div>
                <div className="space-y-1.5 text-2xs text-indigo-900/80 leading-relaxed pl-6">
                  <div>
                    <strong>1. Автоматичні зліпки в додатку:</strong> Зберігаються щодоби (або після збереження ТТ). Відкат здійснюється в 1 клік у вкладці <em>«Точки відновлення & Відкат»</em>.
                  </div>
                  <div>
                    <strong>2. Файловий бекап на диск / флешку:</strong> Вкладка <em>«Створити резервну копію»</em> → кнопка <em>«Повний Back Copy бази (.json)»</em>. Завантажує єдиний файл з усіма чек-листами, ТТ та аудиторами.
                  </div>
                  <div>
                    <strong>3. Хмарна база Firebase / Google Cloud:</strong> Центральна база автоматично синхронізується між пристроями, а в консолі Google Cloud доступний Point-in-Time Recovery (PITR) та автоматичний щоденний експорт.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-200 bg-slate-50 text-xs">
          <div className="text-slate-500">
            Хлібні Інвестиції · Захист та надійність аудиторських даних
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            Закрити вікно
          </button>
        </div>
      </div>
    </div>
  );
};
