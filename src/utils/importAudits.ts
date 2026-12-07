import { AuditRecord, AuditBlock } from '../types/audit';
import { INITIAL_CHECKLIST_TEMPLATE, calculateAuditTotals } from '../data/defaultChecklist';
import { isDateInRange } from './datePeriodUtils';

export interface ImportParsedResult {
  records: AuditRecord[];
  totalInFile: number;
  filteredCount: number;
  skippedCount: number;
  errors: string[];
}

/**
 * Standard CSV template header and sample row for user reference
 */
export const SAMPLE_CSV_TEMPLATE = `Завод;№ ТТ;Назва торгової точки;Місто;Адреса;Дата аудиту;Час;Аудитор;Керуючий ТТ;Блок 1: Екстер'єр (max 15);Блок 2: Торговий зал (max 15);Блок 3: Товар і ХАССП (max 30);Блок 4: Персонал і сервіс (max 25);Блок 5: Касова дисципліна (max 15);Разом балів (max 100);Загальний коментар;Коригувальні дії
ТОВ "Перший столичний хлібозавод";Кіоск №7;Хлібний куточок;Київ;вул. Хрещатик, 15;2026-09-28;11:00;Олександр Коваленко;Олена Петренко;14;15;28;24;14;95;Зразковий стан торгової точки.;Оновити бейджі персоналу.
ТДВ "Івано-Франківський хлібокомбінат";ФМ №12;Цар Хліб;Івано-Франківськ;вул. Галицька, 32;2026-09-25;14:30;Іван Сидоренко;Михайло Ткач;13;14;27;23;13;90;Незначні зауваження по цінниках.;Виправити цінники кондитерки.`;

/**
 * Normalize date string to standard YYYY-MM-DD
 */
export function normalizeDate(raw: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const clean = raw.trim().replace(/"/g, '');

  // Format: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return clean;
  }

  // Format: DD.MM.YYYY
  const dotMatch = clean.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dotMatch) {
    const day = dotMatch[1].padStart(2, '0');
    const month = dotMatch[2].padStart(2, '0');
    const year = dotMatch[3];
    return `${year}-${month}-${day}`;
  }

  // Format: DD/MM/YYYY
  const slashMatch = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const day = slashMatch[1].padStart(2, '0');
    const month = slashMatch[2].padStart(2, '0');
    const year = slashMatch[3];
    return `${year}-${month}-${day}`;
  }

  // Try standard JS Date parsing
  const d = new Date(clean);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  return clean;
}

/**
 * Split CSV line respecting double quotes
 */
function parseCSVLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Detect delimiter: semicolon (;), comma (,), or tab (\t)
 */
function detectDelimiter(firstLine: string): string {
  const semicolons = (firstLine.match(/;/g) || []).length;
  const commas = (firstLine.match(/,/g) || []).length;
  const tabs = (firstLine.match(/\t/g) || []).length;

  if (tabs > semicolons && tabs > commas) return '\t';
  if (semicolons >= commas) return ';';
  return ',';
}

/**
 * Reconstruct AuditBlock[] from parsed scores
 */
function createAuditBlocksFromScores(
  block1Score: number = 15,
  block2Score: number = 15,
  block3Score: number = 30,
  block4Score: number = 25,
  block5Score: number = 15,
  template: AuditBlock[] = INITIAL_CHECKLIST_TEMPLATE
): AuditBlock[] {
  const blocks: AuditBlock[] = JSON.parse(JSON.stringify(template));
  const targetScores: Record<number, number> = {
    1: block1Score,
    2: block2Score,
    3: block3Score,
    4: block4Score,
    5: block5Score,
  };

  blocks.forEach((block) => {
    const target = targetScores[block.id] ?? block.maxScore;
    const blockMax = block.maxScore || 1;
    const ratio = Math.max(0, Math.min(1, target / blockMax));

    let accumulated = 0;
    block.items.forEach((item, idx) => {
      if (idx === block.items.length - 1) {
        // Last item absorbs rounding difference
        item.score = Math.max(0, Math.min(item.maxScore, target - accumulated));
      } else {
        const itemScore = Math.round(item.maxScore * ratio);
        item.score = Math.max(0, Math.min(item.maxScore, itemScore));
        accumulated += item.score;
      }
      item.comment = '';
    });
  });

  return blocks;
}

/**
 * Main parser: Parses text / CSV content and applies optional period filter
 */
export function parseImportedAudits(
  rawContent: string,
  startDate?: string,
  endDate?: string,
  checklistTemplate: AuditBlock[] = INITIAL_CHECKLIST_TEMPLATE
): ImportParsedResult {
  const errors: string[] = [];
  const validRecords: AuditRecord[] = [];
  let totalInFile = 0;
  let skippedCount = 0;

  const trimmed = rawContent.trim();
  if (!trimmed) {
    return {
      records: [],
      totalInFile: 0,
      filteredCount: 0,
      skippedCount: 0,
      errors: ['Вміст файлу або тексту порожній.'],
    };
  }

  // 1. Try parsing as JSON backup first
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      const parsedArray = JSON.parse(trimmed);
      if (Array.isArray(parsedArray)) {
        totalInFile = parsedArray.length;
        parsedArray.forEach((item, idx) => {
          if (!item.storeNumber || !item.date) {
            skippedCount++;
            return;
          }
          const normDate = normalizeDate(item.date);
          if (!isDateInRange(normDate, startDate, endDate)) {
            skippedCount++;
            return;
          }

          const totals = item.blocks
            ? calculateAuditTotals(item.blocks)
            : {
                totalScore: Number(item.totalScore) || 100,
                totalMax: 100,
                percentage: Number(item.percentage) || 100,
              };

          validRecords.push({
            id: item.id || `imported-${Date.now()}-${idx}`,
            factory: item.factory || 'ТОВ "Перший столичний хлібозавод"',
            storeNumber: item.storeNumber,
            storeName: item.storeName || item.storeNumber,
            city: item.city || 'Київ',
            address: item.address || '',
            auditorName: item.auditorName || 'Імпортований аудит',
            managerName: item.managerName || '',
            date: normDate,
            time: item.time || '12:00',
            status: 'completed',
            blocks: item.blocks || createAuditBlocksFromScores(15, 15, 30, 25, 15, checklistTemplate),
            totalScore: totals.totalScore,
            totalMax: totals.totalMax,
            percentage: totals.percentage,
            generalComment: item.generalComment || '',
            correctiveActions: item.correctiveActions || '',
            createdAt: item.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        });

        return {
          records: validRecords,
          totalInFile,
          filteredCount: validRecords.length,
          skippedCount,
          errors,
        };
      }
    } catch {
      // not JSON, fallback to CSV
    }
  }

  // 2. Parse CSV / TSV lines
  const rawLines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) {
    return {
      records: [],
      totalInFile: 0,
      filteredCount: 0,
      skippedCount: 0,
      errors: ['Не знайдено жодного рядка даних.'],
    };
  }

  const delimiter = detectDelimiter(rawLines[0]);
  const headers = parseCSVLine(rawLines[0].toLowerCase(), delimiter);

  // Map header columns
  const colIndex = {
    factory: headers.findIndex((h) => h.includes('завод') || h.includes('factory')),
    storeNumber: headers.findIndex((h) => h.includes('№') || h.includes('номер') || h.includes('store') || h.includes('тт')),
    storeName: headers.findIndex((h) => h.includes('назва') || h.includes('крамниця') || h.includes('name')),
    city: headers.findIndex((h) => h.includes('місто') || h.includes('city')),
    address: headers.findIndex((h) => h.includes('адрес') || h.includes('address')),
    date: headers.findIndex((h) => h.includes('дата') || h.includes('date')),
    time: headers.findIndex((h) => h.includes('час') || h.includes('time')),
    auditor: headers.findIndex((h) => h.includes('аудитор') || h.includes('auditor')),
    manager: headers.findIndex((h) => h.includes('керуюч') || h.includes('директор') || h.includes('manager')),
    block1: headers.findIndex((h) => h.includes('блок 1') || h.includes('екстер')),
    block2: headers.findIndex((h) => h.includes('блок 2') || h.includes('торговий зал')),
    block3: headers.findIndex((h) => h.includes('блок 3') || h.includes('товар') || h.includes('хассп')),
    block4: headers.findIndex((h) => h.includes('блок 4') || h.includes('персонал')),
    block5: headers.findIndex((h) => h.includes('блок 5') || h.includes('кас')),
    totalScore: headers.findIndex((h) => h.includes('разом') || h.includes('балів') || h.includes('total')),
    percentage: headers.findIndex((h) => h.includes('відсоток') || h.includes('%')),
    comment: headers.findIndex((h) => h.includes('коментар') || h.includes('зауваж')),
    actions: headers.findIndex((h) => h.includes('коригувальні') || h.includes('дії')),
  };

  const hasHeader = colIndex.storeNumber !== -1 || colIndex.date !== -1;
  const startLineIdx = hasHeader ? 1 : 0;
  totalInFile = rawLines.length - startLineIdx;

  for (let i = startLineIdx; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (!line) continue;

    const cols = parseCSVLine(line, delimiter);

    // Extract values with intelligent fallback
    let factory = colIndex.factory !== -1 ? cols[colIndex.factory] : '';
    let storeNumber = colIndex.storeNumber !== -1 ? cols[colIndex.storeNumber] : cols[1] || cols[0];
    let storeName = colIndex.storeName !== -1 ? cols[colIndex.storeName] : cols[2] || storeNumber;
    let city = colIndex.city !== -1 ? cols[colIndex.city] : cols[3] || 'Київ';
    let address = colIndex.address !== -1 ? cols[colIndex.address] : cols[4] || '';
    let rawDate = colIndex.date !== -1 ? cols[colIndex.date] : cols[5] || '';
    let rawTime = colIndex.time !== -1 ? cols[colIndex.time] : cols[6] || '12:00';
    let auditor = colIndex.auditor !== -1 ? cols[colIndex.auditor] : cols[7] || 'Аудитор';
    let manager = colIndex.manager !== -1 ? cols[colIndex.manager] : cols[8] || '';

    let b1 = colIndex.block1 !== -1 ? parseFloat(cols[colIndex.block1]) : NaN;
    let b2 = colIndex.block2 !== -1 ? parseFloat(cols[colIndex.block2]) : NaN;
    let b3 = colIndex.block3 !== -1 ? parseFloat(cols[colIndex.block3]) : NaN;
    let b4 = colIndex.block4 !== -1 ? parseFloat(cols[colIndex.block4]) : NaN;
    let b5 = colIndex.block5 !== -1 ? parseFloat(cols[colIndex.block5]) : NaN;

    let totalScore = colIndex.totalScore !== -1 ? parseFloat(cols[colIndex.totalScore]) : NaN;
    let comment = colIndex.comment !== -1 ? cols[colIndex.comment] : '';
    let actions = colIndex.actions !== -1 ? cols[colIndex.actions] : '';

    // Validate essential fields
    if (!storeNumber) {
      skippedCount++;
      continue;
    }

    const normDate = normalizeDate(rawDate);

    // Apply period filtering (default: current month)
    if (!isDateInRange(normDate, startDate, endDate)) {
      skippedCount++;
      continue;
    }

    // Default block scores if missing
    if (isNaN(b1)) b1 = 15;
    if (isNaN(b2)) b2 = 15;
    if (isNaN(b3)) b3 = 30;
    if (isNaN(b4)) b4 = 25;
    if (isNaN(b5)) b5 = 15;

    // If total score was explicitly given, but block scores weren't, distribute proportionately
    if (!isNaN(totalScore) && colIndex.block1 === -1) {
      const ratio = Math.max(0, Math.min(1, totalScore / 100));
      b1 = Math.round(15 * ratio);
      b2 = Math.round(15 * ratio);
      b3 = Math.round(30 * ratio);
      b4 = Math.round(25 * ratio);
      b5 = Math.round(15 * ratio);
    }

    const blocks = createAuditBlocksFromScores(b1, b2, b3, b4, b5, checklistTemplate);
    const totals = calculateAuditTotals(blocks);

    const record: AuditRecord = {
      id: `imported-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
      factory: factory || 'ТОВ "Перший столичний хлібозавод"',
      storeNumber: storeNumber.replace(/^"+|"+$/g, '').trim(),
      storeName: (storeName || storeNumber).replace(/^"+|"+$/g, '').trim(),
      city: city.replace(/^"+|"+$/g, '').trim(),
      address: address.replace(/^"+|"+$/g, '').trim(),
      auditorName: auditor.replace(/^"+|"+$/g, '').trim(),
      managerName: manager.replace(/^"+|"+$/g, '').trim(),
      date: normDate,
      time: rawTime.replace(/^"+|"+$/g, '').trim() || '12:00',
      status: 'completed',
      blocks,
      totalScore: totals.totalScore,
      totalMax: totals.totalMax,
      percentage: totals.percentage,
      generalComment: comment.replace(/^"+|"+$/g, '').trim(),
      correctiveActions: actions.replace(/^"+|"+$/g, '').trim(),
      createdAt: `${normDate}T${rawTime.includes(':') ? rawTime : '12:00'}:00Z`,
      updatedAt: new Date().toISOString(),
    };

    validRecords.push(record);
  }

  return {
    records: validRecords,
    totalInFile,
    filteredCount: validRecords.length,
    skippedCount,
    errors,
  };
}

/**
 * Download sample CSV file for users
 */
export function downloadSampleCSVTemplate(): void {
  const content = '\uFEFF' + SAMPLE_CSV_TEMPLATE;
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `shablon_audytiv_tt_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
