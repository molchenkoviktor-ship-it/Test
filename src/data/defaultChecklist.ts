import { AuditBlock } from '../types/audit';

export const INITIAL_CHECKLIST_TEMPLATE: AuditBlock[] = [
  {
    id: 1,
    number: '1',
    title: "Екстер'єр та вхідна група",
    maxScore: 15,
    items: [
      {
        id: '1.1',
        number: '1.1',
        text: 'Чистота фасаду, вхідної зони та території (відсутність сміття, наявність чистої урни).',
        maxScore: 5,
        score: 5,
        comment: '',
      },
      {
        id: '1.2',
        number: '1.2',
        text: 'Світлова вивіска: справність вивіски, підсвічування та світлової навігації (або графік роботи).',
        maxScore: 5,
        score: 5,
        comment: '',
        kioskKey: 'signage',
      },
      {
        id: '1.3',
        number: '1.3',
        text: 'Відсутність несанкціонованої реклами на фасаді та вікнах, охайність зовнішнього вигляду.',
        maxScore: 5,
        score: 5,
        comment: '',
      },
    ],
  },
  {
    id: 2,
    number: '2',
    title: 'Торговий зал, обладнання та атмосфера',
    maxScore: 15,
    items: [
      {
        id: '2.1',
        number: '2.1',
        text: 'Чистота залу: підлога, вітрини, касова зона чисті та охайні.',
        maxScore: 3,
        score: 3,
        comment: '',
      },
      {
        id: '2.2',
        number: '2.2',
        text: 'Підсобні приміщення: порядок, чистота, відсутність захаращення.',
        maxScore: 3,
        score: 3,
        comment: '',
        kioskKey: 'backroom',
      },
      {
        id: '2.3',
        number: '2.3',
        text: 'Каво-машина: справність, чистота робочої зони та піддону, наявність розхідників.',
        maxScore: 3,
        score: 3,
        comment: '',
        kioskKey: 'coffee_machine',
      },
      {
        id: '2.4',
        number: '2.4',
        text: 'Холодильне обладнання: справність, чистота вітрин/холодильників, температурний режим.',
        maxScore: 3,
        score: 3,
        comment: '',
        kioskKey: 'fridge',
      },
      {
        id: '2.5',
        number: '2.5',
        text: 'Атмосфера та обладнання: відсутність сторонніх запахів, справність печей, актуальні POS-матеріали.',
        maxScore: 3,
        score: 3,
        comment: '',
      },
    ],
  },
  {
    id: 3,
    number: '3',
    title: 'Товар, викладка та безпека (ХАССП)',
    maxScore: 30,
    items: [
      {
        id: '3.1',
        number: '3.1',
        text: 'ХБІ, допік та супутні товари в наявності згідно з планограмою, викладка наповнена.',
        maxScore: 10,
        score: 10,
        comment: '',
      },
      {
        id: '3.2',
        number: '3.2',
        text: 'На всі позиції є коректні цінники (ціна відповідає обліковій системі).',
        maxScore: 5,
        score: 5,
        comment: '',
      },
      {
        id: '3.3',
        number: '3.3',
        text: 'Ротація та терміни (FEFO): товар відповідає строкам придатності, упаковка ціла.',
        maxScore: 10,
        score: 10,
        comment: '',
      },
      {
        id: '3.4',
        number: '3.4',
        text: 'Протермінована продукція та брак зберігаються окремо згідно з нормами ХАССП.',
        maxScore: 5,
        score: 5,
        comment: '',
      },
    ],
  },
  {
    id: 4,
    number: '4',
    title: 'Персонал, сервіс та активні продажі',
    maxScore: 25,
    items: [
      {
        id: '4.1',
        number: '4.1',
        text: 'Зовнішній вигляд: чиста корпоративна форма, бейдж, охайність (зачіска, руки).',
        maxScore: 5,
        score: 5,
        comment: '',
      },
      {
        id: '4.2',
        number: '4.2',
        text: 'Стандарти сервісу: привітність, зоровий контакт, привітання/прощання з посмішкою.',
        maxScore: 5,
        score: 5,
        comment: '',
      },
      {
        id: '4.3',
        number: '4.3',
        text: 'Активні продажі: пропонування супутніх товарів (наприклад, кави до випічки), знання асортименту.',
        maxScore: 10,
        score: 10,
        comment: '',
      },
      {
        id: '4.4',
        number: '4.4',
        text: 'Знання планових показників зміни та фокусних завдань.',
        maxScore: 5,
        score: 5,
        comment: '',
      },
    ],
  },
  {
    id: 5,
    number: '5',
    title: 'Касова дисципліна',
    maxScore: 15,
    items: [
      {
        id: '5.1',
        number: '5.1',
        text: 'Технічна готовність: каса, банківський термінал та сканер справні.',
        maxScore: 5,
        score: 5,
        comment: '',
      },
      {
        id: '5.2',
        number: '5.2',
        text: 'Фінансова дисципліна: готівка в касі чітко співпадає з Х-звітом.',
        maxScore: 5,
        score: 5,
        comment: '',
      },
      {
        id: '5.3',
        number: '5.3',
        text: "Обслуговування операції: кожному покупцю обов'язково видається фіскальний/касовий чек.",
        maxScore: 5,
        score: 5,
        comment: '',
      },
    ],
  },
];

export function createEmptyChecklist(template?: AuditBlock[]): AuditBlock[] {
  const base = template && template.length > 0 ? template : INITIAL_CHECKLIST_TEMPLATE;
  const cloned: AuditBlock[] = JSON.parse(JSON.stringify(base));
  // Only active questions are populated for new audits (inactive questions remain for historical audits)
  return cloned.map((block) => {
    const activeItems = block.items.filter((it) => it.isActive !== false);
    return {
      ...block,
      maxScore: activeItems.reduce((sum, it) => sum + (Number(it.maxScore) || 0), 0),
      items: activeItems.map((it) => ({
        ...it,
        score: Number(it.maxScore) || 0,
        comment: '',
        photos: [],
        isExcluded: Boolean(it.isExcluded),
      })),
    };
  });
}

export function calculateAuditTotals(blocks: AuditBlock[]) {
  let totalScore = 0;
  let totalMax = 0;

  const blockSummaries = blocks.map((b) => {
    // Crucial rule: Exclude both archived (isActive === false) AND excluded items (isExcluded === true, e.g. Kiosk format)
    const validItems = b.items.filter((item) => item.isActive !== false && !item.isExcluded);
    const actualScore = validItems.reduce((sum, item) => sum + (Number(item.score) || 0), 0);
    const maxScore = validItems.reduce((sum, item) => sum + (Number(item.maxScore) || 0), 0);
    totalScore += actualScore;
    totalMax += maxScore;
    return {
      blockId: b.id,
      blockNumber: b.number,
      blockTitle: b.title,
      maxScore,
      actualScore,
      percentage: maxScore > 0 ? Math.round((actualScore / maxScore) * 100) : 0,
    };
  });

  const percentage = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

  return {
    totalScore,
    totalMax,
    percentage,
    blockSummaries,
  };
}

export interface KioskRuleConfig {
  key: 'signage' | 'coffee_machine' | 'fridge' | 'backroom';
  title: string;
  description: string;
  defaultBlockId: number;
}

export const KIOSK_RULES: KioskRuleConfig[] = [
  {
    key: 'signage',
    title: 'Світлова вивіска',
    description: 'Світлова вивіска, освітлення та зовнішня підсвітка фасаду',
    defaultBlockId: 1,
  },
  {
    key: 'coffee_machine',
    title: 'Каво-машина',
    description: 'Кавовий апарат, зона кавомашини та супутні розхідники',
    defaultBlockId: 2,
  },
  {
    key: 'fridge',
    title: 'Холодильне обладнання',
    description: 'Холодильні та морозильні вітрини, температурний режим',
    defaultBlockId: 2,
  },
  {
    key: 'backroom',
    title: 'Підсобні приміщення',
    description: 'Підсобні та складські кімнати, службові зони',
    defaultBlockId: 2,
  },
];

export const ALL_KIOSK_KEYS: Array<'signage' | 'coffee_machine' | 'fridge' | 'backroom'> = [
  'signage',
  'coffee_machine',
  'fridge',
  'backroom',
];

/**
 * Checks whether a given checklist item corresponds to a specific kiosk key.
 */
export function itemMatchesKioskKey(
  item: { text?: string; kioskKey?: string; number?: string },
  key: string
): boolean {
  if (item.kioskKey === key) return true;
  const text = (item.text || '').toLowerCase();
  if (key === 'signage') {
    return text.includes('вивіска') || text.includes('світлова') || item.number === '1.2';
  }
  if (key === 'coffee_machine') {
    return text.includes('кавомаш') || text.includes('каво-маш') || (text.includes('кав') && text.includes('апарат'));
  }
  if (key === 'fridge') {
    return text.includes('холодильн') || text.includes('морозильн');
  }
  if (key === 'backroom') {
    return text.includes('підсобн');
  }
  return false;
}

/**
 * Check if store name or number refers to a Kiosk format
 */
export function isStoreFormatKiosk(nameOrNumber: string): boolean {
  if (!nameOrNumber) return false;
  const s = nameOrNumber.toLowerCase();
  return (
    s.includes('кіоск') ||
    s.includes('киоск') ||
    s.includes('павільйон') ||
    s.includes('павильон') ||
    s.includes('якiоск') ||
    s.includes('нкіоск')
  );
}

export function getGradeTier(percentage: number): {
  key: 'excellent' | 'good' | 'satisfactory' | 'critical';
  label: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
} {
  if (percentage >= 90) {
    return {
      key: 'excellent',
      label: 'Відмінно (Вищий стандарт)',
      badgeBg: 'bg-[#ECFDF5]',
      badgeText: 'text-[#059669]',
      borderColor: 'border-[#A7F3D0]',
    };
  }
  if (percentage >= 75) {
    return {
      key: 'good',
      label: 'Добре (Стандарт витримано)',
      badgeBg: 'bg-[#EFF6FF]',
      badgeText: 'text-[#2563EB]',
      borderColor: 'border-[#BFDBFE]',
    };
  }
  if (percentage >= 60) {
    return {
      key: 'satisfactory',
      label: 'Задовільно (Потрібні виправлення)',
      badgeBg: 'bg-[#FFFBEB]',
      badgeText: 'text-[#D97706]',
      borderColor: 'border-[#FDE68A]',
    };
  }
  return {
    key: 'critical',
    label: 'Критично (Потрібен повторний аудит)',
    badgeBg: 'bg-[#FEF2F2]',
    badgeText: 'text-[#DC2626]',
    borderColor: 'border-[#FECACA]',
  };
}

