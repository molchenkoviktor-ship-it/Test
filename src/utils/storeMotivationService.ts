import * as XLSX from 'xlsx';
import { AuditRecord } from '../types/audit';
import { getStoreKey } from './auditDynamicsService';

export interface MotivationParameters {
  motivationAmount: number; // default: 1500 грн
  minAudits: number;        // default: 1
  minPercentage: number;   // default: 95.0%
}

export const DEFAULT_MOTIVATION_PARAMS: MotivationParameters = {
  motivationAmount: 1500,
  minAudits: 1,
  minPercentage: 95.0,
};

// Backwards-compatible constants
export const MOTIVATION_AMOUNT_PER_STORE = DEFAULT_MOTIVATION_PARAMS.motivationAmount;
export const MIN_AUDITS_REQUIRED = DEFAULT_MOTIVATION_PARAMS.minAudits;
export const MIN_PERCENTAGE_REQUIRED = DEFAULT_MOTIVATION_PARAMS.minPercentage;

const PARAMS_STORAGE_KEY = 'retail_audit_motivation_params';

/**
 * Loads saved motivation parameters from localStorage, with fallback to defaults
 */
export function loadMotivationParams(): MotivationParameters {
  try {
    const raw = localStorage.getItem(PARAMS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const motivationAmount = Number(parsed.motivationAmount);
      const minAudits = Number(parsed.minAudits);
      const minPercentage = Number(parsed.minPercentage);
      return {
        motivationAmount: Number.isFinite(motivationAmount) && motivationAmount > 0 ? motivationAmount : DEFAULT_MOTIVATION_PARAMS.motivationAmount,
        minAudits: Number.isFinite(minAudits) && minAudits > 0 ? Math.floor(minAudits) : DEFAULT_MOTIVATION_PARAMS.minAudits,
        minPercentage: Number.isFinite(minPercentage) && minPercentage > 0 ? minPercentage : DEFAULT_MOTIVATION_PARAMS.minPercentage,
      };
    }
  } catch (e) {
    console.warn('Failed to parse motivation params from storage:', e);
  }
  return { ...DEFAULT_MOTIVATION_PARAMS };
}

/**
 * Saves motivation parameters to localStorage
 */
export function saveMotivationParams(params: MotivationParameters): void {
  try {
    localStorage.setItem(PARAMS_STORAGE_KEY, JSON.stringify(params));
  } catch (e) {
    console.warn('Failed to save motivation params to storage:', e);
  }
}

export interface StoreAuditInfo {
  id: string;
  date: string;
  time: string;
  auditorName: string;
  totalScore: number;
  totalMax: number;
  percentage: number;
  status: string;
}

export interface StoreMotivationRow {
  storeKey: string;
  storeNumber: string;
  storeName: string;
  factory: string;
  city: string;
  address: string;
  auditCount: number;
  audits: StoreAuditInfo[];
  avgScore: number;
  avgPercentage: number;
  isQualified: boolean;
  motivationAmount: number; // params.motivationAmount or 0
  statusType: 'qualified' | 'need_more_audits' | 'low_score' | 'disqualified';
  statusLabel: string;
}

export interface MonthOption {
  key: string; // "YYYY-MM"
  label: string; // "Березень 2026"
  year: number;
  month: number; // 1-12
}

export interface MotivationReportSummary {
  selectedMonthKey: string;
  selectedMonthLabel: string;
  totalStoresChecked: number;
  qualifiedStoresCount: number;
  totalMotivationFund: number; // qualifiedStoresCount * params.motivationAmount
  nearQualifiedCount: number; // meets % threshold but lacks min audits
  lowScoreCount: number; // meets min audits but < % threshold
  disqualifiedCount: number; // lacks both audits and score
  totalAuditsInMonth: number;
  networkAvgPercentage: number;
  params: MotivationParameters;
}

const UKRAINIAN_MONTH_NAMES = [
  'Січень',
  'Лютий',
  'Березень',
  'Квітень',
  'Травень',
  'Червень',
  'Липень',
  'Серпень',
  'Вересень',
  'Жовтень',
  'Листопад',
  'Грудень',
];

/**
 * Formats YYYY-MM into Ukrainian month string e.g. "Березень 2026"
 */
export function formatMonthLabel(monthKey: string): string {
  if (!monthKey || monthKey.length < 7) return monthKey;
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = parseInt(monthStr, 10) - 1;
  const monthName = UKRAINIAN_MONTH_NAMES[monthIdx] || monthStr;
  return `${monthName} ${yearStr}`;
}

/**
 * Extracts all unique calendar months from audits list, sorted descending
 */
export function getAvailableMonths(audits: AuditRecord[]): MonthOption[] {
  const monthsSet = new Set<string>();

  // Add current and previous month by default
  const now = new Date();
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  monthsSet.add(currentKey);

  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
  monthsSet.add(prevKey);

  audits.forEach((a) => {
    if (a.date && a.date.length >= 7) {
      monthsSet.add(a.date.slice(0, 7));
    }
  });

  return Array.from(monthsSet)
    .sort((a, b) => b.localeCompare(a))
    .map((key) => {
      const [yearStr, monthStr] = key.split('-');
      return {
        key,
        label: formatMonthLabel(key),
        year: parseInt(yearStr, 10),
        month: parseInt(monthStr, 10),
      };
    });
}

/**
 * Picks the most relevant default month key:
 * - If current month has non-draft audits, uses current month
 * - Otherwise defaults to the most recent month that actually HAS audits (so user doesn't see an empty screen!)
 */
export function getDefaultMonthKey(audits: AuditRecord[]): string {
  const nowKey = new Date().toISOString().slice(0, 7);
  if (!audits || audits.length === 0) {
    return nowKey;
  }
  const hasCurrentMonthAudits = audits.some(
    (a) => a.date && a.date.startsWith(nowKey) && a.status !== 'draft'
  );
  if (hasCurrentMonthAudits) {
    return nowKey;
  }
  const monthsWithAudits = Array.from(
    new Set(
      audits
        .filter((a) => a.status !== 'draft' && a.date && a.date.length >= 7)
        .map((a) => a.date.slice(0, 7))
    )
  ).sort((a, b) => b.localeCompare(a));

  return monthsWithAudits[0] || nowKey;
}

/**
 * Calculates motivation for each store in the selected calendar month with customizable parameters
 */
export function calculateStoreMotivation(
  audits: AuditRecord[],
  selectedMonthKey: string,
  selectedFactory: string = 'all',
  filterStatus: 'all' | 'qualified' | 'need_more_audits' | 'not_qualified' = 'all',
  searchQuery: string = '',
  params: MotivationParameters = DEFAULT_MOTIVATION_PARAMS
): {
  stores: StoreMotivationRow[];
  summary: MotivationReportSummary;
} {
  const activeParams = params || DEFAULT_MOTIVATION_PARAMS;

  // Filter audits by selected month and factory
  const filteredAudits = audits.filter((a) => {
    if (!a.date || !a.date.startsWith(selectedMonthKey)) {
      return false;
    }
    // Exclude drafts from official motivation calculation
    if (a.status === 'draft') {
      return false;
    }
    if (selectedFactory !== 'all' && a.factory !== selectedFactory) {
      return false;
    }
    return true;
  });

  // Group by store
  const storeMap = new Map<string, AuditRecord[]>();
  filteredAudits.forEach((audit) => {
    const key = getStoreKey(audit);
    const list = storeMap.get(key) || [];
    list.push(audit);
    storeMap.set(key, list);
  });

  let allStoresRows: StoreMotivationRow[] = [];
  let totalPctSum = 0;
  let totalAuditsCount = 0;

  let qualifiedCount = 0;
  let nearQualifiedCount = 0;
  let lowScoreCount = 0;
  let disqualifiedCount = 0;

  storeMap.forEach((storeAudits, storeKey) => {
    // Sort audits for this store by date ascending
    const sorted = [...storeAudits].sort((a, b) =>
      `${a.date}T${a.time || '00:00'}`.localeCompare(`${b.date}T${b.time || '00:00'}`)
    );

    const first = sorted[0];
    const auditCount = sorted.length;
    totalAuditsCount += auditCount;

    // Calculate sum of scores and percentages
    let sumScore = 0;
    let sumPct = 0;
    const auditInfos: StoreAuditInfo[] = sorted.map((a) => {
      const score = Number(a.totalScore) || 0;
      const pct = Number(a.percentage) || 0;
      sumScore += score;
      sumPct += pct;
      totalPctSum += pct;
      return {
        id: a.id,
        date: a.date,
        time: a.time || '',
        auditorName: a.auditorName || 'Аудитор',
        totalScore: score,
        totalMax: a.totalMax || 100,
        percentage: pct,
        status: a.status,
      };
    });

    const avgScore = Number((sumScore / auditCount).toFixed(1));
    const avgPercentage = Number((sumPct / auditCount).toFixed(1));

    // Motivation condition according to active parameters
    const hasEnoughAudits = auditCount >= activeParams.minAudits;
    const hasEnoughScore = avgPercentage >= activeParams.minPercentage;
    const isQualified = hasEnoughAudits && hasEnoughScore;

    let statusType: StoreMotivationRow['statusType'] = 'disqualified';
    let statusLabel = '';

    if (isQualified) {
      statusType = 'qualified';
      statusLabel = `✓ Виконано! Премія ${activeParams.motivationAmount} грн (${auditCount} перевірок, сер. ${avgPercentage}%)`;
      qualifiedCount++;
    } else if (hasEnoughScore && !hasEnoughAudits) {
      statusType = 'need_more_audits';
      statusLabel = `⚠️ Сер. бал ${avgPercentage}% (≥${activeParams.minPercentage}%), але проведено ${auditCount} з ${activeParams.minAudits} обов'язкових перевірок`;
      nearQualifiedCount++;
    } else if (hasEnoughAudits && !hasEnoughScore) {
      statusType = 'low_score';
      statusLabel = `❌ Проведено ${auditCount} перевірок, але сер. бал ${avgPercentage}% (нижче порогу ${activeParams.minPercentage}%)`;
      lowScoreCount++;
    } else {
      statusType = 'disqualified';
      statusLabel = `❌ Не вистачає перевірок (${auditCount}/${activeParams.minAudits}) та сер. бал ${avgPercentage}% < ${activeParams.minPercentage}%`;
      disqualifiedCount++;
    }

    allStoresRows.push({
      storeKey,
      storeNumber: first.storeNumber || 'ТТ',
      storeName: first.storeName || '',
      factory: first.factory || 'ТОВ "Перший столичний хлібозавод"',
      city: first.city || '',
      address: first.address || '',
      auditCount,
      audits: auditInfos,
      avgScore,
      avgPercentage,
      isQualified,
      motivationAmount: isQualified ? activeParams.motivationAmount : 0,
      statusType,
      statusLabel,
    });
  });

  // Sort rows: first qualified (highest score), then near qualified, then others
  allStoresRows.sort((a, b) => {
    if (a.isQualified && !b.isQualified) return -1;
    if (!a.isQualified && b.isQualified) return 1;
    if (b.avgPercentage !== a.avgPercentage) return b.avgPercentage - a.avgPercentage;
    return a.storeNumber.localeCompare(b.storeNumber, undefined, { numeric: true });
  });

  // Filter for display
  const searchClean = searchQuery.toLowerCase().trim();
  const visibleStores = allStoresRows.filter((row) => {
    if (filterStatus === 'qualified' && !row.isQualified) {
      return false;
    }
    if (filterStatus === 'need_more_audits' && row.statusType !== 'need_more_audits') {
      return false;
    }
    if (filterStatus === 'not_qualified' && row.isQualified) {
      return false;
    }

    if (searchClean) {
      const matchNum = row.storeNumber.toLowerCase().includes(searchClean);
      const matchName = row.storeName.toLowerCase().includes(searchClean);
      const matchCity = row.city.toLowerCase().includes(searchClean);
      const matchAddress = row.address.toLowerCase().includes(searchClean);
      const matchFactory = row.factory.toLowerCase().includes(searchClean);
      if (!matchNum && !matchName && !matchCity && !matchAddress && !matchFactory) {
        return false;
      }
    }

    return true;
  });

  const totalStoresChecked = allStoresRows.length;
  const networkAvgPercentage =
    totalAuditsCount > 0 ? Number((totalPctSum / totalAuditsCount).toFixed(1)) : 0;

  const summary: MotivationReportSummary = {
    selectedMonthKey,
    selectedMonthLabel: formatMonthLabel(selectedMonthKey),
    totalStoresChecked,
    qualifiedStoresCount: qualifiedCount,
    totalMotivationFund: qualifiedCount * activeParams.motivationAmount,
    nearQualifiedCount,
    lowScoreCount,
    disqualifiedCount,
    totalAuditsInMonth: totalAuditsCount,
    networkAvgPercentage,
    params: activeParams,
  };

  return {
    stores: visibleStores,
    summary,
  };
}

/**
 * Export motivation report statement to Excel (.xlsx) for accounting & management
 */
export function exportMotivationReportToExcel(
  stores: StoreMotivationRow[],
  summary: MotivationReportSummary,
  selectedFactory: string = 'all'
): void {
  const factoryLabel = selectedFactory === 'all' ? 'Усі підприємства мережі' : selectedFactory;
  const p = summary.params || DEFAULT_MOTIVATION_PARAMS;

  const headerData = [
    ['ВІДОМІСТЬ РОЗРАХУНКУ МОТИВАЦІЇ ТОРГОВИХ ТОЧОК'],
    ['Концерн «Хлібні Інвестиції»'],
    [`Період розрахунку: ${summary.selectedMonthLabel}`],
    [`Підприємство: ${factoryLabel}`],
    [`Умови нарахування: Середній бал ≥ ${p.minPercentage}% при мінімум ${p.minAudits}-х перевірках за місяць`],
    [`Розмір мотивації на ТТ: ${p.motivationAmount} грн`],
    [`Дата формування звіту: ${new Date().toLocaleDateString('uk-UA')} ${new Date().toLocaleTimeString('uk-UA')}`],
    [],
    [
      '№ п/п',
      'Підприємство',
      'Номер ТТ',
      'Назва торгової точки',
      'Місто',
      'Адреса',
      'К-сть перевірок',
      'Дати перевірок',
      'Аудитори',
      'Сер. бал (з 100)',
      'Сер. відсоток (%)',
      'Статус відповідності умовам',
      'Сума мотивації (грн)',
    ],
  ];

  const rowsData = stores.map((s, index) => {
    const datesStr = s.audits.map((a) => a.date).join(', ');
    const auditorsStr = Array.from(new Set(s.audits.map((a) => a.auditorName))).join(', ');
    const statusText = s.isQualified
      ? `Виконано (${p.motivationAmount} грн)`
      : s.statusType === 'need_more_audits'
      ? `Не вистачає перевірок (${s.auditCount} з ${p.minAudits})`
      : s.statusType === 'low_score'
      ? `Нижче ${p.minPercentage}%`
      : 'Не виконано';

    return [
      index + 1,
      s.factory,
      s.storeNumber,
      s.storeName,
      s.city,
      s.address,
      s.auditCount,
      datesStr,
      auditorsStr,
      s.avgScore,
      `${s.avgPercentage}%`,
      statusText,
      s.motivationAmount,
    ];
  });

  const totalFund = stores.reduce((sum, s) => sum + s.motivationAmount, 0);
  const totalQualified = stores.filter((s) => s.isQualified).length;

  const summaryRows = [
    [],
    [
      'РАЗОМ ПО ВІДОМОСТІ:',
      '',
      '',
      '',
      '',
      '',
      `Всього ТТ: ${stores.length}`,
      '',
      '',
      '',
      `ТТ з мотивацією: ${totalQualified}`,
      'ЗАГАЛЬНА СУМА ДО ВИПЛАТИ:',
      totalFund,
    ],
  ];

  const fullSheetData = [...headerData, ...rowsData, ...summaryRows];
  const worksheet = XLSX.utils.aoa_to_sheet(fullSheetData);

  // Column widths
  worksheet['!cols'] = [
    { wch: 6 }, // №
    { wch: 28 }, // Factory
    { wch: 14 }, // Store Number
    { wch: 24 }, // Store Name
    { wch: 16 }, // City
    { wch: 32 }, // Address
    { wch: 14 }, // Audit count
    { wch: 22 }, // Dates
    { wch: 24 }, // Auditors
    { wch: 14 }, // Avg Score
    { wch: 16 }, // Avg %
    { wch: 28 }, // Status
    { wch: 20 }, // Motivation amount
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Мотивація ТТ');

  const filenameSafeMonth = summary.selectedMonthKey.replace('-', '_');
  XLSX.writeFile(workbook, `vidomist_motyvatsii_tt_${filenameSafeMonth}.xlsx`);
}
