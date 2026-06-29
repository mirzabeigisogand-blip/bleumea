/**
 * واکشی اشعار از Wikisource - پشتیبانی از ۹ زبان
 * ====================================================
 *
 * روند:
 * 1. دریافت لیست صفحات از دسته‌بندی شعر هر زبان
 * 2. انتخاب تصادفی چند صفحه
 * 3. دریافت محتوای هر صفحه
 * 4. اعتبارسنجی به عنوان شعر واقعی
 * 5. استخراج عنوان، نویسنده و خطوط شعر
 */

import { LanguageSource } from "./languages";

export interface Poem {
  id: string;
  title: string;
  author: string;
  lines: string[];
  language: string;
  source: string;
  url?: string;
  translatedLines: string[];
  translationNote?: string;
}

interface FetchOptions {
  limit: number;
  query?: string;
  signal?: AbortSignal;
}

// طبق https://meta.wikimedia.org/wiki/User-Agent_policy
const UA = "PoetryFinderBot/1.0 (https://poetry-finder.local; contact@example.com) Next.js/16";

/**
 * واکشی لیست عناوین شعر از دسته‌بندی Wikisource
 */
async function fetchCategoryMembers(
  source: LanguageSource,
  limit: number,
  signal?: AbortSignal
): Promise<Array<{ title: string; pageid: number }>> {
  const url = `https://${source.wikisource}/w/api.php`;
  const params = new URLSearchParams({
    action: "query",
    list: "categorymembers",
    cmtitle: source.category,
    cmlimit: String(Math.min(limit * 4, 50)),
    cmtype: "page",
    cmnamespace: "0",
    format: "json",
  });

  const resp = await fetch(`${url}?${params.toString()}`, {
    headers: {
      "User-Agent": UA,
      "Accept": "application/json",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal,
  });

  if (!resp.ok) {
    throw new Error(`Wikisource API ${resp.status}`);
  }

  const data = await resp.json();
  const members = data?.query?.categorymembers || [];
  return members.map((m: any) => ({ title: m.title, pageid: m.pageid }));
}

/**
 * جستجو در Wikisource با کلمه کلیدی
 */
async function searchWikisource(
  source: LanguageSource,
  query: string,
  limit: number,
  signal?: AbortSignal
): Promise<Array<{ title: string; pageid: number }>> {
  const url = `https://${source.wikisource}/w/api.php`;
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query,
    srnamespace: "0",
    srlimit: String(Math.min(limit * 3, 30)),
    format: "json",
  });

  const resp = await fetch(`${url}?${params.toString()}`, {
    headers: {
      "User-Agent": UA,
      "Accept": "application/json",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal,
  });

  if (!resp.ok) {
    throw new Error(`Wikisource search ${resp.status}`);
  }

  const data = await resp.json();
  const results = data?.query?.search || [];
  return results.map((s: any) => ({ title: s.title, pageid: s.pageid }));
}

/**
 * دریافت محتوای کامل صفحه شعر
 */
async function fetchPageContent(
  source: LanguageSource,
  pageTitle: string,
  signal?: AbortSignal
): Promise<string> {
  const url = `https://${source.wikisource}/w/api.php`;
  const params = new URLSearchParams({
    action: "parse",
    page: pageTitle,
    prop: "wikitext",
    format: "json",
  });

  const resp = await fetch(`${url}?${params.toString()}`, {
    headers: {
      "User-Agent": UA,
      "Accept": "application/json",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal,
  });

  if (!resp.ok) {
    throw new Error(`Wikisource page ${resp.status}`);
  }

  const data = await resp.json();
  return data?.parse?.wikitext?.["*"] || "";
}

/**
 * استخراج شعر از wikitext - جدا کردن عنوان، نویسنده و خطوط شعر
 */
function extractPoemFromWikitext(
  wikitext: string,
  pageTitle: string,
  source: LanguageSource
): { title: string; author: string; lines: string[] } | null {
  if (!wikitext || wikitext.length < 50) return null;

  // استخراج نویسنده از {{header | author = ...}} یا {{مرکز|نویسنده=...}}
  let author = "";
  const headerAuthorMatch = wikitext.match(
    /\|\s*(?:author|override_author|نویسنده)\s*=\s*([^|\}\n]+)/i
  );
  if (headerAuthorMatch) {
    author = headerAuthorMatch[1].trim();
  }
  if (!author) {
    // سعی کن از الگوی "by Author" پیدا کن
    const byAuthorMatch = wikitext.match(/\[\[Author:([^\]]+)\]\]/);
    if (byAuthorMatch) {
      author = byAuthorMatch[1].trim();
    }
  }

  // حذف تمام توابع و الگوهای ویکی
  let text = wikitext;

  // اولویت ۱: استخراج از <poem>...</poem> (مطمئن‌ترین راه)
  const poemBlocks: string[] = [];
  const poemRegex = /<poem[^>]*>([\s\S]*?)<\/poem>/gi;
  let match;
  while ((match = poemRegex.exec(text)) !== null) {
    const block = match[1].trim();
    if (block.length > 20) {
      poemBlocks.push(block);
    }
  }

  if (poemBlocks.length > 0) {
    text = poemBlocks.join("\n\n");
  } else {
    // اولویت ۲: استفاده از کل صفحه بعد از حذف header و الگوها
    text = text.replace(/\{\{header[\s\S]*?\}\}/i, "");
    text = text.replace(/\{\{(?:similar|versions|authority control|translation license|DEFAULTSORT|page-break)[^}]*\}\}/gi, "");
    text = text.replace(/<pages[^>]*\/>/gi, "");
    text = text.replace(/<page-break[^>]*\/?>/gi, "");
    text = text.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "");
    text = text.replace(/\[\[(?:File|Category|Catégorie|Kategorie|Categoria|تصنيف|分类|رده):[^\]]*\]\]/gi, "");
    text = text.replace(/\{\{[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}/gis, "");
    text = text.replace(/\[\[(?:[^\|\]]*\|)?([^\]]+)\]\]/g, "$1");
    text = text.replace(/<[^>]+>/g, "");
    text = text.replace(/^==+[^=]+==+$/gm, "");
    text = text.replace(/^----+$/gm, "");
  }

  // پاکسازی خط به خط
  const rawLines = text.split("\n");
  const lines: string[] = [];

  for (const line of rawLines) {
    let cleaned = line;
    // حذف لینک‌های ویکی
    cleaned = cleaned.replace(/\[\[(?:[^\|\]]*\|)?([^\]]+)\]\]/g, "$1");
    // حذف '''bold''' و ''italic''
    cleaned = cleaned.replace(/'{2,3}/g, "");
    // حذف تگ‌های HTML
    cleaned = cleaned.replace(/<[^>]+>/g, "");
    // حذف توابع {{...}}
    cleaned = cleaned.replace(/\{\{[^}]*\}\}/g, "");
    // حذف &nbsp;
    cleaned = cleaned.replace(/&nbsp;/g, " ");
    // trim
    cleaned = cleaned.trim();

    // رد کردن خطوطی که نشانه صفحه توضیحات هستن
    if (!cleaned) {
      // خط خالی رو نگه دار (در شعر مهمه) ولی فقط اگه قبلی پر هست
      if (lines.length > 0 && lines[lines.length - 1]) {
        lines.push("");
      }
      continue;
    }

    // خطوطی که فقط نشانه‌های ویکی هستن رو رد کن
    if (/^\[\[(Category|File|Author):/i.test(cleaned)) continue;
    if (/^\{\{(DEFAULTSORT|authority|page-break)/i.test(cleaned)) continue;
    if (/^\d{4}\s*[-–]\s*\d{0,4}$/.test(cleaned)) continue;
    if (/^(ISBN|ISSN|DOI|OCLC)\s*[:：]/i.test(cleaned)) continue;
    if (/^(volume|chapter|part|section|kapitel|band|tome)\s+\d+/i.test(cleaned)) continue;
    // خطوطی که فقط شامل علائم نگارشی هستن و طولشون کمه
    if (cleaned.length < 2) continue;

    lines.push(cleaned);
  }

  // حذف خطوط خالی اول و آخر
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();

  // حذف خطوط خالی پشت سر هم (بیشتر از یک)
  const finalLines: string[] = [];
  let lastEmpty = false;
  for (const l of lines) {
    if (!l.trim()) {
      if (!lastEmpty) {
        finalLines.push(l);
      }
      lastEmpty = true;
    } else {
      finalLines.push(l);
      lastEmpty = false;
    }
  }

  if (finalLines.length < 3) return null;

  // اعتبارسنجی نهایی
  if (!isValidPoem(finalLines, source.code)) return null;

  return {
    title: pageTitle.replace(/_/g, " "),
    author: author || "نامشخص",
    lines: finalLines,
  };
}

/**
 * اعتبارسنجی قوی شعر - فقط شعر واقعی قبول میشه
 */
function isValidPoem(lines: string[], langCode: string): boolean {
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length < 3) return false;

  const text = nonEmpty.join("\n");
  if (text.length < 60) return false;
  if (text.length > 8000) return false;

  // میانگین طول خط - شعر معمولاً خطوط کوتاه‌تر از ۳۰۰ کاراکتر داره
  const avgLen =
    nonEmpty.reduce((s, l) => s + l.length, 0) / nonEmpty.length;
  if (avgLen > 300) return false;
  if (avgLen < 8) return false;

  // الگوهای غیر شعری - فقط واضح‌ترین‌ها
  const nonPoetry = [
    /^(menu|navigation|search|login|sign up|subscribe|cookie|privacy)/i,
    /\b(cookie policy|terms of service|accept all|add to cart|buy now)\b/i,
  ];
  for (const p of nonPoetry) {
    if (p.test(text)) return false;
  }

  // کد برنامه‌نویسی
  if (/(\{\{|\}\}|function\s*\(|=>\s|\bvar\s|\bconst\s|console\.log)/.test(text)) {
    return false;
  }

  // خطوط توضیحی صفحه - نشونه صفحه مرجع نه شعر
  const descriptionPatterns = [
    /^(Category|Categoría|Catégorie|Kategorie|Categoria|تصنيف|رده|分类):/im,
    /^\[\[(Category|File|Author|Catégorie|Kategorie|Categoria|تصنيف|رده):/im,
    /^(ISBN|ISSN|DOI|OCLC)\s*[:：]/im,
    /^(volume|chapter|part|section|kapitel|band|tome)\s+\d+/im,
    /^\d{4}\s*[-–]\s*\d{0,4}$/m, // سال‌ها
  ];
  for (const p of descriptionPatterns) {
    if (p.test(text)) return false;
  }

  // متن‌های توصیفی درباره شعر (نه خود شعر)
  // این الگوها معمولاً در صفحات مرجع هستن
  const descriptionTextPatterns = [
    /\b(verfasste|geschrieben von|sammlung)\b.{0,50}\b(\d{4}|Jahr|im)\b/i, // آلمانی
    /\b(wrote|written by|composed|first published)\b.{0,50}\b(in \d{4})\b/i, // انگلیسی
    /\b(écrit|publié|recueil)\b.{0,50}\b(en \d{4})\b/i, // فرانسوی
    /\b(escrito|publicado|recopilación)\b.{0,50}\b(en \d{4})\b/i, // اسپانیایی
  ];
  for (const p of descriptionTextPatterns) {
    if (p.test(text)) return false;
  }

  // نسبت حروف به نماد
  const letters = (text.match(/[a-zA-Z\u0600-\u06FF\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) || []).length;
  const symbols = (text.match(/[^\w\s\u0600-\u06FF\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) || []).length;
  if (letters < symbols * 0.5) return false;

  // حداقل نسبت خطوط شعرگونه (کوتاه و با حروف)
  const poemLikeLines = nonEmpty.filter((l) => {
    if (l.length > 200) return false;
    const letterCount = (l.match(/[a-zA-Z\u0600-\u06FF\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) || []).length;
    return letterCount >= 2;
  });
  if (poemLikeLines.length < nonEmpty.length * 0.5) return false;

  // حداقل ۵ خط کوتاه (شعرگونه)
  const shortPoemLines = nonEmpty.filter((l) => l.length >= 5 && l.length <= 150).length;
  if (shortPoemLines < 4) return false;

  return true;
}

/**
 * گرفتن N آیتم تصادفی از آرایه
 */
function pickRandom<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  const result: T[] = [];
  while (copy.length > 0 && result.length < n) {
    const idx = Math.floor(Math.random() * copy.length);
    result.push(copy.splice(idx, 1)[0]);
  }
  return result;
}

/**
 * واکشی اشعار از یک زبان مشخص
 */
export async function fetchPoemsFromLanguage(
  source: LanguageSource,
  options: FetchOptions
): Promise<Poem[]> {
  const { limit, query, signal } = options;
  const results: Poem[] = [];

  try {
    // 1. گرفتن لیست صفحات
    let pages: Array<{ title: string; pageid: number }>;
    if (query && query.trim().length > 1) {
      console.log(`[${source.code}] searching: "${query}"`);
      pages = await searchWikisource(source, query, limit, signal);
    } else {
      console.log(`[${source.code}] fetching category members`);
      pages = await fetchCategoryMembers(source, limit, signal);
    }

    if (pages.length === 0) {
      console.log(`[${source.code}] no pages found`);
      return [];
    }

    // 2. انتخاب تصادفی
    const selected = pickRandom(pages, Math.min(limit * 2, pages.length));
    console.log(`[${source.code}] selected ${selected.length} pages`);

    // 3. واکشی محتوای هر صفحه (ترتیبی برای احترام به rate limit)
    for (const page of selected) {
      if (results.length >= limit) break;

      try {
        const wikitext = await fetchPageContent(source, page.title, signal);
        const extracted = extractPoemFromWikitext(wikitext, page.title, source);
        if (!extracted) continue;

        results.push({
          id: `ws-${source.code}-${page.pageid}`,
          title: extracted.title,
          author: extracted.author,
          lines: extracted.lines,
          language: source.code,
          source: `Wikisource ${source.flag} ${source.name}`,
          url: `https://${source.wikisource}/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
          translatedLines: [],
        } as Poem);

        // delay کوتاه
        await new Promise((r) => setTimeout(r, 200));
      } catch (err) {
        console.error(`[${source.code}] page fetch error:`, err);
      }
    }

    console.log(`[${source.code}] got ${results.length} valid poems`);
  } catch (err) {
    console.error(`[${source.code}] error:`, err);
  }

  return results;
}

/**
 * واکشی اشعار از چند زبان به صورت ترتیبی (برای احترام به rate limit)
 */
export async function fetchPoemsMultiLanguage(
  sources: LanguageSource[],
  options: FetchOptions
): Promise<Poem[]> {
  const perLang = Math.max(1, Math.ceil(options.limit / sources.length));
  console.log(
    `[multi] fetching from ${sources.length} languages sequentially, ${perLang} each`
  );

  const all: Poem[] = [];

  for (const src of sources) {
    if (all.length >= options.limit) break;

    try {
      const items = await fetchPoemsFromLanguage(src, {
        ...options,
        limit: perLang,
      });
      all.push(...items);

      // delay کوتاه بین زبان‌ها برای احترام به rate limit
      if (sources.length > 1) {
        await new Promise((r) => setTimeout(r, 500));
      }
    } catch (err) {
      console.error(`[${src.code}] failed:`, err);
    }
  }

  // shuffle نتایج
  return pickRandom(all, options.limit);
}
