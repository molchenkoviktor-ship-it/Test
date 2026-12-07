export interface StoreDirectoryItem {
  id?: string;
  factory: string;
  storeName: string; // e.g. "Кіоск №7 с.Нові Петрівці, вул.Свято-Покровська (це..."
  storeNumber?: string; // e.g. "Кіоск №7" or "7" or "ФМ №12"
  city?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  gpsAccuracy?: number;
  gpsUpdatedAt?: string;
  isCustom?: boolean;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export const FACTORIES = [
  'ТОВ "Перший столичний хлібозавод"',
  'ТДВ "Івано-Франківський хлібокомбінат"',
  'ТОВ "БЕРДИЧІВСЬКИЙ ХЛІБОЗАВОД"',
  'ПрАТ "ТЕРЕМНО ХЛІБ"',
];

// Helper to extract city/town accurately based on store address and factory
export function extractCityFromStore(raw: string, factory?: string): string {
  if (!raw) return '';

  // 1. Known cities & settlements across the retail network (sorted longest first for compound names)
  const knownCities = [
    // Multi-word and compound names
    'Нові Петрівці', 'Старі Петрівці', 'Велика Димерка', 'Вища Дубечня', 'Нижня Дубечня',
    'Клавдієво-Тарасове', 'Камінь-Каширський', 'Івано-Франківськ',
    // Kyiv region (PSHZ)
    'Київ', 'Вишгород', 'Буча', 'Ірпінь', 'Обухів', 'Катюжанка', 'Литвинівка',
    'Десна', 'Феневичі', 'Коцюбинське', 'Красилівка', 'Лебедівка', 'Зазим\'є', 'Дружиня',
    'Бородянка', 'Петрушки', 'Жукин', 'Новосілки', 'Шпитьки', 'Димер',
    'Немішаєве', 'Немішаєво', 'Гаврилівка', 'Требухів', 'Білогородка',
    'Микуличі', 'Козаровичі', 'Калита', 'Горенка', 'Дмитрівка', 'Ворзель', 'Бабинці',
    'Козинці', 'Гостомель', 'Гореничі', 'Богданівка', 'Воропаїв', 'Хотянівка', 'Дзвінкове',
    // Ivano-Frankivsk region (IFHK)
    'Калуш', 'Коломия', 'Бурштин', 'Галич', 'Надвірна', 'Делятин',
    'Богородчани', 'Болехів', 'Яремче', 'Долина', 'Тлумач', 'Косів', 'Обертин', 'Тисмениця',
    'Дзвиняч', 'Верховина', 'Ворохта', 'Загвіздя',
    // Berdychiv region (BERD)
    'Бердичів', 'Житомир', 'Гришківці', 'Любар', 'Новогуйвинське', 'Озерне', 'Половецьке',
    'Ружин', 'Чуднів', 'Малин', 'Козятин', 'Звягель', 'Черняхів',
    // Volyn region (TERM)
    'Луцьк', 'Ковель', 'Володимир', 'Горохів', 'Любомль', 'Рожище',
    'Війниця', 'Затурці', 'Колки', 'Маневичі', 'Мар\'янівка', 'Олика', 'Острожець', 'Переспа',
    'Торчин', 'Ківерці', 'Нововолинськ', 'Шацьк', 'Ратне'
  ];

  for (const kc of knownCities) {
    const escaped = kc.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    const regex = new RegExp(`(?:^|[\\s,._\\(\\/-])${escaped}(?:$|[\\s,._\\)\\/-])`, 'i');
    if (regex.test(raw)) {
      return kc;
    }
  }

  // 2. Parenthetical town names, e.g. "(Бердичів, ...)", "(Івано-Франківськ, ...)", "(Бурштин, ...)", "(Коломия, ...)"
  const parenMatch = raw.match(/\(\s*(?:м\.|с\.|смт\.)?\s*([А-Яа-яЄ-їІіЇї'`\-\s]+?)(?:,|\s+вул|\s+просп|\s+пл|\s+майдан|\s+ринок|\s+АС|\s+буд|\)|$)/);
  if (parenMatch && parenMatch[1]) {
    const candidate = parenMatch[1].trim();
    if (candidate.length >= 2 && !/^\d+$/.test(candidate) && !/^(центр|базар|ринок|це|не оцінюється)$/i.test(candidate)) {
      return candidate;
    }
  }

  // 3. Explicit prefixes like "м.Київ", "м. Луцьк", "с.Нові Петрівці", "смт. Десна", "с.м.т.Буча", "селище Колки"
  const prefixMatch = raw.match(/(?:^|[\s,_\(])(?:м\.|с\.|смт\.|с\.м\.т\.|селище)\s*([А-Яа-яЄ-їІіЇї'`\-]+)/i);
  if (prefixMatch && prefixMatch[1]) {
    const found = prefixMatch[1].trim();
    if (found.length >= 2 && !/^(вул|просп|майдан|буд|ринок|базар)$/i.test(found)) {
      return found;
    }
  }

  // 4. Special abbreviations like "Ж.вул", "Ж. Майдан", "Ж. проспект" in Berdychiv list -> Житомир
  if (/(?:^|[\s,])Ж\.\s*(?:вул|Майдан|проспект)/i.test(raw)) {
    return 'Житомир';
  }

  // 5. Default by factory if still no city found in text
  if (factory) {
    if (factory.includes('БЕРДИЧІВСЬКИЙ')) return 'Бердичів';
    if (factory.includes('Перший столичний')) return 'Київ';
    if (factory.includes('Івано-Франківський')) return 'Івано-Франківськ';
    if (factory.includes('ТЕРЕМНО')) return 'Луцьк';
  }

  return '';
}

// Helper to extract store number, city and street if possible
export function parseStoreAddress(raw: string, factory?: string): { storeNumber: string; shortName: string; city: string; address: string } {
  let storeNumber = '';
  let shortName = raw;
  let city = extractCityFromStore(raw, factory);
  let address = raw;

  // Check prefix with actual number:
  // "Кіоск №...", "нКіоск № 1", "ФМ №...", "нФМ №1", "ЯКіоск №...", "АС-...", "Крамниця-кафе ... №-1", "Магазин №..."
  const matchNum = raw.match(/^(?:н?Кіоск\s*№?\s*\d+[а-яА-Яa-zA-Z]?|н?ФМ\s*№?\s*\d+|ЯКіоск\s*№?\s*\d+|Кіоск-павільйон\s*№?\s*\d+|АС-[^\s,]+|Крамниця-кафе[^\d]*№?-?\s*\d+|Магазин\s*№?\s*\d+|Павільйон\s*№?\s*\d+|нДністровська-ринок\s*\d+)/i);
  if (matchNum) {
    // Clean leading "н" if present in IFHK names: "нКіоск № 1" -> "Кіоск №1"
    let clean = matchNum[0].trim();
    if (clean.startsWith('нКіоск') || clean.startsWith('нФМ') || clean.startsWith('нДністровська')) {
      clean = clean.substring(1).trim();
    }
    storeNumber = clean;
  }

  return {
    storeNumber,
    shortName,
    city,
    address: raw,
  };
}

export function getStandardStoreId(item: { factory: string; storeName: string }, index: number): string {
  // Deterministic clean ID for factory + name
  const rawKey = `${item.factory}_${item.storeName}`.replace(/[^a-zA-Z0-9а-яА-ЯіїєґІЇЄҐ]/g, '_').slice(0, 50);
  return `std_${index}_${rawKey}`;
}

/**
 * Merges standard baseline stores with custom added or admin-edited stores from cloud/storage
 */
export function getMergedStores(
  defaultStores: StoreDirectoryItem[],
  customStores: StoreDirectoryItem[]
): StoreDirectoryItem[] {
  const customMap = new Map<string, StoreDirectoryItem>();
  const nameFactoryMap = new Map<string, StoreDirectoryItem>();

  for (const cs of customStores) {
    if (cs.id) {
      customMap.set(cs.id, cs);
    }
    const key = `${cs.factory.trim().toLowerCase()}:::${cs.storeName.trim().toLowerCase()}`;
    nameFactoryMap.set(key, cs);
  }

  const result: StoreDirectoryItem[] = [];
  const handledCustomIds = new Set<string>();

  // Process baseline directory stores
  defaultStores.forEach((def, idx) => {
    const id = def.id || getStandardStoreId(def, idx);
    const key = `${def.factory.trim().toLowerCase()}:::${def.storeName.trim().toLowerCase()}`;

    const override = customMap.get(id) || nameFactoryMap.get(key);
    if (override) {
      result.push({
        ...override,
        id: override.id || id,
        isCustom: override.isCustom ?? false,
      });
      if (override.id) handledCustomIds.add(override.id);
    } else {
      const parsed = parseStoreAddress(def.storeName, def.factory);
      result.push({
        ...def,
        id,
        storeNumber: def.storeNumber || parsed.storeNumber || '',
        city: def.city || parsed.city || '',
        address: def.address || parsed.address || def.storeName,
        isCustom: false,
      });
    }
  });

  // Append new custom stores added by users
  for (const cs of customStores) {
    if (cs.id && handledCustomIds.has(cs.id)) continue;
    const key = `${cs.factory.trim().toLowerCase()}:::${cs.storeName.trim().toLowerCase()}`;
    if (nameFactoryMap.has(key) && result.some((r) => r.storeName === cs.storeName && r.factory === cs.factory)) {
      continue;
    }
    result.unshift({
      ...cs,
      id: cs.id || `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      isCustom: true,
    });
  }

  return result;
}
