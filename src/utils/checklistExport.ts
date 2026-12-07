import { AuditBlock, ChecklistItem } from '../types/audit';

/**
 * Generate human-readable possible scores range (e.g., "0, 1, 2, 3, 4, 5 (макс. 5)")
 */
function getScoreScaleDescription(maxScore: number): string {
  if (maxScore <= 0) return '0 (архів)';
  if (maxScore <= 5) {
    return Array.from({ length: maxScore + 1 }, (_, i) => i).join(', ');
  }
  // For larger maxScore like 10
  return `0, 2, 4, 6, 8, 10 (діапазон 0..${maxScore})`;
}

/**
 * Export checklist questions and scores as CSV (compatible with Microsoft Excel)
 */
export function exportChecklistToCSV(
  blocks: AuditBlock[],
  includeArchived: boolean = true
): void {
  const headers = [
    '№ Блоку',
    'Назва блоку',
    'Макс. бал блоку',
    '№ Питання',
    'Формулювання питання (критерій оцінки)',
    'Максимальна оцінка (балів)',
    'Шкала оцінювання (можливі бали)',
    'Статус питання',
  ];

  const rows: string[] = [];

  blocks.forEach((block) => {
    const items = includeArchived
      ? block.items
      : block.items.filter((it) => it.isActive !== false);

    items.forEach((item) => {
      const status = item.isActive !== false ? 'Активне' : 'В архіві';
      const scale = getScoreScaleDescription(item.maxScore);

      const row = [
        `"${block.number}"`,
        `"${block.title.replace(/"/g, '""')}"`,
        block.maxScore,
        `"${item.number}"`,
        `"${item.text.replace(/"/g, '""')}"`,
        item.maxScore,
        `"${scale}"`,
        `"${status}"`,
      ].join(';');

      rows.push(row);
    });
  });

  // UTF-8 BOM for Microsoft Excel Cyrillic compatibility
  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const today = new Date().toISOString().slice(0, 10);
  link.setAttribute('download', `Чек_лист_питання_оцінки_${today}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export checklist as a formatted Word document (.doc) with tables and styling
 */
export function exportChecklistToWord(
  blocks: AuditBlock[],
  includeArchived: boolean = false
): void {
  const today = new Date().toLocaleDateString('uk-UA');
  const activeItemsCount = blocks.reduce((acc, b) => {
    return acc + b.items.filter((i) => i.isActive !== false).length;
  }, 0);
  const totalScore = blocks.reduce((acc, b) => {
    return (
      acc +
      b.items
        .filter((i) => i.isActive !== false)
        .reduce((s, it) => s + (Number(it.maxScore) || 0), 0)
    );
  }, 0);

  let html = `<!DOCTYPE html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset='utf-8'>
  <title>Чек-лист стандартів мережі</title>
  <style>
    body { font-family: 'Calibri', 'Arial', sans-serif; font-size: 11pt; color: #1e293b; line-height: 1.4; margin: 20px; }
    h1 { font-size: 18pt; color: #1e3a8a; text-align: center; margin-bottom: 4px; }
    .subtitle { text-align: center; color: #64748b; font-size: 10pt; margin-bottom: 20px; }
    .summary-box { background-color: #f1f5f9; border: 1px solid #cbd5e1; padding: 12px; margin-bottom: 25px; border-radius: 6px; }
    .summary-box table { width: 100%; border-collapse: collapse; }
    .summary-box td { padding: 4px 8px; font-size: 10pt; }
    .block-header { background-color: #1e40af; color: white; padding: 8px 12px; font-size: 12pt; font-weight: bold; margin-top: 20px; border-radius: 4px 4px 0 0; }
    table.checklist { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
    table.checklist th { background-color: #e2e8f0; color: #334155; font-size: 10pt; font-weight: bold; padding: 8px; border: 1px solid #cbd5e1; text-align: left; }
    table.checklist td { padding: 8px; border: 1px solid #e2e8f0; font-size: 10pt; vertical-align: top; }
    .score-badge { font-weight: bold; color: #1e40af; text-align: center; }
    .archived { color: #94a3b8; font-style: italic; background-color: #f8fafc; }
    .footer { margin-top: 30px; font-size: 9pt; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 10px; }
  </style>
</head>
<body>
  <h1>ЧЕК-ЛИСТ СТАНДАРТІВ ТОРГОВИХ ТОЧОК</h1>
  <div class='subtitle'>Перелік питань та шкала оцінювання (стандарти мережі)</div>

  <div class='summary-box'>
    <table>
      <tr>
        <td><strong>Дата формування:</strong> ${today}</td>
        <td><strong>Всього активних питань:</strong> ${activeItemsCount}</td>
      </tr>
      <tr>
        <td><strong>Загальна шкала:</strong> 100 балів</td>
        <td><strong>Фактична сума активних балів:</strong> ${totalScore} балів</td>
      </tr>
    </table>
  </div>
`;

  blocks.forEach((block) => {
    const items = includeArchived
      ? block.items
      : block.items.filter((it) => it.isActive !== false);

    const blockMax = items.reduce(
      (s, it) => s + (it.isActive !== false ? Number(it.maxScore) || 0 : 0),
      0
    );

    html += `
  <div class='block-header'>
    Блок ${block.number}: ${block.title} (макс. ${blockMax} б.)
  </div>
  <table class='checklist'>
    <thead>
      <tr>
        <th style='width: 8%; text-align: center;'>№</th>
        <th style='width: 60%;'>Формулювання питання (критерій перевірки)</th>
        <th style='width: 14%; text-align: center;'>Макс. оцінка</th>
        <th style='width: 18%; text-align: center;'>Шкала балів</th>
      </tr>
    </thead>
    <tbody>
`;

    items.forEach((item) => {
      const isArchived = item.isActive === false;
      const scale = getScoreScaleDescription(item.maxScore);

      html += `
      <tr class='${isArchived ? 'archived' : ''}'>
        <td style='text-align: center; font-weight: bold;'>${item.number}</td>
        <td>
          ${item.text}
          ${isArchived ? " <span style='color: #ef4444;'>(В архіві)</span>" : ''}
        </td>
        <td class='score-badge'>${item.maxScore} б.</td>
        <td style='text-align: center; font-family: monospace; font-size: 9pt;'>${scale}</td>
      </tr>
`;
    });

    html += `
    </tbody>
  </table>
`;
  });

  html += `
  <div class='footer'>
    Документ згенеровано автоматично з системи «Аудит Торгових Точок» • Доступно адміністратору мережі
  </div>
</body>
</html>`;

  const blob = new Blob(['\uFEFF' + html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const fileDate = new Date().toISOString().slice(0, 10);
  link.setAttribute('download', `Чек_лист_питання_оцінки_${fileDate}.doc`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export checklist as formatted Plain Text (.txt)
 */
export function exportChecklistToTXT(
  blocks: AuditBlock[],
  includeArchived: boolean = false
): void {
  const today = new Date().toLocaleDateString('uk-UA');
  const lines: string[] = [];

  lines.push('================================================================================');
  lines.push('                  ЧЕК-ЛИСТ СТАНДАРТІВ ТОРГОВИХ ТОЧОК');
  lines.push('                     (Питання та бали оцінювання)');
  lines.push(`Дата експорту: ${today}`);
  lines.push('Шкала оцінювання: 100 балів');
  lines.push('================================================================================\n');

  blocks.forEach((block) => {
    const items = includeArchived
      ? block.items
      : block.items.filter((it) => it.isActive !== false);

    const blockMax = items.reduce(
      (s, it) => s + (it.isActive !== false ? Number(it.maxScore) || 0 : 0),
      0
    );

    lines.push(`БЛОК ${block.number}: ${block.title.toUpperCase()}`);
    lines.push(`Максимальний бал блоку: ${blockMax} балів`);
    lines.push('--------------------------------------------------------------------------------');

    items.forEach((item) => {
      const isArchived = item.isActive === false;
      const scale = getScoreScaleDescription(item.maxScore);

      lines.push(`[${item.number}] ${item.text}${isArchived ? ' (В АРХІВІ)' : ''}`);
      lines.push(`      Оцінка: макс. ${item.maxScore} б. | Варіанти балів: ${scale}`);
      lines.push('');
    });

    lines.push('');
  });

  const content = lines.join('\r\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const fileDate = new Date().toISOString().slice(0, 10);
  link.setAttribute('download', `Чек_лист_питання_оцінки_${fileDate}.txt`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
