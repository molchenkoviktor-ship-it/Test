/**
 * Date period calculation and formatting utilities
 */

export type PeriodType =
  | 'current_month'
  | 'prev_month'
  | 'last_30_days'
  | 'quarter'
  | 'all'
  | 'custom';

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  label: string;
}

/**
 * Format a Date object to YYYY-MM-DD in local time
 */
export function formatDateToISO(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Get Ukrainian month name in genitive / nominative
 */
export const UKRAINIAN_MONTHS = [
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
 * Calculate date range for a given period preset
 */
export function getDateRangeForPeriod(
  period: PeriodType,
  customStart?: string,
  customEnd?: string,
  referenceDate: Date = new Date()
): DateRange {
  const now = new Date(referenceDate);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed

  switch (period) {
    case 'current_month': {
      const firstDay = new Date(currentYear, currentMonth, 1);
      const lastDay = new Date(currentYear, currentMonth + 1, 0);
      const monthName = UKRAINIAN_MONTHS[currentMonth];
      return {
        startDate: formatDateToISO(firstDay),
        endDate: formatDateToISO(lastDay),
        label: `${monthName} ${currentYear} (поточний місяць)`,
      };
    }

    case 'prev_month': {
      const firstDay = new Date(currentYear, currentMonth - 1, 1);
      const lastDay = new Date(currentYear, currentMonth, 0);
      const prevMonthIdx = firstDay.getMonth();
      const prevYear = firstDay.getFullYear();
      const monthName = UKRAINIAN_MONTHS[prevMonthIdx];
      return {
        startDate: formatDateToISO(firstDay),
        endDate: formatDateToISO(lastDay),
        label: `${monthName} ${prevYear} (минулий місяць)`,
      };
    }

    case 'last_30_days': {
      const start = new Date(now);
      start.setDate(start.getDate() - 30);
      return {
        startDate: formatDateToISO(start),
        endDate: formatDateToISO(now),
        label: 'Останні 30 днів',
      };
    }

    case 'quarter': {
      const quarterIdx = Math.floor(currentMonth / 3);
      const firstDay = new Date(currentYear, quarterIdx * 3, 1);
      const lastDay = new Date(currentYear, (quarterIdx + 1) * 3, 0);
      return {
        startDate: formatDateToISO(firstDay),
        endDate: formatDateToISO(lastDay),
        label: `${quarterIdx + 1}-й квартал ${currentYear}`,
      };
    }

    case 'custom': {
      return {
        startDate: customStart || formatDateToISO(now),
        endDate: customEnd || formatDateToISO(now),
        label: `З ${customStart || '...'} по ${customEnd || '...'}`,
      };
    }

    case 'all':
    default: {
      return {
        startDate: '',
        endDate: '',
        label: 'Весь масив (за весь час)',
      };
    }
  }
}

/**
 * Filter an array of records by date range
 */
export function isDateInRange(dateStr: string, startDate?: string, endDate?: string): boolean {
  if (!dateStr) return true;
  if (startDate && dateStr < startDate) return false;
  if (endDate && dateStr > endDate) return false;
  return true;
}
