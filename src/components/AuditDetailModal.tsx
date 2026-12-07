import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Printer,
  Edit2,
  Calendar,
  Building,
  User,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Clock,
  FileText,
  FileEdit,
  FileDown,
  Loader2,
  Check,
  Navigation,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { AuditRecord, ChecklistItem } from '../types/audit';
import { StoreDirectoryItem } from '../data/storesDirectory';
import { getGradeTier } from '../data/defaultChecklist';
import { downloadAuditAsPDF, printAuditElement } from '../utils/pdfExport';
import { formatCoordinates, formatGpsAccuracy, getGoogleMapsUrl } from '../utils/geolocation';
import { InteractiveMap } from './InteractiveMap';

interface AuditDetailModalProps {
  audit: AuditRecord | null;
  onClose: () => void;
  onEdit: (audit: AuditRecord) => void;
  onDeleteAudit?: (audit: AuditRecord) => void;
  customStores?: StoreDirectoryItem[];
  onOpenAllStoresMap?: () => void;
}

export const AuditDetailModal: React.FC<AuditDetailModalProps> = ({
  audit,
  onClose,
  onEdit,
  onDeleteAudit,
  customStores,
  onOpenAllStoresMap,
}) => {
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  // Handle Escape key and lock body scroll
  useEffect(() => {
    if (!audit) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [audit, onClose]);

  if (!audit) return null;

  const tier = getGradeTier(audit.percentage);

  // Collect all items where standard was violated (score < maxScore)
  const deductedItems = useMemo(() => {
    if (!audit || !audit.blocks) return [];
    const list: {
      blockId: number;
      blockTitle: string;
      item: ChecklistItem;
      deduction: number;
    }[] = [];
    audit.blocks.forEach((block) => {
      block.items.forEach((item) => {
        if (item.isActive !== false && item.score < item.maxScore) {
          list.push({
            blockId: block.id,
            blockTitle: block.title,
            item,
            deduction: item.maxScore - item.score,
          });
        }
      });
    });
    return list;
  }, [audit]);

  const hasViolations = (audit?.percentage ?? 100) < 100 || deductedItems.length > 0;

  // Accurately resolve General Comment avoiding false "No remarks" when deductions exist
  const resolvedGeneralComment = useMemo(() => {
    if (!audit) return '';
    if (audit.generalComment && audit.generalComment.trim()) {
      return audit.generalComment.trim();
    }
    if (!hasViolations) {
      return 'Зауважень немає. Стандарти мережі дотримано в повному обсязі (100%).';
    }
    // Automatically generate accurate findings based on violations
    const itemsList = deductedItems
      .slice(0, 6)
      .map(
        (d) =>
          `• п. ${d.item.number} ${d.item.text}: оцінка ${d.item.score}/${d.item.maxScore} б.${
            d.item.comment ? ` (Зауваження: «${d.item.comment}»)` : ''
          }`
      )
      .join('\n');
    const more =
      deductedItems.length > 6
        ? `\n• ...та ще ${deductedItems.length - 6} невідповідностей згідно з чек-листом.`
        : '';

    return `Зафіксовано відхилення від стандартів мережі (виявлено ${deductedItems.length} ${
      deductedItems.length === 1
        ? 'невідповідність'
        : deductedItems.length <= 4
        ? 'невідповідності'
        : 'невідповідностей'
    }, результат: ${audit.totalScore} із 100 б., ${audit.percentage}%).\n\nПерелік пунктів зі зниженим балом:\n${itemsList}${more}`;
  }, [audit, hasViolations, deductedItems]);

  // Accurately resolve Action Plan avoiding false "Not required" when deductions exist
  const resolvedCorrectiveActions = useMemo(() => {
    if (!audit) return '';
    if (audit.correctiveActions && audit.correctiveActions.trim()) {
      return audit.correctiveActions.trim();
    }
    if (!hasViolations) {
      return 'Усунення невідповідностей не вимагається.';
    }
    return `Керуючому торгової точки та персоналу зміни необхідно вжити заходів для усунення виявлених зауважень відповідно до стандартів мережі.\nРекомендований термін усунення порушень та проведення повторного аудиту: 3–5 робочих днів.`;
  }, [audit, hasViolations]);

  const printableRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfSuccessMessage, setPdfSuccessMessage] = useState<string | null>(null);

  const handleDownloadPDF = async () => {
    if (!printableRef.current || !audit) return;
    setIsGeneratingPdf(true);
    try {
      const filename = `Акт_перевірки_ТТ_${audit.storeNumber}_${audit.date}`;
      await downloadAuditAsPDF(printableRef.current, filename);
      setPdfSuccessMessage('PDF-файл акта перевірки успішно завантажено!');
      setTimeout(() => setPdfSuccessMessage(null), 4000);
    } catch (err) {
      console.error('Failed to generate PDF:', err);
      // Fallback to isolated print dialog
      handlePrint();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = () => {
    if (!printableRef.current || !audit) {
      window.print();
      return;
    }
    const title = `Акт оцінки ТТ ${audit.storeNumber} - ${audit.storeName} (${audit.date})`;
    printAuditElement(printableRef.current, title);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex justify-center items-start p-2 sm:p-4 md:p-6 print:p-0 print:bg-white print:static print:inset-auto print:block"
      onClick={(e) => {
        // Close modal when clicking directly on the backdrop
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full my-4 sm:my-6 overflow-hidden flex flex-col print:border-none print:shadow-none print:max-w-none print:my-0">
        {/* Sticky Modal Top Action Bar (always visible at top of modal, hidden in print) */}
        <div className="sticky top-0 z-30 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50/95 backdrop-blur-md no-print">
          <div className="flex items-center gap-2 min-w-0 pr-2">
            <span id="modal-title" className="text-base sm:text-lg font-bold text-slate-900 truncate">
              Акт перевірки: {audit.storeNumber}
            </span>
            {audit.status === 'draft' ? (
              <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-amber-100 text-amber-900 border border-amber-300 shrink-0 inline-flex items-center gap-1 shadow-2xs">
                <FileEdit className="w-3.5 h-3.5 text-amber-700" />
                <span>Чернетка</span>
              </span>
            ) : (
              <span className="px-2 py-0.5 text-xs font-semibold rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>Завершено</span>
              </span>
            )}
            <span className={`px-2 py-0.5 text-xs font-semibold rounded shrink-0 ${tier.badgeBg} ${tier.badgeText}`}>
              {tier.label.split(' ')[0]} ({audit.percentage}%)
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleDownloadPDF}
              disabled={isGeneratingPdf}
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
              title="Зберегти офіційний акт оцінки як файл PDF (.pdf)"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
              ) : (
                <FileDown className="w-3.5 h-3.5 text-rose-600" />
              )}
              <span>{isGeneratingPdf ? 'Створення PDF...' : 'Зберегти PDF'}</span>
            </button>
            <button
              onClick={handlePrint}
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
              title="Роздрукувати акт"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Друк</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onEdit(audit);
              }}
              type="button"
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                audit.status === 'draft'
                  ? 'text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 shadow-2xs'
                  : 'text-blue-700 bg-blue-50 hover:bg-blue-100'
              }`}
              title={audit.status === 'draft' ? 'Продовжити заповнення чернетки' : 'Редагувати оцінку'}
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {audit.status === 'draft' ? 'Продовжити чернетку' : 'Редагувати'}
              </span>
            </button>
            {onDeleteAudit && (
              <button
                onClick={() => setIsConfirmDeleteOpen(true)}
                type="button"
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg shadow-2xs transition-colors cursor-pointer"
                title="Видалити цей запис перевірки"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span className="hidden sm:inline">Видалити</span>
              </button>
            )}
            <button
              onClick={onClose}
              type="button"
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-200/80 hover:bg-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Закрити вікно (Esc)"
              aria-label="Закрити"
            >
              <X className="w-4 h-4" />
              <span className="text-xs font-semibold">Закрити</span>
            </button>
          </div>
        </div>

        {/* Delete Confirmation In-Modal Banner */}
        {isConfirmDeleteOpen && (
          <div className="mx-4 sm:mx-6 mt-3 p-4 bg-rose-50 border border-rose-300 text-rose-950 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-150 no-print">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-100 border border-rose-300 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-rose-900">Видалити цей аудит?</h4>
                <p className="text-2xs text-rose-800">
                  Ви дійсно бажаєте видалити перевірку «{audit.storeNumber} ({audit.storeName})» від {audit.date}?
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => setIsConfirmDeleteOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteAudit) {
                    onDeleteAudit(audit);
                  }
                  setIsConfirmDeleteOpen(false);
                  onClose();
                }}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-95 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Так, видалити</span>
              </button>
            </div>
          </div>
        )}

        {/* Optional Success Toast */}
        {pdfSuccessMessage && (
          <div className="mx-4 sm:mx-6 mt-3 p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs flex items-center gap-2 animate-in fade-in duration-200 no-print">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{pdfSuccessMessage}</span>
          </div>
        )}

        {/* Printable Document Content */}
        <div ref={printableRef} className="p-4 sm:p-6 md:p-8 space-y-6 print:p-2 bg-white">
          {/* Header of the Official Act */}
          <div className="border-b border-slate-200 pb-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Мережевий Контроль Якості {audit.factory ? `• ${audit.factory}` : ''}
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                  АКТ ОЦІНКИ ТОРГОВОЇ ТОЧКИ
                </h2>
                <div className="text-sm text-slate-600 mt-1 flex flex-wrap items-center gap-2">
                  {audit.storeNumber ? (
                    <>
                      <strong className="text-slate-900">{audit.storeNumber}</strong>
                      <span>·</span>
                    </>
                  ) : null}
                  <span>{audit.storeName}</span>
                  {audit.city && <span>· {audit.city}</span>}
                  {audit.address && audit.address !== audit.storeName && <span>({audit.address})</span>}
                </div>
              </div>

              {/* Total Score Badge */}
              <div className="text-right sm:text-right bg-slate-50 border border-slate-200 p-3 rounded-xl min-w-[150px]">
                <div className="text-2xs text-slate-500 font-medium uppercase tracking-wider">Підсумковий результат</div>
                <div className="text-2xl font-black font-mono tabular-nums text-blue-700">
                  {audit.totalScore}{' '}
                  <span className="text-sm font-normal text-slate-400">/ {audit.totalMax || 100}</span>
                </div>
                <div className="text-xs font-bold text-slate-800 font-mono">
                  {audit.percentage}%
                </div>
                {audit.isKioskFormat && (
                  <div className="text-3xs text-amber-700 font-semibold mt-0.5">
                    Формат: Кіоск (-{100 - (audit.totalMax || 100)} б.)
                  </div>
                )}
              </div>
            </div>

            {/* Audit details grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 text-xs bg-slate-50/70 p-3 rounded-lg border border-slate-100">
              <div>
                <span className="text-slate-500 block">Дата та час:</span>
                <strong className="text-slate-800 font-mono">{audit.date} {audit.time}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Аудитор:</span>
                <strong className="text-slate-800">{audit.auditorName}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Керуючий ТТ:</span>
                <strong className="text-slate-800">{audit.managerName}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Формат об'єкта:</span>
                <strong className={audit.isKioskFormat ? 'text-amber-800 font-bold' : 'text-slate-800'}>
                  {audit.isKioskFormat ? '🏪 Кіоск (павільйон)' : 'Магазин'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Статус:</span>
                <strong className={audit.status === 'completed' ? 'text-emerald-700' : 'text-amber-700'}>
                  {audit.status === 'completed' ? 'Завершено' : 'Чернетка'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Синхронізація:</span>
                <strong className={audit.syncStatus === 'pending' ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold'}>
                  {audit.syncStatus === 'pending' ? '⏳ Очікує синхронізації (Офлайн)' : '🟢 Синхронізовано з Firebase'}
                </strong>
              </div>
            </div>

            {/* GPS Geolocation details */}
            {(() => {
              const directLat = typeof audit.latitude === 'number' && typeof audit.longitude === 'number' && !isNaN(audit.latitude) && !isNaN(audit.longitude) ? audit.latitude : undefined;
              const directLng = typeof audit.latitude === 'number' && typeof audit.longitude === 'number' && !isNaN(audit.latitude) && !isNaN(audit.longitude) ? audit.longitude : undefined;
              
              // Fallback to store directory coordinates if audit was created without GPS
              const storeMatch = !directLat && customStores
                ? customStores.find(
                    (s) =>
                      typeof s.latitude === 'number' &&
                      typeof s.longitude === 'number' &&
                      !isNaN(s.latitude) &&
                      !isNaN(s.longitude) &&
                      ((s.storeNumber && audit.storeNumber && s.storeNumber.trim() === audit.storeNumber.trim()) ||
                        (s.storeName && audit.storeName && s.storeName.trim().toLowerCase() === audit.storeName.trim().toLowerCase()))
                  )
                : undefined;

              const effectiveLat = directLat ?? storeMatch?.latitude;
              const effectiveLng = directLng ?? storeMatch?.longitude;
              const effectiveAccuracy = directLat ? audit.gpsAccuracy : storeMatch?.gpsAccuracy;
              const gpsSource = audit.gpsSource || audit.geolocation?.source;
              const isFromAddress = gpsSource === 'address';
              const isFromDirectory = gpsSource === 'directory' || (!directLat && Boolean(storeMatch));

              if (typeof effectiveLat === 'number' && typeof effectiveLng === 'number') {
                return (
                  <>
                    <div className="mt-3 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                          <Navigation className="w-3.5 h-3.5" />
                        </span>
                        <div>
                          <span className="text-2xs text-slate-500 font-medium block">
                            {isFromAddress
                              ? 'Геомітка встановлена за адресою ТТ (інтерактивна карта):'
                              : isFromDirectory
                              ? 'GPS-координати з довідника мережі ТТ:'
                              : 'GPS-координати точки перевірки (супутники):'}
                          </span>
                          <div className="flex items-center gap-2 flex-wrap">
                            <strong className="text-slate-900 font-mono">
                              {formatCoordinates(effectiveLat, effectiveLng, 6)}
                            </strong>
                            {effectiveAccuracy && (
                              <span className="text-3xs text-emerald-800 font-semibold bg-emerald-100/80 px-1.5 py-0.5 rounded border border-emerald-300">
                                {formatGpsAccuracy(effectiveAccuracy)}
                              </span>
                            )}
                            {isFromAddress ? (
                              <span className="text-3xs text-sky-800 bg-sky-100 px-1.5 py-0.5 rounded font-semibold border border-sky-300">
                                🏢 За адресою ТТ
                              </span>
                            ) : isFromDirectory ? (
                              <span className="text-3xs text-purple-800 bg-purple-100 px-1.5 py-0.5 rounded font-semibold border border-purple-300">
                                📋 Довідник ТТ
                              </span>
                            ) : (
                              <span className="text-3xs text-blue-800 bg-blue-100 px-1.5 py-0.5 rounded font-semibold border border-blue-300">
                                🛰️ GPS датчик
                              </span>
                            )}
                            {!isFromDirectory && audit.gpsRecordedAt && (
                              <span className="text-3xs text-slate-400">
                                (зафіксовано о {new Date(audit.gpsRecordedAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <a
                        href={getGoogleMapsUrl(effectiveLat, effectiveLng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-100 text-emerald-800 font-bold text-2xs border border-emerald-300 shadow-2xs transition-colors shrink-0"
                        title="Відкрити торгову точку на Google Maps"
                      >
                        <ExternalLink className="w-3 h-3 text-emerald-700" />
                        <span>Відкрити на Google Maps</span>
                      </a>
                    </div>

                    {/* Embedded Interactive Map */}
                    <div className="mt-3.5 space-y-1.5 no-print">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-blue-600" />
                          <span>Інтерактивна карта розташування торгової точки</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-3xs text-slate-400 hidden sm:inline">
                            OpenStreetMap • Супутник • Масштабування
                          </span>
                          {onOpenAllStoresMap && (
                            <button
                              type="button"
                              onClick={onOpenAllStoresMap}
                              className="text-3xs font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded-md border border-blue-200 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Відкрити інтерактивну карту всієї мережі торгових точок"
                            >
                              <span>Вся мережа на карті</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <InteractiveMap
                        markers={[
                          {
                            id: audit.id,
                            latitude: effectiveLat,
                            longitude: effectiveLng,
                            accuracy: effectiveAccuracy,
                            title: audit.storeName,
                            storeNumber: audit.storeNumber,
                            factory: audit.factory,
                            city: audit.city,
                            address: audit.address,
                            date: audit.date,
                            time: audit.time,
                            score: audit.totalScore,
                            maxScore: audit.totalMax || 100,
                            percentage: audit.percentage,
                          },
                        ]}
                        centerLat={effectiveLat}
                        centerLng={effectiveLng}
                        zoom={16}
                        singleStoreMode={true}
                        height="260px"
                        className="w-full rounded-2xl"
                      />
                    </div>
                  </>
                );
              }

              return (
                <div className="mt-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-3xs text-slate-500 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Navigation className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>GPS-координати не зафіксовано (аудит збережено без сигналу GPS)</span>
                  </div>
                  {onOpenAllStoresMap && (
                    <button
                      type="button"
                      onClick={onOpenAllStoresMap}
                      className="text-blue-600 hover:text-blue-800 font-semibold underline cursor-pointer"
                    >
                      Переглянути карту мережі
                    </button>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Checklist Details Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#2B6CB0] text-white font-bold">
                  <th className="py-2.5 px-2.5 w-12 text-center border-r border-blue-600/40">№</th>
                  <th className="py-2.5 px-3 border-r border-blue-600/40">Блок контролю / Критерій</th>
                  <th className="py-2.5 px-2 w-20 text-center border-r border-blue-600/40">Max</th>
                  <th className="py-2.5 px-2 w-20 text-center border-r border-blue-600/40">Бал</th>
                  <th className="py-2.5 px-3 min-w-[200px]">Коментарі та зауваження</th>
                </tr>
              </thead>
              <tbody>
                {audit.blocks.map((block) => {
                  const validItems = block.items.filter((it) => it.isActive !== false && !it.isExcluded);
                  const bTotal = validItems.reduce((s, it) => s + (Number(it.score) || 0), 0);
                  const bMax = validItems.reduce((s, it) => s + (Number(it.maxScore) || 0), 0);
                  const hasExcludedInBlock = block.items.some((it) => it.isExcluded);

                  return (
                    <React.Fragment key={block.id}>
                      <tr className="bg-[#EBF8FF] font-bold text-slate-900 border-t border-b border-blue-200">
                        <td className="py-2 px-2.5 text-center border-r border-blue-200 text-[#2B6CB0] font-mono">
                          {block.number}
                        </td>
                        <td className="py-2 px-3 border-r border-blue-200">
                          <div className="flex items-center justify-between gap-2">
                            <span>{block.title}</span>
                            {hasExcludedInBlock && (
                              <span className="text-3xs text-amber-800 bg-amber-100 font-semibold px-2 py-0.5 rounded-full border border-amber-300">
                                Кіоск
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center border-r border-blue-200 font-mono tabular-nums">
                          {bMax}
                        </td>
                        <td className="py-2 px-2 text-center border-r border-blue-200 font-mono tabular-nums text-blue-900 font-black">
                          {bTotal}
                        </td>
                        <td className="py-2 px-3 text-slate-500 font-normal italic">
                          {bMax === 0
                            ? 'Усі критерії відмінено для Кіоску'
                            : bTotal === bMax
                            ? 'Виконано повністю (100%)'
                            : `Знижено на ${bMax - bTotal} б.`}
                        </td>
                      </tr>

                      {block.items.map((item) => {
                        const isDeducted = !item.isExcluded && Number(item.score) < item.maxScore;

                        return (
                          <tr
                            key={item.id}
                            className={`border-b border-slate-100 ${
                              item.isExcluded
                                ? 'bg-slate-50/70 text-slate-500'
                                : isDeducted
                                ? 'bg-amber-50/30'
                                : ''
                            }`}
                          >
                            <td className="py-2 px-2.5 text-center border-r border-slate-100 font-mono text-slate-500">
                              {item.number}
                            </td>
                            <td className="py-2 px-3 border-r border-slate-100 text-slate-800">
                              <span className={item.isExcluded ? 'line-through text-slate-500' : ''}>
                                {item.text}
                              </span>
                              {item.isExcluded && (
                                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-3xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                  🏪 Не оцінювалось для Кіоску
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-center border-r border-slate-100 font-mono tabular-nums text-slate-500">
                              {item.isExcluded ? (
                                <span className="text-3xs text-slate-400">Н/З</span>
                              ) : (
                                item.maxScore
                              )}
                            </td>
                            <td className="py-2 px-2 text-center border-r border-slate-100 font-mono tabular-nums font-bold">
                              {item.isExcluded ? (
                                <span className="text-slate-400 text-xs">Н/З</span>
                              ) : (
                                <span
                                  className={
                                    item.score === item.maxScore
                                      ? 'text-emerald-700'
                                      : item.score === 0
                                      ? 'text-rose-600'
                                      : 'text-amber-700'
                                  }
                                >
                                  {item.score}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              {item.isExcluded ? (
                                <div className="text-slate-500 italic">
                                  {item.comment || 'Пункт не оцінювався (неактуально для формату Кіоск)'}
                                </div>
                              ) : (
                                <div>{item.comment || <span className="text-slate-300">—</span>}</div>
                              )}
                              {item.photos && item.photos.length > 0 && (
                                <div className="flex gap-1.5 mt-1.5">
                                  {item.photos.map((p, idx) => (
                                    <img
                                      key={idx}
                                      src={p}
                                      alt="evidence"
                                      className="w-10 h-10 object-cover rounded border border-slate-200"
                                    />
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}

                {/* Total Row */}
                <tr className="bg-[#2B6CB0] text-white font-bold text-xs">
                  <td colSpan={2} className="py-2.5 px-3 text-right border-r border-blue-600/40 uppercase">
                    РАЗОМ / ИТОГО:
                  </td>
                  <td className="py-2.5 px-2 text-center border-r border-blue-600/40 font-mono tabular-nums">
                    {audit.totalMax || 100}
                  </td>
                  <td className="py-2.5 px-2 text-center border-r border-blue-600/40 font-mono tabular-nums text-yellow-300 font-black text-sm">
                    {audit.totalScore}
                  </td>
                  <td className="py-2.5 px-3 text-blue-100">
                    Рівень: <strong>{tier.label}</strong> ({audit.percentage}%)
                    {(audit.totalMax || 100) < 100 && (
                      <span className="ml-2 text-3xs bg-blue-700/80 px-1.5 py-0.5 rounded text-white border border-blue-400/40">
                        База: {audit.totalMax} б. (Кіоск)
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Comments & Corrective Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div
              className={`p-3.5 rounded-xl border ${
                hasViolations
                  ? 'bg-amber-50/70 border-amber-300 text-slate-900 shadow-2xs'
                  : 'bg-emerald-50/50 border-emerald-200 text-slate-900 shadow-2xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-xs">
                  {hasViolations ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <span>Загальний висновок аудитора</span>
                </div>
                {hasViolations && (
                  <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 shrink-0">
                    Відхилень: {deductedItems.length}
                  </span>
                )}
              </div>
              <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                {resolvedGeneralComment}
              </p>
            </div>

            <div
              className={`p-3.5 rounded-xl border ${
                hasViolations
                  ? 'bg-amber-50/70 border-amber-300 text-slate-900 shadow-2xs'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-xs">
                  {hasViolations ? (
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  <span>План коригувальних дій та терміни</span>
                </div>
                {hasViolations && (
                  <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 shrink-0">
                    Потрібні дії
                  </span>
                )}
              </div>
              <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                {resolvedCorrectiveActions}
              </p>
            </div>
          </div>

          {/* Signatures for Official Act */}
          <div className="pt-6 border-t border-slate-300 grid grid-cols-2 gap-8 text-xs">
            <div>
              <div className="text-slate-500 mb-6">Аудитор (перевірив):</div>
              <div className="border-b border-slate-400 pb-1 flex justify-between items-end">
                <span className="font-semibold text-slate-800">{audit.auditorName}</span>
                <span className="text-2xs text-slate-400">(підпис)</span>
              </div>
            </div>

            <div>
              <div className="text-slate-500 mb-6">З результатами ознайомлений Керуючий ТТ:</div>
              <div className="border-b border-slate-400 pb-1 flex justify-between items-end">
                <span className="font-semibold text-slate-800">{audit.managerName}</span>
                <span className="text-2xs text-slate-400">(підпис)</span>
              </div>
            </div>
          </div>

          {/* Bottom Action Bar for user convenience (hidden in print) */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="text-xs text-slate-500">
              Натисніть <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-2xs font-mono text-slate-700">Esc</kbd> або клікніть за межами вікна для закриття
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={isGeneratingPdf}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {isGeneratingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                ) : (
                  <FileDown className="w-3.5 h-3.5 text-white" />
                )}
                <span>{isGeneratingPdf ? 'Створення PDF...' : 'Зберегти PDF (.pdf)'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                <span>Роздрукувати</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                Закрити
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
