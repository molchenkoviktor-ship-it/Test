import * as XLSX from 'xlsx';
import { AuditRecord } from '../types/audit';
import {
  FACTORIES,
  StoreDirectoryItem,
  getMergedStores,
  parseStoreAddress,
} from '../data/storesDirectory';
import { ALL_DIRECTORY_STORES } from '../data/storesList';

export interface StoreCoverageItem {
  id: string;
  factory: string;
  storeNumber: string;
  storeName: string;
  city: string;
  address: string;
  isAuditedInPeriod: boolean;
  periodAudits: AuditRecord[];
  periodAuditsCount: number;
  periodLatestAudit?: AuditRecord;
  periodAvgPercentage: number | null;
  lastHistoricalAudit?: AuditRecord;
  daysSinceLastAudit: number | null;
}

export interface FactoryCoverageSummary {
  factory: string;
  shortName: string;
  totalStores: number;
  auditedStoresCount: number;
  remainingStoresCount: number;
  coveragePercentage: number;
  totalPeriodAudits: number;
  avgPeriodScorePercentage: number | null;
  auditedStores: StoreCoverageItem[];
  remainingStores: StoreCoverageItem[];
}

export interface CoverageReportData {
  totalStores: number;
  totalAuditedStores: number;
  totalRemainingStores: number;
  overallCoveragePercentage: number;
  totalPeriodAuditsCount: number;
  overallAvgPercentage: number | null;
  factories: FactoryCoverageSummary[];
  allAuditedStores: StoreCoverageItem[];
  allRemainingStores: StoreCoverageItem[];
  unmatchedPeriodAudits: AuditRecord[];
}

const SHORT_FACTORY_NAMES: Record<string, string> = {
  'ТОВ "Перший столичний хлібозавод"': 'ПСХЗ',
  'ТДВ "Івано-Франківський хлібокомбінат"': 'ІФХК',
  'ТОВ "БЕРДИЧІВСЬКИЙ ХЛІБОЗАВОД"': 'Бердичів',
  'ПрАТ "ТЕРЕМНО ХЛІБ"': 'Теремно',
};

function normalizeText(value?: string): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeStoreNumberToken(value?: string): string {
  const raw = (value || '').trim().toLowerCase();
  if (!raw || raw === 'тт' || raw === 'тт №' || raw === 'б/н' || raw === '-') {
    return '';
  }
  return raw
    .replace(/\s+/g, '')
    .replace(/^н(?=кіоск|фм|дністровська)/, '')
    .replace(/№-/g, '№');
}

function getAuditChronoTime(audit: AuditRecord): string {
  return `${audit.date || ''}T${audit.time || '00:00'}`;
}

/**
 * Deduplicates directory items by factory + normalized storeName so duplicate rows
 * in the baseline list never inflate the denominator.
 */
function getDeduplicatedDirectoryStores(customStores: StoreDirectoryItem[]): StoreDirectoryItem[] {
  const merged = getMergedStores(ALL_DIRECTORY_STORES, customStores);
  const seen = new Set<string>();
  const unique: StoreDirectoryItem[] = [];

  for (const item of merged) {
    const key = `${normalizeText(item.factory)}:::${normalizeText(item.storeName)}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }

  return unique;
}

/**
 * Computes how many stores per factory have passed audit vs remain unaudited
 * in the given [startDate, endDate] range.
 */
export function calculateFactoryAuditCoverage(
  allAudits: AuditRecord[],
  customStores: StoreDirectoryItem[],
  startDate: string,
  endDate: string
): CoverageReportData {
  const directoryStores = getDeduplicatedDirectoryStores(customStores);
  const completedAudits = allAudits.filter((a) => a.status === 'completed');

  // Group directory stores by factory and build fast lookup indexes per factory
  const storesByFactory = new Map<string, StoreCoverageItem[]>();
  const exactNameLookup = new Map<string, StoreCoverageItem>();
  const numberLookup = new Map<string, StoreCoverageItem[]>();

  FACTORIES.forEach((f) => storesByFactory.set(f, []));

  directoryStores.forEach((dirItem, idx) => {
    const factory = dirItem.factory;
    const parsed = parseStoreAddress(dirItem.storeName, factory);
    const resolvedNumber = dirItem.storeNumber || parsed.storeNumber || '';
    const resolvedCity = dirItem.city || parsed.city || '';
    const resolvedAddress = dirItem.address || parsed.address || dirItem.storeName;

    const coverageItem: StoreCoverageItem = {
      id: dirItem.id || `cov_${idx}_${normalizeText(dirItem.storeName).slice(0, 24)}`,
      factory,
      storeNumber: resolvedNumber,
      storeName: dirItem.storeName,
      city: resolvedCity,
      address: resolvedAddress,
      isAuditedInPeriod: false,
      periodAudits: [],
      periodAuditsCount: 0,
      periodAvgPercentage: null,
      daysSinceLastAudit: null,
    };

    const list = storesByFactory.get(factory) || [];
    list.push(coverageItem);
    storesByFactory.set(factory, list);

    const exactKey = `${normalizeText(factory)}:::${normalizeText(dirItem.storeName)}`;
    exactNameLookup.set(exactKey, coverageItem);

    const numToken = normalizeStoreNumberToken(resolvedNumber);
    if (numToken) {
      const numKey = `${normalizeText(factory)}:::${numToken}`;
      const arr = numberLookup.get(numKey) || [];
      arr.push(coverageItem);
      numberLookup.set(numKey, arr);
    }
  });

  // Helper to resolve which StoreCoverageItem an AuditRecord belongs to
  const findMatchingStore = (audit: AuditRecord): StoreCoverageItem | undefined => {
    const fNorm = normalizeText(audit.factory);
    const nameNorm = normalizeText(audit.storeName);

    // 1. Exact factory + storeName match
    const exactMatch = exactNameLookup.get(`${fNorm}:::${nameNorm}`);
    if (exactMatch) return exactMatch;

    // 2. Try matching normalized storeNumber (from audit.storeNumber or parsed from audit.storeName)
    const parsedFromAudit = parseStoreAddress(audit.storeName || '', audit.factory);
    const numToken =
      normalizeStoreNumberToken(audit.storeNumber) ||
      normalizeStoreNumberToken(parsedFromAudit.storeNumber);

    if (numToken) {
      const candidates = numberLookup.get(`${fNorm}:::${numToken}`);
      if (candidates && candidates.length === 1) {
        return candidates[0];
      }
      if (candidates && candidates.length > 1) {
        // Disambiguate multiple stores sharing the same number using city or address tokens
        const auditCity = normalizeText(audit.city || parsedFromAudit.city);
        const byCity = candidates.find((c) => {
          const cCity = normalizeText(c.city);
          return auditCity && (cCity === auditCity || normalizeText(c.storeName).includes(auditCity));
        });
        if (byCity) return byCity;
      }
    }

    // 3. Fallback: substring overlap on cleaned name within same factory (handles truncated directory strings)
    const factoryStores = storesByFactory.get(audit.factory || '') || [];
    if (nameNorm.length >= 8) {
      const partial = factoryStores.find((s) => {
        const sNorm = normalizeText(s.storeName);
        return sNorm.includes(nameNorm) || nameNorm.includes(sNorm);
      });
      if (partial) return partial;
    }

    return undefined;
  };

  const unmatchedPeriodAudits: AuditRecord[] = [];
  const referenceDateMs = (() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const refStr = endDate && endDate < todayStr ? endDate : todayStr;
    const ms = new Date(refStr).getTime();
    return Number.isNaN(ms) ? Date.now() : ms;
  })();

  // Assign historical and in-period audits to matched directory stores
  for (const audit of completedAudits) {
    const inPeriod =
      (!startDate || (audit.date && audit.date >= startDate)) &&
      (!endDate || (audit.date && audit.date <= endDate));

    const matchedStore = findMatchingStore(audit);
    if (!matchedStore) {
      if (inPeriod) {
        unmatchedPeriodAudits.push(audit);
      }
      continue;
    }

    // Track latest historical audit regardless of selected period
    if (
      !matchedStore.lastHistoricalAudit ||
      getAuditChronoTime(audit) > getAuditChronoTime(matchedStore.lastHistoricalAudit)
    ) {
      matchedStore.lastHistoricalAudit = audit;
    }

    if (inPeriod) {
      matchedStore.periodAudits.push(audit);
    }
  }

  // Finalize store metrics & factory summaries
  const factoryNames = Array.from(storesByFactory.keys());
  const factories: FactoryCoverageSummary[] = [];
  const allAuditedStores: StoreCoverageItem[] = [];
  const allRemainingStores: StoreCoverageItem[] = [];

  for (const factory of factoryNames) {
    const items = storesByFactory.get(factory) || [];
    const auditedStores: StoreCoverageItem[] = [];
    const remainingStores: StoreCoverageItem[] = [];
    let totalPeriodAudits = 0;

    for (const item of items) {
      if (item.lastHistoricalAudit?.date) {
        const lastMs = new Date(item.lastHistoricalAudit.date).getTime();
        if (!Number.isNaN(lastMs)) {
          item.daysSinceLastAudit = Math.max(
            0,
            Math.round((referenceDateMs - lastMs) / (1000 * 60 * 60 * 24))
          );
        }
      }

      if (item.periodAudits.length > 0) {
        item.periodAudits.sort((a, b) => getAuditChronoTime(b).localeCompare(getAuditChronoTime(a)));
        item.isAuditedInPeriod = true;
        item.periodAuditsCount = item.periodAudits.length;
        item.periodLatestAudit = item.periodAudits[0];
        const sumPct = item.periodAudits.reduce((acc, a) => acc + (Number(a.percentage) || 0), 0);
        item.periodAvgPercentage = Math.round((sumPct / item.periodAudits.length) * 10) / 10;

        totalPeriodAudits += item.periodAudits.length;
        auditedStores.push(item);
        allAuditedStores.push(item);
      } else {
        remainingStores.push(item);
        allRemainingStores.push(item);
      }
    }

    // Sort audited newest first; sort remaining longest without audit first (never audited or oldest)
    auditedStores.sort((a, b) =>
      getAuditChronoTime(b.periodLatestAudit!).localeCompare(getAuditChronoTime(a.periodLatestAudit!))
    );
    remainingStores.sort((a, b) => {
      if (a.daysSinceLastAudit === null && b.daysSinceLastAudit !== null) return -1;
      if (a.daysSinceLastAudit !== null && b.daysSinceLastAudit === null) return 1;
      if (a.daysSinceLastAudit !== null && b.daysSinceLastAudit !== null && a.daysSinceLastAudit !== b.daysSinceLastAudit) {
        return b.daysSinceLastAudit - a.daysSinceLastAudit;
      }
      return a.storeName.localeCompare(b.storeName, 'uk');
    });

    const totalStores = items.length;
    const auditedStoresCount = auditedStores.length;
    const remainingStoresCount = remainingStores.length;
    const coveragePercentage =
      totalStores > 0 ? Math.round((auditedStoresCount / totalStores) * 100) : 0;

    const avgPeriodScorePercentage =
      auditedStoresCount > 0
        ? Math.round(
            (auditedStores.reduce((acc, s) => acc + (s.periodAvgPercentage || 0), 0) /
              auditedStoresCount) *
              10
          ) / 10
        : null;

    factories.push({
      factory,
      shortName: SHORT_FACTORY_NAMES[factory] || factory,
      totalStores,
      auditedStoresCount,
      remainingStoresCount,
      coveragePercentage,
      totalPeriodAudits,
      avgPeriodScorePercentage,
      auditedStores,
      remainingStores,
    });
  }

  const totalStores = factories.reduce((acc, f) => acc + f.totalStores, 0);
  const totalAuditedStores = factories.reduce((acc, f) => acc + f.auditedStoresCount, 0);
  const totalRemainingStores = factories.reduce((acc, f) => acc + f.remainingStoresCount, 0);
  const totalPeriodAuditsCount = factories.reduce((acc, f) => acc + f.totalPeriodAudits, 0);
  const overallCoveragePercentage =
    totalStores > 0 ? Math.round((totalAuditedStores / totalStores) * 100) : 0;

  const overallAvgPercentage =
    allAuditedStores.length > 0
      ? Math.round(
          (allAuditedStores.reduce((acc, s) => acc + (s.periodAvgPercentage || 0), 0) /
            allAuditedStores.length) *
            10
        ) / 10
      : null;

  return {
    totalStores,
    totalAuditedStores,
    totalRemainingStores,
    overallCoveragePercentage,
    totalPeriodAuditsCount,
    overallAvgPercentage,
    factories,
    allAuditedStores,
    allRemainingStores,
    unmatchedPeriodAudits,
  };
}

/**
 * Exports Factory Coverage report to Excel (.xlsx) with 3 sheets:
 * 1. Summary by factory
 * 2. Remaining stores to audit
 * 3. Audited stores in period
 */
export function exportAuditCoverageToExcel(
  data: CoverageReportData,
  startDate: string,
  endDate: string,
  selectedFactory: string = 'all'
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary by Factory
  const filteredFactories =
    selectedFactory === 'all'
      ? data.factories
      : data.factories.filter((f) => f.factory === selectedFactory);

  const summaryRows = filteredFactories.map((f) => ({
    'Підприємство / Завод': f.factory,
    'Всього ТТ у довіднику': f.totalStores,
    'Пройшли аудит (ТТ)': f.auditedStoresCount,
    'Залишилось оцінити (ТТ)': f.remainingStoresCount,
    'Покриття (%)': `${f.coveragePercentage}%`,
    'Проведено аудитів (всього)': f.totalPeriodAudits,
    'Середній бал (%)': f.avgPeriodScorePercentage !== null ? `${f.avgPeriodScorePercentage}%` : '—',
  }));

  if (filteredFactories.length > 1) {
    summaryRows.push({
      'Підприємство / Завод': 'РАЗОМ ПО МЕРЕЖІ',
      'Всього ТТ у довіднику': data.totalStores,
      'Пройшли аудит (ТТ)': data.totalAuditedStores,
      'Залишилось оцінити (ТТ)': data.totalRemainingStores,
      'Покриття (%)': `${data.overallCoveragePercentage}%`,
      'Проведено аудитів (всього)': data.totalPeriodAuditsCount,
      'Середній бал (%)': data.overallAvgPercentage !== null ? `${data.overallAvgPercentage}%` : '—',
    });
  }

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Зведення по заводах');

  // Sheet 2: Remaining stores
  const remainingList =
    selectedFactory === 'all'
      ? data.allRemainingStores
      : data.allRemainingStores.filter((s) => s.factory === selectedFactory);

  const remainingRows =
    remainingList.length > 0
      ? remainingList.map((s, idx) => ({
          '№': idx + 1,
          'Підприємство / Завод': s.factory,
          '№ ТТ': s.storeNumber || 'б/н',
          'Назва торгової точки': s.storeName,
          'Місто': s.city || '—',
          'Адреса': s.address || s.storeName,
          'Останній аудит в історії': s.lastHistoricalAudit?.date || 'Не перевірялась',
          'Днів без аудиту': s.daysSinceLastAudit !== null ? s.daysSinceLastAudit : '—',
          'Останній бал (%)': s.lastHistoricalAudit ? `${s.lastHistoricalAudit.percentage}%` : '—',
        }))
      : [{ Інформація: 'Усі торгові точки за обраний період вже оцінені!' }];

  const wsRemaining = XLSX.utils.json_to_sheet(remainingRows);
  XLSX.utils.book_append_sheet(wb, wsRemaining, 'Залишилось оцінити');

  // Sheet 3: Audited stores
  const auditedList =
    selectedFactory === 'all'
      ? data.allAuditedStores
      : data.allAuditedStores.filter((s) => s.factory === selectedFactory);

  const auditedRows =
    auditedList.length > 0
      ? auditedList.map((s, idx) => ({
          '№': idx + 1,
          'Підприємство / Завод': s.factory,
          '№ ТТ': s.storeNumber || 'б/н',
          'Назва торгової точки': s.storeName,
          'Місто': s.city || '—',
          'Кількість аудитів за період': s.periodAuditsCount,
          'Дата останньої перевірки': s.periodLatestAudit?.date || '—',
          'Останній бал (%)': s.periodLatestAudit ? `${s.periodLatestAudit.percentage}%` : '—',
          'Середній бал за період (%)': s.periodAvgPercentage !== null ? `${s.periodAvgPercentage}%` : '—',
          'Аудитор': s.periodLatestAudit?.auditorName || '—',
        }))
      : [{ Інформація: 'За обраний період оцінених ТТ немає.' }];

  const wsAudited = XLSX.utils.json_to_sheet(auditedRows);
  XLSX.utils.book_append_sheet(wb, wsAudited, 'Вже пройшли аудит');

  const dateSuffix = `${startDate || 'all'}_${endDate || 'all'}`;
  const filename = `Покриття_аудитів_по_заводах_${dateSuffix}.xlsx`;
  XLSX.writeFile(wb, filename);
}
