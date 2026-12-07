export interface CategoryOption {
  id: string;
  en: string;
  ur: string;
}

export interface FilterTag {
  id: string;
  en: string;
  ur: string;
  keywords?: string;
}

export const DEFAULT_CATEGORY_OPTIONS: CategoryOption[] = [
  { id: 'Rice', en: 'Rice', ur: 'چاول' },
  { id: 'Pulses / Daal', en: 'Pulses / Daal', ur: 'دالیں' },
  { id: 'Spices', en: 'Spices / Masala', ur: 'کھلا مصالحہ' },
  { id: 'Dry Fruit', en: 'Dry Fruit', ur: 'خشک میوہ جات' },
  { id: 'Shan', en: 'Shan', ur: 'شان' },
  { id: 'National', en: 'National', ur: 'نیشنل' },
  { id: 'Oil & Ghee', en: 'Oil & Ghee', ur: 'تیل و گھی' },
  { id: 'Atta', en: 'Atta', ur: 'آٹا' },
  { id: 'Sugar', en: 'Sugar', ur: 'چینی' },
  { id: 'Basmati Classic', en: 'Basmati Classic', ur: 'باسمتی کلاسک' },
  { id: 'Long Grain', en: 'Long Grain / Kainat 1121', ur: 'کائنات ۱۱۲۱' },
  { id: 'Sella (Parboiled)', en: 'Sella (Parboiled)', ur: 'سیلا گولڈن' },
  { id: 'Broken / Tota', en: 'Broken / Tota', ur: 'ٹوٹا کوالٹی' },
  { id: 'Other', en: 'Other', ur: 'دیگر' }
];

export const DEFAULT_FILTER_TAGS: FilterTag[] = [
  { id: 'Rice', en: 'Rice', ur: 'چاول' },
  { id: 'Pulses', en: 'Pulses / Daal', ur: 'دالیں' },
  { id: 'Spices', en: 'Spices', ur: 'کھلا مصالحہ' },
  { id: 'DryFruit', en: 'Dry Fruit', ur: 'خشک میوہ جات' },
  { id: 'Shan', en: 'Shan', ur: 'شان' },
  { id: 'National', en: 'National', ur: 'نیشنل' },
  { id: 'Oil', en: 'Oil & Ghee', ur: 'تیل و گھی' },
  { id: 'Atta', en: 'Atta', ur: 'آٹا' },
  { id: 'Sugar', en: 'Sugar', ur: 'چینی' },
  { id: 'Other', en: 'Other', ur: 'دیگر' }
];

const STORAGE_KEY = 'ricecms_custom_categories';
const FILTER_TAGS_STORAGE_KEY = 'ricecms_filter_tags';

export const getCustomCategories = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveCustomCategory = (name: string): string[] => {
  const trimmed = name.trim();
  if (!trimmed) return getCustomCategories();

  const current = getCustomCategories();
  const existsInDefault = DEFAULT_CATEGORY_OPTIONS.some(
    (c) => c.id.toLowerCase() === trimmed.toLowerCase() || c.en.toLowerCase() === trimmed.toLowerCase()
  );

  if (!existsInDefault && !current.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
    const updated = [...current, trimmed];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to save custom category to localStorage', e);
    }
    return updated;
  }
  return current;
};

export const getInitialFilterTags = (): FilterTag[] => {
  try {
    const raw = localStorage.getItem(FILTER_TAGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore and use defaults
  }

  // Merge any previously saved custom categories into initial filter tags before 'Other'
  const customCats = getCustomCategories();
  if (customCats.length === 0) return DEFAULT_FILTER_TAGS;

  const extraTags: FilterTag[] = customCats
    .filter(
      (cat) =>
        !DEFAULT_FILTER_TAGS.some(
          (t) => t.id.toLowerCase() === cat.toLowerCase() || t.en.toLowerCase() === cat.toLowerCase()
        )
    )
    .map((cat) => ({ id: cat, en: cat, ur: cat }));

  const otherIndex = DEFAULT_FILTER_TAGS.findIndex((t) => t.id === 'Other');
  if (otherIndex >= 0) {
    return [
      ...DEFAULT_FILTER_TAGS.slice(0, otherIndex),
      ...extraTags,
      ...DEFAULT_FILTER_TAGS.slice(otherIndex)
    ];
  }
  return [...DEFAULT_FILTER_TAGS, ...extraTags];
};

export const saveFilterTagsToStorage = (tags: FilterTag[]): void => {
  try {
    localStorage.setItem(FILTER_TAGS_STORAGE_KEY, JSON.stringify(tags));
  } catch (e) {
    console.error('Failed to save filter tags to localStorage', e);
  }
};

const matchesBuiltInTag = (
  tagId: string,
  catRaw: string,
  nameRaw: string,
  urduRaw: string,
  brandRaw: string
): boolean | null => {
  const catLower = catRaw.toLowerCase();
  const nameLower = nameRaw.toLowerCase();
  const brandLower = brandRaw.toLowerCase();

  if (tagId === 'Rice') {
    return (
      catLower.includes('rice') ||
      catRaw.includes('چاول') ||
      catLower.includes('basmati') ||
      catLower.includes('kainat') ||
      catLower.includes('long grain') ||
      catLower.includes('sella') ||
      catLower.includes('broken')
    );
  }
  if (tagId === 'Pulses') {
    return catLower.includes('pulse') || catLower.includes('daal') || catRaw.includes('دال');
  }
  if (tagId === 'Spices') {
    return catLower.includes('spice') || catRaw.includes('مصالحہ');
  }
  if (tagId === 'DryFruit') {
    return (
      catLower.includes('dry') ||
      catLower.includes('fruit') ||
      catRaw.includes('میوہ') ||
      catRaw.includes('بادام') ||
      nameLower.includes('dry fruit') ||
      nameLower.includes('badam') ||
      nameLower.includes('almond') ||
      nameLower.includes('pista') ||
      nameLower.includes('kaju') ||
      nameLower.includes('cashew') ||
      nameLower.includes('kishmish') ||
      nameLower.includes('akhrot') ||
      nameLower.includes('walnut') ||
      nameLower.includes('anjeer') ||
      nameLower.includes('khajoor') ||
      Boolean(
        urduRaw &&
          (urduRaw.includes('بادام') ||
            urduRaw.includes('پستہ') ||
            urduRaw.includes('کاجو') ||
            urduRaw.includes('اخروٹ') ||
            urduRaw.includes('کشمش') ||
            urduRaw.includes('انجیر') ||
            urduRaw.includes('کھجور') ||
            urduRaw.includes('میوہ'))
      )
    );
  }
  if (tagId === 'Shan') {
    return (
      catLower.includes('shan') ||
      brandLower.includes('shan') ||
      nameLower.includes('shan') ||
      urduRaw.includes('شان')
    );
  }
  if (tagId === 'National') {
    return (
      catLower.includes('national') ||
      brandLower.includes('national') ||
      nameLower.includes('national') ||
      urduRaw.includes('نیشنل')
    );
  }
  if (tagId === 'Oil') {
    return (
      catLower.includes('oil') ||
      catLower.includes('ghee') ||
      catRaw.includes('تیل') ||
      catRaw.includes('گھی')
    );
  }
  if (tagId === 'Atta') {
    return (
      catLower.includes('atta') ||
      catRaw.includes('آٹا') ||
      catLower.includes('flour') ||
      nameLower.includes('atta') ||
      nameLower.includes('flour') ||
      urduRaw.includes('آٹا')
    );
  }
  if (tagId === 'Sugar') {
    return (
      catLower.includes('sugar') ||
      catRaw.includes('چینی') ||
      catLower.includes('shakar') ||
      catRaw.includes('شکر') ||
      nameLower.includes('sugar') ||
      nameLower.includes('cheeni') ||
      nameLower.includes('shakar') ||
      urduRaw.includes('چینی') ||
      urduRaw.includes('شکر')
    );
  }
  return null;
};

export const matchesFilterTag = (
  tag: FilterTag,
  fields: {
    category?: string;
    name?: string;
    urduName?: string;
    brand?: string;
    badgeLabel?: string;
  },
  allTags: FilterTag[] = DEFAULT_FILTER_TAGS
): boolean => {
  const catRaw = fields.category || '';
  const nameRaw = fields.name || '';
  const urduRaw = fields.urduName || '';
  const brandRaw = fields.brand || '';
  const badgeRaw = fields.badgeLabel || '';

  if (tag.id === 'Other') {
    const catLower = catRaw.toLowerCase();
    if (catLower.includes('other') || catRaw.includes('دیگر')) return true;
    const matchedAnyOtherTag = allTags
      .filter((t) => t.id !== 'Other')
      .some((t) => matchesFilterTag(t, fields, allTags));
    return !matchedAnyOtherTag;
  }

  // If custom keywords are explicitly configured on the tag, prioritize them along with built-in rules
  const builtInResult = matchesBuiltInTag(tag.id, catRaw, nameRaw, urduRaw, brandRaw);
  if (builtInResult) return true;

  const haystack = `${catRaw} ${nameRaw} ${urduRaw} ${brandRaw} ${badgeRaw}`.toLowerCase();

  // Check explicit comma-separated keywords if provided
  if (tag.keywords && tag.keywords.trim()) {
    const kwList = tag.keywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k.length > 0);
    if (kwList.some((kw) => haystack.includes(kw))) return true;
  }

  // Match tag's English / Urdu names or split tokens (e.g. "Pasta / Mecroni" -> ["pasta", "mecroni"])
  const enLower = tag.en.trim().toLowerCase();
  const urLower = tag.ur.trim().toLowerCase();
  if (enLower && haystack.includes(enLower)) return true;
  if (urLower && haystack.includes(urLower)) return true;

  const tokens = tag.en
    .split(/[/&,]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);
  if (tokens.some((tok) => haystack.includes(tok))) return true;

  return false;
};
