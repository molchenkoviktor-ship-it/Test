import * as XLSX from 'xlsx';
import { AuditRecord, ChecklistItem } from '../types/audit';

export interface ItemDynamic {
  itemNumber: string;
  itemText: string;
  blockId: number;
  blockTitle: string;
  maxScore: number;
  prevScore: number;
  currentScore: number;
  scoreDiff: number; // current - prev
  type: 'worsened' | 'stagnant' | 'improved' | 'perfect';
  prevComment?: string;
  currentComment?: string;
}

export interface StoreDynamicComparison {
  id: string; // unique ID for key
  storeKey: string;
  factory: string;
  storeNumber: string;
  storeName: string;
  city: string;
  address: string;

  // Audits compared
  currentAudit: AuditRecord;
  prevAudit: AuditRecord;
  daysBetween: number;

  // Total scores
  prevTotalScore: number;
  currentTotalScore: number;
  scoreDiff: number; // current - prev
  prevPercentage: number;
  currentPercentage: number;
  percentageDiff: number;

  // Breakdown items
  items: ItemDynamic[];
  worsenedItems: ItemDynamic[];
  stagnantItems: ItemDynamic[];
  improvedItems: ItemDynamic[];

  worsenedCount: number;
  stagnantCount: number;
  improvedCount: number;

  // Flags
  overallStatus: 'regress' | 'stagnation' | 'growth';
  isFlagged: boolean;
}

export interface ChronicProblemCriterion {
  number: string;
  text: string;
  blockTitle: string;
  maxScore: number;
  worsenedStoreCount: number;
  stagnantStoreCount: number;
  totalOccurrences: number; // worsened + stagnant
  storesList: { storeNumber: string; storeName: string; type: 'worsened' | 'stagnant'; diff: number }[];
}

export interface DynamicsReportSummary {
  totalAnalyzedComparisons: number;
  flaggedComparisonsCount: number;
  regressCount: number; // totalScore decreased
  stagnationCount: number; // totalScore did not increase (diff === 0)
  growthCount: number;
  totalWorsenedCriteria: number;
  totalStagnantCriteria: number;
  chronicCriteria: ChronicProblemCriterion[];
}

/**
 * Deterministic store key combining factory + store number or cleaned store name
 */
export function getStoreKey(audit: { factory?: string; storeNumber?: string; storeName: string }): string {
  const f = (audit.factory || '').trim().toLowerCase();
  const rawNum = (audit.storeNumber || '').trim().toLowerCase();
  const name = (audit.storeName || '').trim().toLowerCase();

  // If storeNumber is present and not generic placeholder
  if (rawNum && rawNum !== 'тт' && rawNum !== 'тт №' && rawNum !== 'б/н') {
    return `${f}:::num_${rawNum}`;
  }

  // Extract leading kiosk/store number from name if any
  const matchNum = name.match(/^(?:н?кіоск\s*№?\s*\d+[а-яa-z]?|н?фм\s*№?\s*\d+|якіоск\s*№?\s*\d+|ас-[^\s,]+|крамниця-кафе[^\d]*№?-?\s*\d+|магазин\s*№?\s*\d+|павільйон\s*№?\s*\d+)/i);
  if (matchNum) {
    return `${f}:::parsed_${matchNum[0].trim().toLowerCase()}`;
  }

  return `${f}:::name_${name}`;
}

/**
 * Performs deep comparative audit analysis for the chosen period and factory
 */
export function analyzeAuditDynamics(
  allAudits: AuditRecord[],
  startDate: string,
  endDate: string,
  selectedFactory: string = 'all',
  filterType:
    | 'all_flagged'
    | 'score_not_increased'
    | 'items_not_improved'
    | 'only_regress'
    | 'only_stagnant'
    | 'all_comparisons' = 'all_flagged',
  searchQuery: string = ''
): { comparisons: StoreDynamicComparison[]; summary: DynamicsReportSummary } {
  // 1. Filter completed audits
  const validAudits = allAudits.filter((a) => a.status === 'completed');

  // 2. Group all audits by store across full history
  const storeGroups = new Map<string, AuditRecord[]>();
  for (const a of validAudits) {
    const key = getStoreKey(a);
    const existing = storeGroups.get(key) || [];
    existing.push(a);
    storeGroups.set(key, existing);
  }

  // Sort audits chronologically inside each store group
  storeGroups.forEach((list) => {
    list.sort((a, b) => {
      const dtA = `${a.date || ''}T${a.time || '00:00'}`;
      const dtB = `${b.date || ''}T${b.time || '00:00'}`;
      return dtA.localeCompare(dtB);
    });
  });

  const allComparisons: StoreDynamicComparison[] = [];
  const chronicCriteriaMap = new Map<string, ChronicProblemCriterion>();

  // 3. For each store, find audits occurring in [startDate, endDate]
  storeGroups.forEach((chronologicalList, storeKey) => {
    chronologicalList.forEach((currentAudit, idx) => {
      // Check if current audit is inside the selected date range
      if (startDate && currentAudit.date < startDate) return;
      if (endDate && currentAudit.date > endDate) return;

      // Check factory filter
      if (selectedFactory !== 'all' && currentAudit.factory !== selectedFactory) return;

      // Find the immediate preceding audit for this store
      if (idx === 0) {
        // No prior audit in history for this store
        return;
      }

      const prevAudit = chronologicalList[idx - 1];

      // Calculate days between audits
      const dCurr = new Date(currentAudit.date).getTime();
      const dPrev = new Date(prevAudit.date).getTime();
      const daysBetween = Math.max(0, Math.round((dCurr - dPrev) / (1000 * 60 * 60 * 24)));

      // Compare overall scores
      const prevTotalScore = Number(prevAudit.totalScore) || 0;
      const currentTotalScore = Number(currentAudit.totalScore) || 0;
      const scoreDiff = currentTotalScore - prevTotalScore;

      const prevPercentage = Number(prevAudit.percentage) || 0;
      const currentPercentage = Number(currentAudit.percentage) || 0;
      const percentageDiff = currentPercentage - prevPercentage;

      // Build criteria map from previous audit
      const prevItemMap = new Map<string, ChecklistItem>();
      if (prevAudit.blocks) {
        prevAudit.blocks.forEach((b) => {
          b.items?.forEach((it) => {
            if (it && it.number) {
              prevItemMap.set(it.number.trim(), it);
            }
          });
        });
      }

      // Detailed item comparison
      const items: ItemDynamic[] = [];
      const worsenedItems: ItemDynamic[] = [];
      const stagnantItems: ItemDynamic[] = [];
      const improvedItems: ItemDynamic[] = [];

      if (currentAudit.blocks) {
        currentAudit.blocks.forEach((block) => {
          block.items?.forEach((currItem) => {
            if (!currItem || !currItem.number) return;
            if (currItem.isActive === false || currItem.isExcluded) return;

            const prevItem = prevItemMap.get(currItem.number.trim());
            if (!prevItem) return;
            if (prevItem.isActive === false || prevItem.isExcluded) return;

            const cScore = Number(currItem.score) || 0;
            const pScore = Number(prevItem.score) || 0;
            const max = Number(currItem.maxScore) || 0;
            const diff = cScore - pScore;

            let type: ItemDynamic['type'] = 'perfect';

            if (cScore < pScore) {
              // 1. Worsened (погіршилась)
              type = 'worsened';
            } else if (cScore === pScore && cScore < max) {
              // 2. Stagnant non-maximal (оцінка не змінилась при не максимальній - зауваження НЕ виправлено!)
              type = 'stagnant';
            } else if (cScore > pScore) {
              // 3. Improved
              type = 'improved';
            } else {
              // 4. Perfect constant maximum
              type = 'perfect';
            }

            const itemDyn: ItemDynamic = {
              itemNumber: currItem.number,
              itemText: currItem.text,
              blockId: block.id,
              blockTitle: block.title,
              maxScore: max,
              prevScore: pScore,
              currentScore: cScore,
              scoreDiff: diff,
              type,
              prevComment: prevItem.comment,
              currentComment: currItem.comment,
            };

            items.push(itemDyn);

            if (type === 'worsened') {
              worsenedItems.push(itemDyn);
              // Track chronic criterion
              recordChronicItem(chronicCriteriaMap, itemDyn, currentAudit, 'worsened');
            } else if (type === 'stagnant') {
              stagnantItems.push(itemDyn);
              // Track chronic criterion
              recordChronicItem(chronicCriteriaMap, itemDyn, currentAudit, 'stagnant');
            } else if (type === 'improved') {
              improvedItems.push(itemDyn);
            }
          });
        });
      }

      // Classification
      let overallStatus: 'regress' | 'stagnation' | 'growth' = 'growth';
      if (scoreDiff < 0) {
        overallStatus = 'regress';
      } else if (scoreDiff === 0) {
        overallStatus = 'stagnation';
      } else {
        // Even if overall score increased, check if there are notable stagnant or worsened items
        overallStatus = 'growth';
      }

      // Flagged if:
      // 1) Total score did not grow (scoreDiff <= 0) OR
      // 2) Contains stagnant non-max items or worsened items
      const isFlagged = scoreDiff <= 0 || worsenedItems.length > 0 || stagnantItems.length > 0;

      const compId = `comp_${storeKey}_${currentAudit.date || ''}_${prevAudit.date || ''}_${currentAudit.id || 'c'}_${prevAudit.id || 'p'}_${idx}`;

      const comparison: StoreDynamicComparison = {
        id: compId,
        storeKey,
        factory: currentAudit.factory || prevAudit.factory || 'Невідомий завод',
        storeNumber: currentAudit.storeNumber || prevAudit.storeNumber || '',
        storeName: currentAudit.storeName || prevAudit.storeName,
        city: currentAudit.city || prevAudit.city || '',
        address: currentAudit.address || prevAudit.address || '',
        currentAudit,
        prevAudit,
        daysBetween,
        prevTotalScore,
        currentTotalScore,
        scoreDiff,
        prevPercentage,
        currentPercentage,
        percentageDiff,
        items,
        worsenedItems,
        stagnantItems,
        improvedItems,
        worsenedCount: worsenedItems.length,
        stagnantCount: stagnantItems.length,
        improvedCount: improvedItems.length,
        overallStatus,
        isFlagged,
      };

      allComparisons.push(comparison);
    });
  });

  // Calculate summary metrics across all comparisons in this period
  let regressCount = 0;
  let stagnationCount = 0;
  let growthCount = 0;
  let flaggedCount = 0;
  let totalWorsenedCriteria = 0;
  let totalStagnantCriteria = 0;

  allComparisons.forEach((c) => {
    if (c.overallStatus === 'regress') regressCount++;
    else if (c.overallStatus === 'stagnation') stagnationCount++;
    else growthCount++;

    if (c.isFlagged) flaggedCount++;
    totalWorsenedCriteria += c.worsenedCount;
    totalStagnantCriteria += c.stagnantCount;
  });

  const chronicCriteria = Array.from(chronicCriteriaMap.values()).sort(
    (a, b) => b.totalOccurrences - a.totalOccurrences
  );

  const summary: DynamicsReportSummary = {
    totalAnalyzedComparisons: allComparisons.length,
    flaggedComparisonsCount: flaggedCount,
    regressCount,
    stagnationCount,
    growthCount,
    totalWorsenedCriteria,
    totalStagnantCriteria,
    chronicCriteria,
  };

  // 4. Apply filterType and search to the returned comparisons
  let filtered = allComparisons;

  if (filterType === 'all_flagged') {
    filtered = filtered.filter(
      (c) => c.isFlagged && (c.scoreDiff <= 0 || c.worsenedCount > 0 || c.stagnantCount > 0)
    );
  } else if (filterType === 'score_not_increased') {
    filtered = filtered.filter((c) => c.scoreDiff <= 0);
  } else if (filterType === 'items_not_improved') {
    filtered = filtered.filter((c) => c.worsenedCount > 0 || c.stagnantCount > 0);
  } else if (filterType === 'only_regress') {
    filtered = filtered.filter((c) => c.scoreDiff < 0 || c.worsenedCount > 0);
  } else if (filterType === 'only_stagnant') {
    filtered = filtered.filter((c) => c.scoreDiff === 0 || c.stagnantCount > 0);
  }

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().trim();
    filtered = filtered.filter((c) => {
      const inNum = c.storeNumber.toLowerCase().includes(q);
      const inName = c.storeName.toLowerCase().includes(q);
      const inCity = c.city.toLowerCase().includes(q);
      const inAddr = c.address.toLowerCase().includes(q);
      const inFact = c.factory.toLowerCase().includes(q);
      return inNum || inName || inCity || inAddr || inFact;
    });
  }

  // Sort prioritized: first those with greatest score decline, then with most stagnant items
  filtered.sort((a, b) => {
    if (a.scoreDiff !== b.scoreDiff) {
      return a.scoreDiff - b.scoreDiff; // most negative first
    }
    const chronicA = a.worsenedCount + a.stagnantCount;
    const chronicB = b.worsenedCount + b.stagnantCount;
    return chronicB - chronicA;
  });

  return {
    comparisons: filtered,
    summary,
  };
}

function recordChronicItem(
  map: Map<string, ChronicProblemCriterion>,
  item: ItemDynamic,
  audit: AuditRecord,
  type: 'worsened' | 'stagnant'
) {
  const key = item.itemNumber;
  let entry = map.get(key);
  if (!entry) {
    entry = {
      number: item.itemNumber,
      text: item.itemText,
      blockTitle: item.blockTitle,
      maxScore: item.maxScore,
      worsenedStoreCount: 0,
      stagnantStoreCount: 0,
      totalOccurrences: 0,
      storesList: [],
    };
    map.set(key, entry);
  }

  if (type === 'worsened') {
    entry.worsenedStoreCount++;
  } else {
    entry.stagnantStoreCount++;
  }
  entry.totalOccurrences++;
  entry.storesList.push({
    storeNumber: audit.storeNumber || '',
    storeName: audit.storeName,
    type,
    diff: item.scoreDiff,
  });
}

/**
 * Export dynamics comparison report to Excel workbook (.xlsx)
 */
export function exportAuditDynamicsToExcel(
  comparisons: StoreDynamicComparison[],
  startDate: string,
  endDate: string,
  selectedFactory: string = 'all'
): void {
  if (comparisons.length === 0) {
    console.warn('Немає записів для експорту в Excel за обраними критеріями.');
    return;
  }

  // Sheet 1: Consolidated Stores Dynamic Overview
  const overviewRows = comparisons.map((c) => {
    let statusLabel = 'Стагнація (0 б.)';
    if (c.scoreDiff < 0) {
      statusLabel = `Регрес (${c.scoreDiff} б.)`;
    } else if (c.scoreDiff > 0) {
      statusLabel = `Зростання (+${c.scoreDiff} б.)`;
    }

    return {
      '№ ТТ': c.storeNumber || 'б/н',
      'Назва торгової точки': c.storeName,
      'Підприємство / Завод': c.factory,
      'Місто': c.city,
      'Адреса': c.address,
      'Дата попер. аудиту': c.prevAudit.date,
      'Бали попер. аудиту': c.prevTotalScore,
      'Відсоток попер. (%)': `${c.prevPercentage}%`,
      'Дата поточн. аудиту': c.currentAudit.date,
      'Бали поточн. аудиту': c.currentTotalScore,
      'Відсоток поточн. (%)': `${c.currentPercentage}%`,
      'Зміна балів (дельтa)': c.scoreDiff,
      'Зміна відсотка (+/- %)': `${c.percentageDiff > 0 ? `+${c.percentageDiff}` : c.percentageDiff}%`,
      'Динаміка': statusLabel,
      'К-сть пунктів із падінням оцінки (🔻)': c.worsenedCount,
      'К-сть не усунутих пунктів (⚠️)': c.stagnantCount,
      'Поточний аудитор': c.currentAudit.auditorName,
      'Попередній аудитор': c.prevAudit.auditorName,
      'Інтервал (днів)': c.daysBetween,
      'Зауваження поточного аудиту': c.currentAudit.generalComment || '',
      'Зауваження попереднього аудиту': c.prevAudit.generalComment || '',
    };
  });

  // Sheet 2: Problematic Criteria Detail (Worsened and Stagnant items only)
  const detailRows: Array<Record<string, unknown>> = [];
  comparisons.forEach((c) => {
    const problematicItems = [...c.worsenedItems, ...c.stagnantItems];
    problematicItems.forEach((it) => {
      detailRows.push({
        '№ ТТ': c.storeNumber || 'б/н',
        'Назва ТТ': c.storeName,
        'Завод': c.factory,
        'Блок чек-листа': it.blockTitle,
        '№ пункту': it.itemNumber,
        'Критерій перевірки': it.itemText,
        'Макс. бал': it.maxScore,
        'Було (попер. аудит)': it.prevScore,
        'Стало (поточн. аудит)': it.currentScore,
        'Зміна балу': it.scoreDiff,
        'Характер проблеми':
          it.type === 'worsened'
            ? '🔻 Погіршення (бали зменшились)'
            : '⚠️ Стагнація (оцінка не змінилась при не максимальній)',
        'Коментар попер. аудитора': it.prevComment || '',
        'Коментар поточн. аудитора': it.currentComment || '',
        'Дата попер. аудиту': c.prevAudit.date,
        'Дата поточн. аудиту': c.currentAudit.date,
      });
    });
  });

  const wb = XLSX.utils.book_new();

  const wsOverview = XLSX.utils.json_to_sheet(overviewRows);
  XLSX.utils.book_append_sheet(wb, wsOverview, 'Зведення динаміки ТТ');

  if (detailRows.length > 0) {
    const wsDetail = XLSX.utils.json_to_sheet(detailRows);
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Незмінні та погіршені пункти');
  }

  const periodLabel = `${startDate || 'початок'}_${endDate || 'кінець'}`;
  const filename = `Звіт_динаміки_ТТ_стагнація_регрес_${periodLabel}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export interface GrowthCriterionSummary {
  number: string;
  text: string;
  blockTitle: string;
  maxScore: number;
  improvedStoreCount: number;
  totalPointsGained: number;
  storesList: { storeNumber: string; storeName: string; diff: number }[];
}

export interface GrowthReportSummary {
  totalAnalyzedComparisons: number;
  growthCount: number;
  avgPointsGained: number;
  avgPercentageGained: number;
  maxPointsGained: number;
  bestStoreName: string;
  totalImprovedItems: number;
  topImprovedCriteria: GrowthCriterionSummary[];
}

export interface StoreGrowthComparison extends StoreDynamicComparison {
  baselineAudit: AuditRecord;
  baselineScoreDiff: number;
  baselinePercentageDiff: number;
}

/**
 * Performs deep comparative audit analysis for stores where results are IMPROVING after initial/previous audits
 */
export function analyzeAuditGrowthDynamics(
  allAudits: AuditRecord[],
  startDate: string,
  endDate: string,
  selectedFactory: string = 'all',
  filterType: 'all_growth' | 'significant' | 'breakthrough' | 'items_corrected' | 'all' = 'all_growth',
  searchQuery: string = ''
): { comparisons: StoreGrowthComparison[]; summary: GrowthReportSummary } {
  // 1. Filter completed audits
  const validAudits = allAudits.filter((a) => a.status === 'completed');

  // 2. Group all audits by store across full history
  const storeGroups = new Map<string, AuditRecord[]>();
  for (const a of validAudits) {
    const key = getStoreKey(a);
    const existing = storeGroups.get(key) || [];
    existing.push(a);
    storeGroups.set(key, existing);
  }

  // Sort audits chronologically inside each store group
  storeGroups.forEach((list) => {
    list.sort((a, b) => {
      const dtA = `${a.date || ''}T${a.time || '00:00'}`;
      const dtB = `${b.date || ''}T${b.time || '00:00'}`;
      return dtA.localeCompare(dtB);
    });
  });

  const allGrowthComparisons: StoreGrowthComparison[] = [];
  const improvedCriteriaMap = new Map<string, GrowthCriterionSummary>();

  // 3. For each store, find audits occurring in [startDate, endDate]
  storeGroups.forEach((chronologicalList, storeKey) => {
    if (chronologicalList.length < 2) return; // Need at least 2 audits for comparison

    const baselineAudit = chronologicalList[0];

    chronologicalList.forEach((currentAudit, idx) => {
      if (idx === 0) return; // Skip initial audit as current, compare subsequent ones

      // Check date range
      if (startDate && currentAudit.date < startDate) return;
      if (endDate && currentAudit.date > endDate) return;

      // Check factory
      if (selectedFactory !== 'all' && currentAudit.factory !== selectedFactory) return;

      const prevAudit = chronologicalList[idx - 1];

      // Calculate days between
      const dCurr = new Date(currentAudit.date).getTime();
      const dPrev = new Date(prevAudit.date).getTime();
      const daysBetween = Math.max(0, Math.round((dCurr - dPrev) / (1000 * 60 * 60 * 24)));

      // Scores
      const prevTotalScore = Number(prevAudit.totalScore) || 0;
      const currentTotalScore = Number(currentAudit.totalScore) || 0;
      const scoreDiff = currentTotalScore - prevTotalScore;

      const prevPercentage = Number(prevAudit.percentage) || 0;
      const currentPercentage = Number(currentAudit.percentage) || 0;
      const percentageDiff = currentPercentage - prevPercentage;

      const baselineScore = Number(baselineAudit.totalScore) || 0;
      const baselinePercentage = Number(baselineAudit.percentage) || 0;
      const baselineScoreDiff = currentTotalScore - baselineScore;
      const baselinePercentageDiff = currentPercentage - baselinePercentage;

      // Build criteria map from previous audit
      const prevItemMap = new Map<string, ChecklistItem>();
      if (prevAudit.blocks) {
        prevAudit.blocks.forEach((b) => {
          b.items?.forEach((it) => {
            if (it && it.number) {
              prevItemMap.set(it.number.trim(), it);
            }
          });
        });
      }

      const items: ItemDynamic[] = [];
      const worsenedItems: ItemDynamic[] = [];
      const stagnantItems: ItemDynamic[] = [];
      const improvedItems: ItemDynamic[] = [];

      if (currentAudit.blocks) {
        currentAudit.blocks.forEach((block) => {
          block.items?.forEach((currItem) => {
            if (!currItem || !currItem.number) return;
            if (currItem.isActive === false || currItem.isExcluded) return;

            const prevItem = prevItemMap.get(currItem.number.trim());
            if (!prevItem) return;
            if (prevItem.isActive === false || prevItem.isExcluded) return;

            const cScore = Number(currItem.score) || 0;
            const pScore = Number(prevItem.score) || 0;
            const max = Number(currItem.maxScore) || 0;
            const diff = cScore - pScore;

            let type: ItemDynamic['type'] = 'perfect';

            if (cScore < pScore) {
              type = 'worsened';
            } else if (cScore === pScore && cScore < max) {
              type = 'stagnant';
            } else if (cScore > pScore) {
              type = 'improved';
            } else {
              type = 'perfect';
            }

            const itemDyn: ItemDynamic = {
              itemNumber: currItem.number,
              itemText: currItem.text,
              blockId: block.id,
              blockTitle: block.title,
              maxScore: max,
              prevScore: pScore,
              currentScore: cScore,
              scoreDiff: diff,
              type,
              prevComment: prevItem.comment,
              currentComment: currItem.comment,
            };

            items.push(itemDyn);

            if (type === 'improved') {
              improvedItems.push(itemDyn);

              // Track in improved criteria summary
              const key = itemDyn.itemNumber;
              let entry = improvedCriteriaMap.get(key);
              if (!entry) {
                entry = {
                  number: itemDyn.itemNumber,
                  text: itemDyn.itemText,
                  blockTitle: itemDyn.blockTitle,
                  maxScore: itemDyn.maxScore,
                  improvedStoreCount: 0,
                  totalPointsGained: 0,
                  storesList: [],
                };
                improvedCriteriaMap.set(key, entry);
              }
              entry.improvedStoreCount++;
              entry.totalPointsGained += Math.max(0, diff);
              entry.storesList.push({
                storeNumber: currentAudit.storeNumber || '',
                storeName: currentAudit.storeName,
                diff,
              });
            } else if (type === 'worsened') {
              worsenedItems.push(itemDyn);
            } else if (type === 'stagnant') {
              stagnantItems.push(itemDyn);
            }
          });
        });
      }

      let overallStatus: 'regress' | 'stagnation' | 'growth' = 'growth';
      if (scoreDiff < 0) overallStatus = 'regress';
      else if (scoreDiff === 0) overallStatus = 'stagnation';
      else overallStatus = 'growth';

      const isFlagged = scoreDiff > 0 || percentageDiff > 0 || improvedItems.length > 0;

      const compId = `growth_${storeKey}_${currentAudit.date || ''}_${prevAudit.date || ''}_${currentAudit.id || 'c'}_${idx}`;

      const comparison: StoreGrowthComparison = {
        id: compId,
        storeKey,
        factory: currentAudit.factory || prevAudit.factory || 'Невідомий завод',
        storeNumber: currentAudit.storeNumber || prevAudit.storeNumber || '',
        storeName: currentAudit.storeName || prevAudit.storeName,
        city: currentAudit.city || prevAudit.city || '',
        address: currentAudit.address || prevAudit.address || '',
        currentAudit,
        prevAudit,
        baselineAudit,
        baselineScoreDiff,
        baselinePercentageDiff,
        daysBetween,
        prevTotalScore,
        currentTotalScore,
        scoreDiff,
        prevPercentage,
        currentPercentage,
        percentageDiff,
        items,
        worsenedItems,
        stagnantItems,
        improvedItems,
        worsenedCount: worsenedItems.length,
        stagnantCount: stagnantItems.length,
        improvedCount: improvedItems.length,
        overallStatus,
        isFlagged,
      };

      allGrowthComparisons.push(comparison);
    });
  });

  // Calculate summary metrics
  const growthOnly = allGrowthComparisons.filter(
    (c) => c.scoreDiff > 0 || c.percentageDiff > 0 || c.improvedCount > 0
  );

  const growthCount = growthOnly.length;
  const positiveScores = growthOnly.map((c) => c.scoreDiff).filter((s) => s > 0);
  const positivePercentages = growthOnly.map((c) => c.percentageDiff).filter((p) => p > 0);

  const avgPointsGained =
    positiveScores.length > 0
      ? Math.round((positiveScores.reduce((a, b) => a + b, 0) / positiveScores.length) * 10) / 10
      : 0;

  const avgPercentageGained =
    positivePercentages.length > 0
      ? Math.round((positivePercentages.reduce((a, b) => a + b, 0) / positivePercentages.length) * 10) / 10
      : 0;

  let maxPointsGained = 0;
  let bestStoreName = '';
  growthOnly.forEach((c) => {
    if (c.scoreDiff > maxPointsGained) {
      maxPointsGained = c.scoreDiff;
      bestStoreName = `${c.storeNumber ? `ТТ ${c.storeNumber} ` : ''}${c.storeName}`;
    }
  });

  const totalImprovedItems = growthOnly.reduce((acc, c) => acc + c.improvedCount, 0);

  const topImprovedCriteria = Array.from(improvedCriteriaMap.values())
    .sort((a, b) => {
      if (b.improvedStoreCount !== a.improvedStoreCount) {
        return b.improvedStoreCount - a.improvedStoreCount;
      }
      return b.totalPointsGained - a.totalPointsGained;
    })
    .slice(0, 15);

  const summary: GrowthReportSummary = {
    totalAnalyzedComparisons: allGrowthComparisons.length,
    growthCount,
    avgPointsGained,
    avgPercentageGained,
    maxPointsGained,
    bestStoreName,
    totalImprovedItems,
    topImprovedCriteria,
  };

  // Filter comparisons according to user's selection
  let filtered = allGrowthComparisons;

  if (filterType === 'all_growth') {
    filtered = filtered.filter((c) => c.scoreDiff > 0 || c.percentageDiff > 0 || c.improvedCount > 0);
  } else if (filterType === 'significant') {
    filtered = filtered.filter((c) => c.scoreDiff >= 5 || c.percentageDiff >= 5);
  } else if (filterType === 'breakthrough') {
    filtered = filtered.filter((c) => c.scoreDiff >= 10 || c.percentageDiff >= 10);
  } else if (filterType === 'items_corrected') {
    filtered = filtered.filter((c) => c.improvedCount > 0);
  }

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().trim();
    filtered = filtered.filter((c) => {
      const inNum = c.storeNumber.toLowerCase().includes(q);
      const inName = c.storeName.toLowerCase().includes(q);
      const inCity = c.city.toLowerCase().includes(q);
      const inAddr = c.address.toLowerCase().includes(q);
      const inFact = c.factory.toLowerCase().includes(q);
      return inNum || inName || inCity || inAddr || inFact;
    });
  }

  // Sort prioritized: highest positive scoreDiff first
  filtered.sort((a, b) => {
    if (b.scoreDiff !== a.scoreDiff) {
      return b.scoreDiff - a.scoreDiff; // highest growth first
    }
    return b.improvedCount - a.improvedCount;
  });

  return {
    comparisons: filtered,
    summary,
  };
}

/**
 * Export growth comparison report to Excel workbook (.xlsx)
 */
export function exportAuditGrowthToExcel(
  comparisons: StoreGrowthComparison[],
  startDate: string,
  endDate: string,
  selectedFactory: string = 'all'
): void {
  if (comparisons.length === 0) {
    console.warn('Немає записів для експорту в Excel.');
    return;
  }

  // Sheet 1: Consolidated Overview of Growth Stores
  const overviewRows = comparisons.map((c) => ({
    '№ ТТ': c.storeNumber || 'б/н',
    'Назва торгової точки': c.storeName,
    'Підприємство / Завод': c.factory,
    'Місто': c.city,
    'Адреса': c.address,
    'Дата попер. аудиту': c.prevAudit.date,
    'Бали попер. аудиту': c.prevTotalScore,
    'Відсоток попер. (%)': `${c.prevPercentage}%`,
    'Дата поточн. аудиту': c.currentAudit.date,
    'Бали поточн. аудиту': c.currentTotalScore,
    'Відсоток поточн. (%)': `${c.currentPercentage}%`,
    'Приріст балів (+/-)': c.scoreDiff > 0 ? `+${c.scoreDiff}` : c.scoreDiff,
    'Приріст відсотка (%)': c.percentageDiff > 0 ? `+${c.percentageDiff}%` : `${c.percentageDiff}%`,
    'К-сть виправлених пунктів (🟢)': c.improvedCount,
    'Дата 1-ї (базової) оцінки': c.baselineAudit.date,
    'Бали 1-ї оцінки': c.baselineAudit.totalScore,
    'Загальний ріст від 1-ї оцінки': c.baselineScoreDiff > 0 ? `+${c.baselineScoreDiff} б.` : `${c.baselineScoreDiff} б.`,
    'Поточний аудитор': c.currentAudit.auditorName,
    'Попередній аудитор': c.prevAudit.auditorName,
    'Інтервал (днів)': c.daysBetween,
    'Коментар аудитора': c.currentAudit.generalComment || '',
  }));

  // Sheet 2: Improved Criteria Details
  const detailRows: Array<Record<string, unknown>> = [];
  comparisons.forEach((c) => {
    c.improvedItems.forEach((it) => {
      detailRows.push({
        '№ ТТ': c.storeNumber || 'б/н',
        'Назва ТТ': c.storeName,
        'Завод': c.factory,
        'Блок чек-листа': it.blockTitle,
        '№ пункту': it.itemNumber,
        'Критерій стандарту': it.itemText,
        'Макс. бал': it.maxScore,
        'Було балів': it.prevScore,
        'Стало балів': it.currentScore,
        'Приріст балу': `+${it.scoreDiff}`,
        'Коментар раніше': it.prevComment || '',
        'Коментар зараз': it.currentComment || '',
        'Дата попер. аудиту': c.prevAudit.date,
        'Дата поточн. аудиту': c.currentAudit.date,
      });
    });
  });

  const wb = XLSX.utils.book_new();

  const wsOverview = XLSX.utils.json_to_sheet(overviewRows);
  XLSX.utils.book_append_sheet(wb, wsOverview, 'ТТ з покращенням оцінок');

  if (detailRows.length > 0) {
    const wsDetail = XLSX.utils.json_to_sheet(detailRows);
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Виправлені критерії');
  }

  const periodLabel = `${startDate || 'початок'}_${endDate || 'кінець'}`;
  const filename = `Звіт_динаміки_ТТ_покращення_ріст_${periodLabel}.xlsx`;
  XLSX.writeFile(wb, filename);
}

