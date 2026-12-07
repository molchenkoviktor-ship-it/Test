import React, { useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Award,
  AlertTriangle,
  CheckCircle2,
  Building2,
  FileSpreadsheet,
  Layers,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import { AuditRecord } from '../types/audit';
import { getGradeTier } from '../data/defaultChecklist';
import { exportAuditsToExcel } from '../utils/excelExport';

interface AnalyticsViewProps {
  audits: AuditRecord[];
  onSelectAudit: (audit: AuditRecord) => void;
  onOpenDynamicsReport?: () => void;
  onOpenGrowthReport?: () => void;
  onOpenStoresMap?: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  audits,
  onSelectAudit,
  onOpenDynamicsReport,
  onOpenGrowthReport,
  onOpenStoresMap,
}) => {
  // Aggregate Block Metrics
  const blockStats = useMemo(() => {
    const blocksDef = [
      { id: 1, title: "1. Екстер'єр та вхідна група", maxScore: 15 },
      { id: 2, title: '2. Торговий зал, обладнання та атмосфера', maxScore: 15 },
      { id: 3, title: '3. Товар, викладка та безпека (ХАССП)', maxScore: 30 },
      { id: 4, title: '4. Персонал, сервіс та активні продажі', maxScore: 25 },
      { id: 5, title: '5. Касова дисципліна', maxScore: 15 },
    ];

    if (audits.length === 0) return [];

    return blocksDef.map((def) => {
      let totalActual = 0;
      let totalMax = 0;

      audits.forEach((a) => {
        const blk = a.blocks.find((b) => b.id === def.id);
        if (blk) {
          totalActual += blk.items.reduce((s, it) => s + (Number(it.score) || 0), 0);
          totalMax += blk.items.reduce((s, it) => s + it.maxScore, 0);
        }
      });

      const avgScore = Number((totalActual / audits.length).toFixed(1));
      const percentage = totalMax > 0 ? Math.round((totalActual / totalMax) * 100) : 0;

      return {
        ...def,
        avgScore,
        percentage,
      };
    });
  }, [audits]);

  // Ranking of stores
  const rankedStores = useMemo(() => {
    return [...audits].sort((a, b) => b.totalScore - a.totalScore);
  }, [audits]);

  // Most frequent deductions (which checklist items lost the most points across network)
  const problematicItems = useMemo(() => {
    const itemDeductions: Record<
      string,
      { number: string; text: string; blockTitle: string; totalLost: number; storesAffected: number }
    > = {};

    audits.forEach((a) => {
      a.blocks.forEach((b) => {
        b.items.forEach((it) => {
          const lost = it.maxScore - (Number(it.score) || 0);
          if (lost > 0) {
            if (!itemDeductions[it.number]) {
              itemDeductions[it.number] = {
                number: it.number,
                text: it.text,
                blockTitle: b.title,
                totalLost: 0,
                storesAffected: 0,
              };
            }
            itemDeductions[it.number].totalLost += lost;
            itemDeductions[it.number].storesAffected += 1;
          }
        });
      });
    });

    return Object.values(itemDeductions)
      .sort((a, b) => b.totalLost - a.totalLost)
      .slice(0, 5);
  }, [audits]);

  // Network averages
  const overallAvg = useMemo(() => {
    if (audits.length === 0) return 0;
    const sum = audits.reduce((acc, a) => acc + a.totalScore, 0);
    return Number((sum / audits.length).toFixed(1));
  }, [audits]);

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Compact Top Banner */}
      <div className="ios-glass-card compact-checklist-bar px-3 py-2 sm:px-4 sm:py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
            Аналітика мережі
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-slate-100/90 border border-slate-200/80 text-3xs font-mono font-semibold text-slate-600 shrink-0">
            {audits.length} аудитів
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => exportAuditsToExcel(audits)}
            className="ios-glass-btn h-8 flex items-center gap-1.5 px-2.5 sm:px-3 text-2xs font-bold text-emerald-800 hover:text-emerald-950 rounded-xl cursor-pointer active:scale-95 whitespace-nowrap"
            title="Завантажити зведений звіт у форматі Microsoft Excel (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="sm:hidden">Excel</span>
            <span className="hidden sm:inline">Експорт Excel (.xlsx)</span>
          </button>
          {onOpenStoresMap && (
            <button
              type="button"
              onClick={onOpenStoresMap}
              className="ios-glass-btn h-8 flex items-center gap-1.5 px-2.5 sm:px-3 text-2xs font-bold text-blue-800 hover:text-blue-950 bg-blue-500/10 hover:bg-blue-500/20 border-blue-300/40 rounded-xl cursor-pointer whitespace-nowrap active:scale-95 transition-all"
            >
              <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="sm:hidden">Карта ТТ</span>
              <span className="hidden sm:inline">Карта ТТ (GPS)</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Side-by-Side Centered Dynamics (Stagnation & Growth) Panels */}
      {(onOpenDynamicsReport || onOpenGrowthReport) && (
        <div
          className={`grid ${
            onOpenDynamicsReport && onOpenGrowthReport ? 'grid-cols-2' : 'grid-cols-1 max-w-md'
          } gap-2 sm:gap-3 mx-auto items-stretch`}
        >
          {onOpenDynamicsReport && (
            <button
              type="button"
              onClick={onOpenDynamicsReport}
              className="group ios-glass-card px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-gradient-to-br from-rose-50/90 via-white/90 to-amber-50/50 border border-rose-200/80 hover:border-rose-300 flex flex-col items-center justify-between text-center gap-1.5 sm:gap-2 shadow-2xs hover:shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-rose-500/15 border border-rose-400/30 flex items-center justify-center text-rose-600 shrink-0">
                    <TrendingDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600" />
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-3xs font-bold font-mono leading-none">
                    Стагнація
                  </span>
                </div>
                <h3 className="text-2xs sm:text-sm font-bold text-slate-900 leading-tight">
                  <span className="sm:hidden">Динаміка ТТ: стагнація</span>
                  <span className="hidden sm:inline">Звіт динаміки ТТ (Стагнація та погіршення)</span>
                </h3>
                <p className="hidden sm:block text-2xs text-slate-500 leading-snug max-w-sm">
                  ТТ без росту балів або зі зниженням оцінок за критеріями
                </p>
              </div>
              <span className="px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-lg bg-gradient-to-r from-rose-600 to-rose-700 group-hover:from-rose-500 group-hover:to-rose-600 text-white font-bold text-3xs sm:text-xs shadow-2xs transition-all whitespace-nowrap inline-flex items-center justify-center gap-1">
                <span className="sm:hidden">Відкрити</span>
                <span className="hidden sm:inline">Відкрити звіт</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </button>
          )}

          {onOpenGrowthReport && (
            <button
              type="button"
              onClick={onOpenGrowthReport}
              className="group ios-glass-card px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white/90 to-teal-50/50 border border-emerald-200/80 hover:border-emerald-300 flex flex-col items-center justify-between text-center gap-1.5 sm:gap-2 shadow-2xs hover:shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-600 shrink-0">
                    <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600" />
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-3xs font-bold font-mono leading-none">
                    Прогрес / ріст
                  </span>
                </div>
                <h3 className="text-2xs sm:text-sm font-bold text-slate-900 leading-tight">
                  <span className="sm:hidden">Динаміка ТТ: покращення</span>
                  <span className="hidden sm:inline">Звіт динаміки ТТ (Покращення / ріст)</span>
                </h3>
                <p className="hidden sm:block text-2xs text-slate-500 leading-snug max-w-sm">
                  ТТ зі зростанням балів та виправленням зауважень
                </p>
              </div>
              <span className="px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 group-hover:from-emerald-500 group-hover:to-teal-500 text-white font-bold text-3xs sm:text-xs shadow-2xs transition-all whitespace-nowrap inline-flex items-center justify-center gap-1">
                <span className="sm:hidden">Відкрити</span>
                <span className="hidden sm:inline">Відкрити звіт</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </button>
          )}
        </div>
      )}

      {/* Grid: Block Performance vs Top Violations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Performance by 5 Blocks (Headline / Title 2: 20pt SemiBold) */}
        <div className="ios-glass-card p-5 sm:p-6 rounded-3xl">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/60">
            <h3 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <span>Відповідність стандартам за блоками чек-листа</span>
            </h3>
            <span className="text-xs font-bold text-blue-600 font-mono">
              Сер. бал: {overallAvg} / 100
            </span>
          </div>

          <div className="space-y-4">
            {blockStats.map((block) => (
              <div key={block.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{block.title}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-500 tabular-nums">
                      {block.avgScore} / {block.maxScore}
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        block.percentage >= 85
                          ? 'text-emerald-600'
                          : block.percentage >= 70
                          ? 'text-blue-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {block.percentage}%
                    </span>
                  </div>
                </div>

                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      block.percentage >= 85
                        ? 'bg-emerald-500'
                        : block.percentage >= 70
                        ? 'bg-blue-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${block.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-600 leading-relaxed">
            💡 <strong>Порада операційного контролю:</strong> Найбільшу питому вагу в чек-листі має{' '}
            <strong>Блок 3 (ХАССП - 30 балів)</strong> та <strong>Блок 4 (Персонал - 25 балів)</strong>.
            Покращення цих двох зон дає найбільший приріст до підсумкової оцінки ТТ.
          </div>
        </div>

        {/* Top 5 Criteria with Deductions (Headline / Title 2: 20pt SemiBold) */}
        <div className="ios-glass-card p-5 sm:p-6 rounded-3xl">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/60">
            <h3 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <span>Топ порушень у мережі (де втрачено найбільше балів)</span>
            </h3>
            <span className="text-2xs text-slate-400 uppercase tracking-wider font-semibold">Фокус для навчання</span>
          </div>

          {problematicItems.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
              Усі перевірені точки мають ідеальні 100 балів!
            </div>
          ) : (
            <div className="space-y-3">
              {problematicItems.map((item, idx) => (
                <div
                  key={item.number}
                  className="p-3.5 rounded-2xl bg-white/60 border border-white/80 hover:bg-white/80 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.02),inset_0_1px_1px_#fff]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-mono font-bold text-2xs rounded-lg border border-rose-200">
                          Критерій {item.number}
                        </span>
                        <span className="text-2xs text-slate-400 truncate max-w-[200px]">
                          {item.blockTitle}
                        </span>
                      </div>
                      <p className="text-xs text-slate-800 font-medium leading-snug pt-0.5">
                        {item.text}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-rose-600 font-mono font-bold text-xs">
                        -{item.totalLost} б.
                      </div>
                      <div className="text-2xs text-slate-400 font-mono">
                        у {item.storesAffected} ТТ
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Stores Ranking Table (Headline / Title 2: 20pt SemiBold) */}
      <div className="ios-glass-card rounded-3xl border border-white/85 shadow-[0_16px_40px_-8px_rgba(15,23,42,0.06),inset_0_1.5px_1px_#fff] overflow-hidden">
        <div className="p-5 border-b border-white/60 flex items-center justify-between">
          <h3 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-600" />
            <span>Рейтинг торгових точок мережі за результатами аудитів</span>
          </h3>
          <span className="text-xs font-semibold text-slate-500">Всього: {rankedStores.length} ТТ</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 uppercase font-semibold text-2xs tracking-wider border-b border-slate-200">
                <th className="py-2.5 px-3 w-12 text-center">Місце</th>
                <th className="py-2.5 px-3">Торгова точка</th>
                <th className="py-2.5 px-3">Місто</th>
                <th className="py-2.5 px-3">Дата аудиту</th>
                <th className="py-2.5 px-3">Аудитор</th>
                <th className="py-2.5 px-3 text-right">Загальний бал (100)</th>
                <th className="py-2.5 px-3">Рівень</th>
                <th className="py-2.5 px-3 text-center">Деталі</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankedStores.map((store, index) => {
                const tier = getGradeTier(store.percentage);

                return (
                  <tr key={store.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-3 text-center font-mono font-bold">
                      {index === 0 ? (
                        <span className="inline-flex w-6 h-6 items-center justify-center rounded-full bg-amber-100 text-amber-800 text-xs">
                          🥇
                        </span>
                      ) : index === 1 ? (
                        <span className="inline-flex w-6 h-6 items-center justify-center rounded-full bg-slate-200 text-slate-700 text-xs">
                          🥈
                        </span>
                      ) : index === 2 ? (
                        <span className="inline-flex w-6 h-6 items-center justify-center rounded-full bg-amber-50 text-amber-700 text-xs">
                          🥉
                        </span>
                      ) : (
                        <span className="text-slate-400">{index + 1}</span>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{store.storeNumber} - {store.storeName}</div>
                      <div className="text-2xs text-slate-500">{store.address}</div>
                    </td>

                    <td className="py-3 px-3 text-slate-700">{store.city}</td>

                    <td className="py-3 px-3 font-mono text-slate-600 tabular-nums">{store.date}</td>

                    <td className="py-3 px-3 text-slate-700">{store.auditorName}</td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-sm tabular-nums">
                      <span className={store.totalScore >= 90 ? 'text-emerald-600' : store.totalScore >= 75 ? 'text-blue-600' : 'text-rose-600'}>
                        {store.totalScore}
                      </span>
                      <span className="text-slate-400 text-2xs font-normal"> / 100 ({store.percentage}%)</span>
                    </td>

                    <td className="py-3 px-3">
                      <span className={`inline-block px-2 py-0.5 rounded text-2xs font-semibold ${tier.badgeBg} ${tier.badgeText}`}>
                        {tier.label.split(' ')[0]}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => onSelectAudit(store)}
                        className="text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 font-medium"
                      >
                        <span>Переглянути</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
