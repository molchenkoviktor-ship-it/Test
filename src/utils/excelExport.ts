import * as XLSX from 'xlsx';
import { AuditRecord } from '../types/audit';
import { getGradeTier } from '../data/defaultChecklist';

/**
 * Export audits into a native Microsoft Excel (.xlsx) workbook.
 * Creates two comprehensive sheets:
 * 1. "Реєстр перевірок" - Consolidated overview with scores and metrics
 * 2. "Деталізація критеріїв" - Item-by-item breakdown of evaluated criteria
 */
export function exportAuditsToExcel(
  audits: AuditRecord[],
  customFilename?: string
): void {
  if (!audits || audits.length === 0) {
    alert('Немає даних для експорту в Excel.');
    return;
  }

  // 1. Prepare Consolidated Overview rows
  const overviewRows = audits.map((audit) => {
    const b1 = audit.blocks?.find((b) => b.id === 1)?.items.reduce((s, it) => s + (Number(it.score) || 0), 0) ?? 0;
    const b2 = audit.blocks?.find((b) => b.id === 2)?.items.reduce((s, it) => s + (Number(it.score) || 0), 0) ?? 0;
    const b3 = audit.blocks?.find((b) => b.id === 3)?.items.reduce((s, it) => s + (Number(it.score) || 0), 0) ?? 0;
    const b4 = audit.blocks?.find((b) => b.id === 4)?.items.reduce((s, it) => s + (Number(it.score) || 0), 0) ?? 0;
    const b5 = audit.blocks?.find((b) => b.id === 5)?.items.reduce((s, it) => s + (Number(it.score) || 0), 0) ?? 0;
    const tier = getGradeTier(audit.percentage);

    return {
      'ID перевірки': audit.id,
      'Статус': audit.status === 'draft' ? 'Чернетка' : 'Завершено',
      'Номер ТТ': audit.storeNumber,
      'Назва торгової точки': audit.storeName,
      'Формат ТТ': audit.isKioskFormat ? 'Кіоск (павільйон)' : 'Магазин',
      'Завод': audit.factory || '',
      'Місто': audit.city || '',
      'Адреса': audit.address || '',
      'Дата перевірки': audit.date,
      'Час': audit.time || '',
      'Аудитор': audit.auditorName,
      'Керуючий ТТ': audit.managerName,
      'Блок 1 (Фасад та вхід)': b1,
      'Блок 2 (Торговий зал)': b2,
      'Блок 3 (Товар та ХАССП)': b3,
      'Блок 4 (Персонал та сервіс)': b4,
      'Блок 5 (Касова дисципліна)': b5,
      'Загальний бал': audit.totalScore,
      'Максимальний бал': audit.totalMax || 100,
      'Відсоток (%)': audit.percentage,
      'Рівень оцінки': tier.label,
      'Загальний коментар / Зауваження': audit.generalComment || '',
      'План дій': audit.correctiveActions || '',
      'GPS Широта': typeof audit.latitude === 'number' ? audit.latitude : '',
      'GPS Довгота': typeof audit.longitude === 'number' ? audit.longitude : '',
      'GPS Точність (м)': typeof audit.gpsAccuracy === 'number' ? audit.gpsAccuracy : '',
      'Google Maps':
        typeof audit.latitude === 'number' && typeof audit.longitude === 'number'
          ? `https://www.google.com/maps?q=${audit.latitude},${audit.longitude}`
          : '',
    };
  });

  // 2. Prepare Detailed Items rows
  const detailRows: Array<Record<string, unknown>> = [];
  audits.forEach((audit) => {
    if (audit.blocks && Array.isArray(audit.blocks)) {
      audit.blocks.forEach((block) => {
        if (block.items && Array.isArray(block.items)) {
          block.items.forEach((item) => {
            const isExcluded = Boolean(item.isExcluded);
            detailRows.push({
              'ID перевірки': audit.id,
              'Номер ТТ': audit.storeNumber,
              'Назва ТТ': audit.storeName,
              'Формат ТТ': audit.isKioskFormat ? 'Кіоск' : 'Магазин',
              'Завод': audit.factory || '',
              'Дата': audit.date,
              'Аудитор': audit.auditorName,
              'Блок': `${block.id}. ${block.title}`,
              '№ критерію': item.number,
              'Критерій оцінки': item.text,
              'Активний': item.isActive !== false ? 'Так' : 'Ні',
              'Макс. бал': isExcluded ? 'Н/З (відмінено)' : item.maxScore,
              'Фактичний бал': isExcluded ? 'Н/З' : item.score,
              'Невідповідність (відхилення)': isExcluded ? 0 : Math.max(0, item.maxScore - item.score),
              'Коментар аудитора': isExcluded
                ? item.comment
                  ? `${item.comment} [Формат: Кіоск]`
                  : 'Відмінено для формату Кіоск (не оцінювалось)'
                : item.comment || '',
            });
          });
        }
      });
    }
  });

  // Create workbook
  const workbook = XLSX.utils.book_new();

  // Create Worksheets
  const wsOverview = XLSX.utils.json_to_sheet(overviewRows);
  const wsDetail = XLSX.utils.json_to_sheet(detailRows);

  // Set column widths for better readability
  wsOverview['!cols'] = [
    { wch: 16 }, // ID
    { wch: 12 }, // Статус
    { wch: 12 }, // Номер ТТ
    { wch: 28 }, // Назва ТТ
    { wch: 28 }, // Завод
    { wch: 16 }, // Місто
    { wch: 32 }, // Адреса
    { wch: 14 }, // Дата
    { wch: 8 },  // Час
    { wch: 22 }, // Аудитор
    { wch: 22 }, // Керуючий ТТ
    { wch: 14 }, // Б1
    { wch: 14 }, // Б2
    { wch: 14 }, // Б3
    { wch: 14 }, // Б4
    { wch: 14 }, // Б5
    { wch: 14 }, // Бал
    { wch: 12 }, // %
    { wch: 16 }, // Рівень
    { wch: 45 }, // Коментар
    { wch: 45 }, // План
  ];

  wsDetail['!cols'] = [
    { wch: 16 },
    { wch: 12 },
    { wch: 26 },
    { wch: 26 },
    { wch: 12 },
    { wch: 20 },
    { wch: 26 },
    { wch: 10 },
    { wch: 40 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 16 },
    { wch: 35 },
  ];

  // Append sheets
  XLSX.utils.book_append_sheet(workbook, wsOverview, 'Зведений реєстр');
  XLSX.utils.book_append_sheet(workbook, wsDetail, 'Деталізація критеріїв');

  // Generate file name
  const today = new Date().toISOString().split('T')[0];
  const filename = customFilename || `Аудит_ТТ_Мережа_${today}.xlsx`;

  // Write file - triggers browser save dialog for .xlsx file
  XLSX.writeFile(workbook, filename);
}
