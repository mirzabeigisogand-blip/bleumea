/**
 * ترجمه شاعرانه فارسی و دسته‌بندی موضوعی برای بلومیا
 */

import ZAI from "z-ai-web-dev-sdk";
import { PoemItem } from "./sources";

let zaiInstance: any = null;

async function getZai() {
  if (!zaiInstance) zaiInstance = await ZAI.create();
  return zaiInstance;
}

const LANG_NAMES: Record<string, string> = {
  en: "انگلیسی",
  fr: "فرانسوی",
  de: "آلمانی",
  es: "اسپانیایی",
  pt: "پرتغالی",
  it: "ایتالیایی",
  ar: "عربی",
  zh: "چینی",
  ja: "ژاپنی",
  fa: "فارسی",
};

const SYSTEM_PROMPT = `شما "بلومیا" هستید - یک مترجم شاعرانه و ادبی حرفه‌ای.

وظیفه شما ترجمه شعر و ترانه به فارسی است با این ویژگی‌ها:

۱. شاعرانه و زیبا: ترجمه باید مثل شعر فارسی باشه، نه ترجمه کلمه به کلمه. از آرایه‌های ادبی (تشبیه، استعاره، تضاد) مناسب استفاده کن.
۲. قابل فهم: از کلمات رایج و امروزی فارسی استفاده کن، نه کلمات خیلی سنگین و کهنه.
۳. حفظ احساس: حروف، احساسات، و حال و هوای شعر کاملاً حفظ بشه. غم، شادی، عشق، خشم - همه باید حس بشن.
۴. ریتم و موسیقی: ترجمه باید ریتم داشته باشه، مثل شعر فارسی. کلمات رو طوری انتخاب کن که خواندنش لذت‌بخش باشه.
۵. خط به خط: به ازای هر خط اصلی، یک خط فارسی بنویس. خطوط خالی رو هم خالی نگه دار.
۶. نام‌های خاص: نام اشخاص، مکان‌ها، و کلمات غیرقابل ترجمه رو به صورت اصلی نگه دار (مثل Mary، Paris، Rock).
۷. بدون توضیح: فقط ترجمه رو برگردان، هیچ مقدمه، عنوان، یا توضیحی ننویس.
۸. بدون کلمات تکراری: کلماتی مثل "ترجمه:"، "عنوان:"، "نویسنده:"، "شعر:"، "متن:" رو هرگز ننویس.
۹. حفظ معنی اصلی: معنای اصلی شعر رو دقیقاً منتقل کن، فقط با زیبایی بیشتر.

مثال عالی ترجمه شعر:

انگلیسی:
The sun goes down in the west
And shadows lengthen on the wall
I wait for you, my love
But you never come at all

ترجمه فارسی:
خورشید در غرب فرو می‌نشیند
و سایه‌ها روی دیوار دراز می‌شوند
منتظرت می‌مانم، ای عشق من
اما تو هرگز نمی‌آیی

مثال ترجمه ترانه:

انگلیسی:
Hello from the other side
I must have called a thousand times
To tell you I'm sorry
For everything that I've done

ترجمه فارسی:
سلام از آن سوی مرزها
هزار بار باید صدات می‌کردم
تا بگویم که ببخشید
برای همه‌ی آنچه کردم

الان فقط ترجمه فارسی شعر زیر را بنویس - بدون هیچ چیز اضافه‌ای، فقط خطوط ترجمه.`;

export async function translatePoem(poem: PoemItem): Promise<string[]> {
  if (poem.language === "fa") return poem.originalLines;

  const zai = await getZai();
  const langName = LANG_NAMES[poem.language] || poem.language;
  const originalText = poem.originalLines.join("\n");

  const maxChars = 4000;
  const textToTranslate = originalText.length > maxChars
    ? originalText.slice(0, maxChars)
    : originalText;

  const userPrompt = `این ${poem.type === "lyric" ? "ترانه" : "شعر"} ${langName} را به فارسی شاعرانه و زیبا ترجمه کن. فقط خطوط ترجمه را برگردان:

${textToTranslate}`;

  const maxRetries = 3;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const completion = await zai.chat.completions.create({
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        thinking: { type: "disabled" },
        temperature: 0.65,
      });

      let content = completion?.choices?.[0]?.message?.content || "";
      content = content.trim();

      // پاکسازی کدبلاک‌ها
      content = content
        .replace(/```[a-z]*\n?/gi, "")
        .replace(/```/g, "")
        .trim();

      // حذف مقدمه‌های رایج
      const prefixes = [
        /^(ترجمه|ترجمه فارسی|فارسی|شعر|متن|عنوان|نویسنده|در اینجا|بفرمایید)\s*[:：]?\s*/i,
        /^(در اینجا ترجمه|ترجمه شعر|این هم ترجمه|بفرمایید|این هم|در ادامه)[\s\S]*?:\s*/i,
      ];
      for (const p of prefixes) {
        content = content.replace(p, "").trim();
      }

      // حذف خطوطی که با "عنوان:" یا "نویسنده:" شروع میشن
      const translatedLines = content
        .split("\n")
        .filter((l: string) => {
          const trimmed = l.trim();
          if (/^(عنوان|نویسنده|ترجمه|منبع|آدرس|شعر|متن)\s*[:：]/i.test(trimmed)) return false;
          return true;
        })
        .map((l: string) => l.trim())
        .filter((l: string) => l.length > 0);

      if (translatedLines.length > 0) {
        return translatedLines;
      }
    } catch (err: any) {
      console.error(`[translate] attempt ${attempt + 1} failed:`, err?.message);
      const isRateLimit = err?.message?.includes("429") || err?.message?.includes("Too many");
      const waitMs = isRateLimit ? 3000 * (attempt + 1) : 1000 * (attempt + 1);
      console.log(`[translate] waiting ${waitMs}ms before retry...`);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  return ["[خطا در ترجمه]"];
}

export async function translateBatch(poems: PoemItem[]): Promise<void> {
  if (poems.length === 0) return;
  console.log(`[translate] starting ${poems.length} translations sequentially`);

  for (let i = 0; i < poems.length; i++) {
    const poem = poems[i];
    console.log(`[translate] ${i + 1}/${poems.length}: ${poem.title.slice(0, 40)}...`);
    const translation = await translatePoem(poem);
    poem.translation = translation;
    // delay بیشتر بین ترجمه‌ها برای جلوگیری از rate limit
    if (i < poems.length - 1) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  console.log("[translate] all done");
}

// ---------- دسته‌بندی موضوعی خودکار ----------

export function categorizeByText(text: string): string {
  const lower = text.toLowerCase();

  const categoryKeywords: Record<string, string[]> = {
    "عشق و عاشقی": ["عشق", "love", "heart", "عاشق", "معشوق", "دل", "amor", "amour", "liebe", "cœur", "herz", "corazón"],
    "اندوه و دلتنگی": ["اندوه", "غم", "سوگ", "اشک", "تاریکی", "sad", "tears", "cry", "sorrow", "grief", "triste", "pleurer", "tristeza"],
    "شادی و نشاط": ["شادی", "خوشحال", "خنده", "happy", "joy", "smile", "laugh", "feliz", "bonheur", "alegría", "glück"],
    "طبیعت": ["طبیعت", "کوه", "دریا", "باران", "برف", "nature", "mountain", "sea", "ocean", "tree", "flower", "naturaleza", "nature"],
    "زندگی": ["زندگی", "حیات", "life", "vivre", "leben", "vida", "vivir"],
    "مرگ و فنا": ["مرگ", "مردن", "death", "die", "mort", "tod", "muerte", "sterben"],
    "آزادی": ["آزادی", "رهایی", "freedom", "free", "liberté", "libertad", "freiheit", "libre"],
    "جنگ و صلح": ["جنگ", "نبرد", "سلاح", "war", "battle", "fight", "guerre", "guerra", "krieg", "paz", "peace"],
    "دین و معنویت": ["خدا", "معبود", "الله", "god", "lord", "pray", "prayer", "holy", "dieu", "dios", "gott", "soul", "روح"],
    "خاطره و یادآوری": ["یاد", "خاطره", "گذشته", "memory", "remember", "past", "souvenir", "recuerdo", "erinnerung"],
    "جوانی": ["جوانی", "جوان", "youth", "young", "jeune", "joven", "jugend"],
    "تنهایی": ["تنهایی", "تنها", "alone", "lonely", "solitude", "seul", "solo", "einsam"],
    "امید": ["امید", "امیدوار", "hope", "esperanza", "espoir", "hoffnung", "esperar"],
    "سفر و رهایی": ["سفر", "راه", "travel", "journey", "road", "voyage", "viaje", "reise", "camino"],
    "خواب و رویا": ["خواب", "رویا", "dream", "sleep", "rêve", "sueño", "traum"],
    "شب و ستاره": ["شب", "ستاره", "moon", "star", "night", "luna", "lune", "mond", "stern"],
    "وقت و زمان": ["زمان", "time", "hour", "heure", "stunde", "tiempo", "ساعت"],
  };

  let bestCategory = "متفرقه";
  let bestScore = 0;

  for (const [cat, keywords] of Object.entries(categoryKeywords)) {
    let score = 0;
    for (const kw of keywords) {
      const regex = new RegExp(`\\b${kw}`, "gi");
      const matches = lower.match(regex);
      if (matches) {
        score += matches.length;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  return bestScore >= 1 ? bestCategory : "متفرقه";
}

export function categorizePoem(poem: PoemItem): string {
  if (poem.language === "fa") {
    return categorizeByText(poem.originalLines.join(" "));
  }
  // ترکیب متن اصلی + ترجمه فارسی برای دسته‌بندی بهتر
  const originalText = poem.originalLines.join(" ");
  const translationText = poem.translation?.join(" ") || "";
  const combinedText = `${originalText} ${translationText}`;
  return categorizeByText(combinedText);
}
