/**
 * منابع شعر چندزبانه از Wikisource
 * ====================================
 * پشتیبانی از ۹ زبان: انگلیسی، فرانسوی، آلمانی، اسپانیایی، پرتغالی،
 * ایتالیایی، عربی، چینی، ژاپنی، فارسی
 */

export interface LanguageSource {
  code: string;          // کد زبان
  name: string;          // نام فارسی
  flag: string;          // ایموجی پرچم
  wikisource: string;    // دامنه wikisource (مثلاً en.wikisource.org)
  category: string;      // دسته‌بندی شعر
  apiLang: string;       // کد زبان برای ترجمه
  sampleAuthors?: string[]; // نویسندگان معروف برای نمونه
}

export const LANGUAGE_SOURCES: Record<string, LanguageSource> = {
  en: {
    code: "en",
    name: "انگلیسی",
    flag: "🇬🇧",
    wikisource: "en.wikisource.org",
    category: "Category:Poems",
    apiLang: "en",
    sampleAuthors: ["Shakespeare", "Dickinson", "Frost", "Whitman", "Yeats"],
  },
  fr: {
    code: "fr",
    name: "فرانسوی",
    flag: "🇫🇷",
    wikisource: "fr.wikisource.org",
    category: "Catégorie:Poèmes",
    apiLang: "fr",
    sampleAuthors: ["Baudelaire", "Rimbaud", "Verlaine", "Hugo", "Apollinaire"],
  },
  de: {
    code: "de",
    name: "آلمانی",
    flag: "🇩🇪",
    wikisource: "de.wikisource.org",
    category: "Kategorie:Gedicht",
    apiLang: "de",
    sampleAuthors: ["Rilke", "Goethe", "Heine", "Hesse", "Celan"],
  },
  es: {
    code: "es",
    name: "اسپانیایی",
    flag: "🇪🇸",
    wikisource: "es.wikisource.org",
    category: "Categoría:Poesía",
    apiLang: "es",
    sampleAuthors: ["Neruda", "Lorca", "Borges", "Machado", "Darío"],
  },
  pt: {
    code: "pt",
    name: "پرتغالی",
    flag: "🇵🇹",
    wikisource: "pt.wikisource.org",
    category: "Categoria:Poemas",
    apiLang: "pt",
    sampleAuthors: ["Pessoa", "Camões", "Drummond", "Vinicius"],
  },
  it: {
    code: "it",
    name: "ایتالیایی",
    flag: "🇮🇹",
    wikisource: "it.wikisource.org",
    category: "Categoria:Poesie",
    apiLang: "it",
    sampleAuthors: ["Dante", "Petrarca", "Leopardi", "Montale", "Ungaretti"],
  },
  ar: {
    code: "ar",
    name: "عربی",
    flag: "🇸🇦",
    wikisource: "ar.wikisource.org",
    category: "تصنيف:شعر",
    apiLang: "ar",
    sampleAuthors: ["المتنبي", "أبو تمام", "البوصيري", "جبران"],
  },
  zh: {
    code: "zh",
    name: "چینی",
    flag: "🇨🇳",
    wikisource: "zh.wikisource.org",
    category: "Category:詩",
    apiLang: "zh",
    sampleAuthors: ["李白", "杜甫", "白居易", "苏轼"],
  },
  ja: {
    code: "ja",
    name: "ژاپنی",
    flag: "🇯🇵",
    wikisource: "ja.wikisource.org",
    category: "Category:詩",
    apiLang: "ja",
    sampleAuthors: ["芭蕉", "一茶", "清少納言"],
  },
  fa: {
    code: "fa",
    name: "فارسی (ترجمه نیازی نیست)",
    flag: "🇮🇷",
    wikisource: "fa.wikisource.org",
    category: "رده:شعر",
    apiLang: "fa",
    sampleAuthors: ["حافظ", "سعدی", "مولوی", "فردوسی", "نظامی"],
  },
};

export const ALL_LANGUAGES = Object.values(LANGUAGE_SOURCES);

/**
 * دریافت منبع زبان با کد
 */
export function getLanguageSource(code: string): LanguageSource | null {
  return LANGUAGE_SOURCES[code] || null;
}
