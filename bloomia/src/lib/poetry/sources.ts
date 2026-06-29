/**
 * منابع ترانه و شعر برای بلومیا
 * =================================
 * منابع:
 * 1. LRCLIB - دیتابیس آزاد متن آهنگ با تایمینگ
 * 2. Lyrics.ovh - متن آهنگ از ChartLyrics
 * 3. Wikisource - شعر کلاسیک از ۱۰ زبان
 */

import { LANGUAGE_SOURCES } from "./languages";

export interface PoemItem {
  title: string;
  author: string;
  type: "poem" | "lyric";
  language: string;
  originalLines: string[];   // خطوط متن اصلی
  translation?: string[];    // ترجمه فارسی
  source: string;
  sourceUrl?: string;
  album?: string;
  duration?: number;
  category?: string;
  uid?: string;              // برای استفاده داخلی
}

export interface FetchOptions {
  limit: number;
  query?: string;
  preferredType?: "poem" | "lyric" | "both";
  signal?: AbortSignal;
}

const UA = "BloomiaBot/1.0 (https://bloomia.local; contact@bloomia.com) Next.js/16";

// ---------- LRCLIB ----------
// دیتابیس آزاد متن آهنگ با تایمینگ
// پول بزرگ از کلمات کلیدی برای تنوع در نتایج

const LRCLIB_QUERIES = [
  // احساسات
  "love", "heart", "dream", "tears", "smile", "cry", "happy", "sad",
  "lonely", "broken", "free", "wild", "crazy", "afraid", "hope", "fear",
  // طبیعت
  "ocean", "fire", "rain", "moon", "star", "sky", "sun", "wind", "snow",
  "river", "mountain", "sea", "flower", "tree", "spring", "summer", "winter",
  // زمان
  "night", "morning", "today", "tomorrow", "yesterday", "forever", "time",
  "memory", "remember", "forget", "past", "future", "moment", "hour",
  // مکان
  "home", "road", "city", "street", "away", "here", "there", "world",
  "heaven", "hell", "earth", "paradise", "island",
  // انسان
  "baby", "girl", "boy", "man", "woman", "friend", "lover", "mother",
  "father", "brother", "sister", "angel", "devil", "hero", "queen", "king",
  // مفاهیم
  "song", "dance", "sing", "music", "rock", "blues", "soul", "jazz",
  "light", "dark", "shadow", "lightning", "thunder", "storm", "cloud",
  // افعال
  "fly", "run", "walk", "fall", "rise", "live", "die", "fight",
  "wait", "stay", "go", "come", "find", "lose", "hold", "let go",
  // دیگر
  "goodbye", "hello", "sorry", "thank", "please", "never", "always",
  "alone", "together", "again", "away", "back", "high", "low", "deep",
  "blue", "red", "gold", "silver", "diamond", "pearl", "rose",
];

/**
 * انتخاب N کلمه کلیدی تصادفی از پول
 */
function pickRandomQueries(n: number): string[] {
  const shuffled = [...LRCLIB_QUERIES].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

async function fetchFromLRCLIB(
  options: FetchOptions
): Promise<PoemItem[]> {
  const results: PoemItem[] = [];
  const seenIds = new Set<number>();
  const { limit, query } = options;

  try {
    // اگه query کاربر داد، از همون استفاده کن، وگرنه ۴-۶ کلمه تصادفی
    const queries = query && query.trim().length > 1
      ? [query.trim()]
      : pickRandomQueries(4 + Math.floor(Math.random() * 3)); // ۴-۶

    console.log(`[lrclib] using queries: ${queries.join(", ")}`);

    // shuffle نتایج هر کوئری برای تنوع بیشتر
    for (const q of queries) {
      if (results.length >= limit) break;

      const url = `https://lrclib.net/api/search?q=${encodeURIComponent(q)}&per_page=50`;
      const resp = await fetch(url, {
        headers: { "User-Agent": UA, "Accept": "application/json" },
        signal: AbortSignal.timeout(15000),
      });

      if (!resp.ok) {
        console.log(`[lrclib] ${q} failed: ${resp.status}`);
        continue;
      }

      const data = await resp.json();
      if (!Array.isArray(data)) continue;

      // shuffle نتایج برای تنوع
      const shuffledTracks = [...data].sort(() => Math.random() - 0.5);

      for (const track of shuffledTracks) {
        if (results.length >= limit) break;
        if (seenIds.has(track.id)) continue; // جلوگیری از تکرار در همون session
        seenIds.add(track.id);

        const plainLyrics = track.plainLyrics || "";
        if (!plainLyrics || plainLyrics.length < 80) continue;
        // skip instrumentals
        if (track.instrumental) continue;

        const lines = plainLyrics
          .split("\n")
          .map((l: string) => l.trim())
          .filter((l: string) => l.length > 0);

        if (!isValidLyric(lines)) continue;

        results.push({
          title: track.trackName || "Unknown",
          author: track.artistName || "Unknown",
          type: "lyric",
          language: "en", // LRCLIB بیشتر انگلیسیه
          originalLines: lines,
          source: "LRCLIB",
          sourceUrl: `https://lrclib.net/${track.id}`,
          album: track.albumName,
          duration: track.duration,
        });
      }

      // delay کوتاه برای احترام به rate limit
      await new Promise((r) => setTimeout(r, 200));
    }
  } catch (err) {
    console.error("[lrclib] error:", err);
  }

  console.log(`[lrclib] got ${results.length} tracks`);
  return results;
}

// ---------- Lyrics.ovh ----------
// سرویس رایگان متن آهنگ با Artist/Title

const LYRICS_OVH_PAIRS = [
  // [artist, title] - لیست بزرگ برای تنوع در جستجوی خودکار
  // کلاسیک راک
  ["Coldplay", "Yellow"], ["Coldplay", "The Scientist"], ["Coldplay", "Fix You"],
  ["Coldplay", "Adventure of a Lifetime"], ["Coldplay", "Paradise"],
  ["Adele", "Hello"], ["Adele", "Someone Like You"], ["Adele", "Rolling in the Deep"],
  ["Adele", "When We Were Young"], ["Adele", "Set Fire to the Rain"],
  ["Ed Sheeran", "Perfect"], ["Ed Sheeran", "Shape of You"], ["Ed Sheeran", "Photograph"],
  ["Ed Sheeran", "Thinking Out Loud"], ["Ed Sheeran", "Castle on the Hill"],
  ["The Beatles", "Let It Be"], ["The Beatles", "Hey Jude"], ["The Beatles", "Yesterday"],
  ["The Beatles", "Come Together"], ["The Beatles", "Here Comes the Sun"],
  ["Bob Dylan", "Blowin in the Wind"], ["Bob Dylan", "Like a Rolling Stone"],
  ["Bob Dylan", "The Times They Are a-Changin"], ["Bob Dylan", "Mr Tambourine Man"],
  ["John Lennon", "Imagine"], ["John Lennon", "Working Class Hero"],
  ["Celine Dion", "My Heart Will Go On"], ["Celine Dion", "The Power of Love"],
  ["Queen", "Bohemian Rhapsody"], ["Queen", "We Will Rock You"],
  ["Queen", "Somebody to Love"], ["Queen", "Don't Stop Me Now"],
  ["Eagles", "Hotel California"], ["Eagles", "Take It Easy"],
  ["Simon & Garfunkel", "The Sound of Silence"], ["Simon & Garfunkel", "Bridge Over Troubled Water"],
  ["Leonard Cohen", "Hallelujah"], ["Leonard Cohen", "Suzanne"],
  ["Johnny Cash", "Hurt"], ["Johnny Cash", "Ring of Fire"],
  ["David Bowie", "Space Oddity"], ["David Bowie", "Heroes"],
  ["David Bowie", "Starman"], ["David Bowie", "Rebel Rebel"],
  ["Pink Floyd", "Wish You Were Here"], ["Pink Floyd", "Comfortably Numb"],
  ["Pink Floyd", "Another Brick in the Wall"],
  ["Rolling Stones", "Paint It Black"], ["Rolling Stones", "Angie"],
  ["Bruce Springsteen", "Born to Run"], ["Bruce Springsteen", "Dancing in the Dark"],
  ["Billy Joel", "Piano Man"], ["Billy Joel", "Uptown Girl"],
  ["Elton John", "Your Song"], ["Elton John", "Rocket Man"],
  ["Elton John", "Tiny Dancer"], ["Elton John", "Candle in the Wind"],
  ["Whitney Houston", "I Will Always Love You"], ["Whitney Houston", "I Wanna Dance with Somebody"],
  ["Michael Jackson", "Heal the World"], ["Michael Jackson", "Billie Jean"],
  ["Michael Jackson", "Man in the Mirror"], ["Michael Jackson", "Beat It"],
  ["Madonna", "Like a Prayer"], ["Madonna", "Material Girl"],
  ["Prince", "Purple Rain"], ["Prince", "Kiss"],
  ["Nirvana", "Smells Like Teen Spirit"], ["Nirvana", "Come as You Are"],
  ["Radiohead", "Creep"], ["Radiohead", "Karma Police"],
  ["Oasis", "Wonderwall"], ["Oasis", "Don't Look Back in Anger"],
  ["Backstreet Boys", "I Want It That Way"], ["Backstreet Boys", "As Long as You Love Me"],
  ["Britney Spears", "Baby One More Time"], ["Britney Spears", "Toxic"],
  ["Christina Aguilera", "Beautiful"], ["Christina Aguilera", "Genie in a Bottle"],
  ["Destinys Child", "Say My Name"], ["Destinys Child", "Survivor"],
  ["Mariah Carey", "Hero"], ["Mariah Carey", "All I Want for Christmas Is You"],
  ["Bon Jovi", "Livin on a Prayer"], ["Bon Jovi", "It's My Life"],
  ["Guns N Roses", "Sweet Child O Mine"], ["Guns N Roses", "November Rain"],
  ["Metallica", "Nothing Else Matters"], ["Metallica", "Enter Sandman"],
  ["Linkin Park", "In the End"], ["Linkin Park", "Numb"],
  ["Green Day", "Boulevard of Broken Dreams"], ["Green Day", "Wake Me Up When September Ends"],
  ["Imagine Dragons", "Demons"], ["Imagine Dragons", "Believer"],
  ["Imagine Dragons", "Radioactive"], ["Imagine Dragons", "Thunder"],
  ["OneRepublic", "Counting Stars"], ["OneRepublic", "Apologize"],
  ["Maroon 5", "Memories"], ["Maroon 5", "Sugar"],
  ["Maroon 5", "She Will Be Loved"], ["Maroon 5", "Moves Like Jagger"],
  ["Sam Smith", "Stay With Me"], ["Sam Smith", "I'm Not the Only One"],
  ["Lewis Capaldi", "Someone You Loved"], ["Lewis Capaldi", "Before You Go"],
  ["Taylor Swift", "Love Story"], ["Taylor Swift", "Shake It Off"],
  ["Taylor Swift", "Blank Space"], ["Taylor Swift", "You Belong with Me"],
  ["Billie Eilish", "Bad Guy"], ["Billie Eilish", "When the Party's Over"],
  ["Ariana Grande", "Thank U Next"], ["Ariana Grande", "7 Rings"],
  ["Dua Lipa", "New Rules"], ["Dua Lipa", "Levitating"],
  ["Justin Bieber", "Sorry"], ["Justin Bieber", "Love Yourself"],
  ["Shawn Mendes", "Stitches"], ["Shawn Mendes", "Treat You Better"],
  ["Charlie Puth", "Attention"], ["Charlie Puth", "One Call Away"],
  ["Khalid", "Location"], ["Khalid", "Young Dumb & Broke"],
  ["Hozier", "Take Me to Church"], ["Hozier", "Movement"],
  // اضافی
  ["The Killers", "Mr Brightside"], ["Snow Patrol", "Chasing Cars"],
  ["Fleetwood Mac", "Dreams"], ["Fleetwood Mac", "Go Your Own Way"],
  ["Lynyrd Skynyrd", "Sweet Home Alabama"], ["Creedence Clearwater Revival", "Fortunate Son"],
  ["Led Zeppelin", "Stairway to Heaven"], ["Led Zeppelin", "Whole Lotta Love"],
  ["The Who", "Baba O'Riley"], ["The Who", "Behind Blue Eyes"],
  ["The Doors", "Light My Fire"], ["The Doors", "People Are Strange"],
  ["Jimi Hendrix", "Purple Haze"], ["Jimi Hendrix", "Hey Joe"],
  ["Eric Clapton", "Tears in Heaven"], ["Eric Clapton", "Wonderful Tonight"],
  ["Sting", "Fields of Gold"], ["Sting", "Englishman in New York"],
  ["Phil Collins", "In the Air Tonight"], ["Phil Collins", "Another Day in Paradise"],
  ["Bryan Adams", "Summer of 69"], ["Bryan Adams", "Everything I Do I Do It for You"],
  ["Seal", "Kiss from a Rose"], ["Sade", "Smooth Operator"],
  ["Toto", "Africa"], ["Tears for Fears", "Everybody Wants to Rule the World"],
  ["A-ha", "Take On Me"], ["Cyndi Lauper", "Time After Time"],
  ["Rick Astley", "Never Gonna Give You Up"], ["Wham!", "Careless Whisper"],
  ["Culture Club", "Karma Chameleon"], ["Duran Duran", "Hungry Like the Wolf"],
  ["The Police", "Every Breath You Take"], ["The Police", "Roxanne"],
  ["U2", "With or Without You"], ["U2", "One"], ["U2", "Beautiful Day"],
  ["R.E.M.", "Losing My Religion"], ["R.E.M.", "Everybody Hurts"],
  ["Red Hot Chili Peppers", "Californication"], ["Red Hot Chili Peppers", "Under the Bridge"],
  ["Foo Fighters", "Everlong"], ["Foo Fighters", "The Pretender"],
  ["Weezer", "Island in the Sun"], ["Weezer", "Buddy Holly"],
  ["Paramore", "Misery Business"], ["Paramore", "Still Into You"],
  ["Fall Out Boy", "Sugar We're Goin Down"], ["Fall Out Boy", "Thnks fr th Mmrs"],
  ["My Chemical Romance", "Welcome to the Black Parade"], ["My Chemical Romance", "Helena"],
  ["Evanescence", "Bring Me to Life"], ["Evanescence", "My Immortal"],
  ["Twenty One Pilots", "Stressed Out"], ["Twenty One Pilots", "Heathens"],
  ["The Lumineers", "Ho Hey"], ["Of Monsters and Men", "Little Talks"],
  ["Arctic Monkeys", "Do I Wanna Know"], ["Arctic Monkeys", "R U Mine"],
  ["The Black Keys", "Lonely Boy"], ["The Black Keys", "Gold on the Ceiling"],
  ["Kings of Leon", "Use Somebody"], ["Kings of Leon", "Sex on Fire"],
  ["Florence and the Machine", "Dog Days Are Over"], ["Florence and the Machine", "Shake It Out"],
  ["Lana Del Rey", "Summertime Sadness"], ["Lana Del Rey", "Video Games"],
  ["Lorde", "Royals"], ["Lorde", "Green Light"],
  ["Sia", "Chandelier"], ["Sia", "Elastic Heart"],
  ["Halsey", "Without Me"], ["Halsey", "Closer"],
  ["Post Malone", "Circles"], ["Post Malone", "Sunflower"],
  ["The Weeknd", "Blinding Lights"], ["The Weeknd", "Starboy"],
  ["Katy Perry", "Firework"], ["Katy Perry", "Roar"],
  ["Lady Gaga", "Bad Romance"], ["Lady Gaga", "Poker Face"],
  ["Rihanna", "Umbrella"], ["Rihanna", "Diamonds"],
  ["Beyonce", "Halo"], ["Beyonce", "Listen"],
  ["John Mayer", "Gravity"], ["John Mayer", "Your Body Is a Wonderland"],
  ["Damien Rice", "The Blower's Daughter"], ["Damien Rice", "9 Crimes"],
  ["Iron & Wine", "Flightless Bird American Mouth"], ["Bon Iver", "Skinny Love"],
  ["City and Colour", "Sleeping Sickness"], ["Mumford and Sons", "Little Lion Man"],
  ["The Civil Wars", "Barton Hollow"], ["The Civil Wars", "Poison & Wine"],
  ["Jason Mraz", "I'm Yours"], ["Jason Mraz", "Lucky"],
  ["Jack Johnson", "Better Together"], ["Jack Johnson", "Banana Pancakes"],
  // فارسی و بین‌المللی
  ["Googoosh", "Talagh"], ["Dariush", "Cheshman-e Abbasi"],
  ["Ebi", "Shab"], ["Moein", "Ghalb"],
  ["Alireza Eftekhari", "Khat-e Eshgh"], ["Mohammad Reza Shajarian", "Morgh-e Sahar"],
];

async function fetchFromLyricsOvh(
  options: FetchOptions
): Promise<PoemItem[]> {
  const results: PoemItem[] = [];
  const { limit, query, signal } = options;

  try {
    const pairs = query && query.trim().length > 1
      ? LYRICS_OVH_PAIRS.filter(([a, t]) =>
          a.toLowerCase().includes(query.toLowerCase()) ||
          t.toLowerCase().includes(query.toLowerCase())
        ).slice(0, 15)
      : LYRICS_OVH_PAIRS;

    // shuffle
    const shuffled = [...pairs].sort(() => Math.random() - 0.5);

    // محدود کردن تعداد درخواست‌ها برای جلوگیری از timeout
    const maxAttempts = Math.min(limit * 3, 10);
    let attempts = 0;

    for (const [artist, title] of shuffled) {
      if (results.length >= limit) break;
      if (attempts >= maxAttempts) break;
      attempts++;

      try {
        const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`;
        const resp = await fetch(url, {
          headers: { "User-Agent": UA },
          signal: AbortSignal.timeout(5000), // timeout کوتاه‌تر
        });

        if (!resp.ok) continue;

        const data = await resp.json();
        const lyrics = data?.lyrics || "";
        if (!lyrics || lyrics.length < 80) continue;

        const lines = lyrics
          .split("\n")
          .map((l: string) => l.trim())
          .filter((l: string) => l.length > 0);

        if (!isValidLyric(lines)) continue;

        results.push({
          title,
          author: artist,
          type: "lyric",
          language: "en",
          originalLines: lines,
          source: "Lyrics.ovh",
          sourceUrl: `https://www.lyrics.com/serp.php?st=${encodeURIComponent(title)}`,
        });

        // delay کوتاه
        await new Promise((r) => setTimeout(r, 200));
      } catch (err) {
        continue;
      }
    }
  } catch (err) {
    console.error("[lyrics.ovh] error:", err);
  }

  console.log(`[lyrics.ovh] got ${results.length} tracks`);
  return results;
}

// ---------- Wikisource (شعر کلاسیک) ----------

async function fetchFromWikisource(
  options: FetchOptions
): Promise<PoemItem[]> {
  const results: PoemItem[] = [];
  const { limit, query, signal } = options;

  // انتخاب ۲ زبان تصادفی برای تنوع
  const allLangs = Object.values(LANGUAGE_SOURCES);
  const langs = allLangs
    .filter((l) => l.code !== "fa") // فارسی رو نیار (ترجمه نداره)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3); // ۳ زبان تصادفی

  const perLang = Math.max(2, Math.ceil(limit / langs.length));

  for (const lang of langs) {
    if (results.length >= limit) break;

    try {
      const items = await fetchWikisourceForLang(lang, { limit: perLang, query, signal });
      results.push(...items);
      await new Promise((r) => setTimeout(r, 400));
    } catch (err) {
      console.error(`[wikisource ${lang.code}] error:`, err);
    }
  }

  console.log(`[wikisource] got ${results.length} poems`);
  return results;
}

async function fetchWikisourceForLang(
  source: typeof LANGUAGE_SOURCES[string],
  options: { limit: number; query?: string; signal?: AbortSignal }
): Promise<PoemItem[]> {
  const { limit, query, signal } = options;
  const results: PoemItem[] = [];

  try {
    // گرفتن لیست صفحات
    let pages: Array<{ title: string; pageid: number }> = [];
    const url = `https://${source.wikisource}/w/api.php`;

    if (query && query.trim().length > 1) {
      const params = new URLSearchParams({
        action: "query",
        list: "search",
        srsearch: query,
        srnamespace: "0",
        srlimit: String(Math.min(limit * 3, 30)),
        format: "json",
      });
      const resp = await fetch(`${url}?${params.toString()}`, {
        headers: { "User-Agent": UA, "Accept": "application/json" },
        signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      pages = (data?.query?.search || []).map((s: any) => ({
        title: s.title,
        pageid: s.pageid,
      }));
    } else {
      const params = new URLSearchParams({
        action: "query",
        list: "categorymembers",
        cmtitle: source.category,
        cmlimit: String(Math.min(limit * 3, 30)),
        cmtype: "page",
        cmnamespace: "0",
        format: "json",
      });
      const resp = await fetch(`${url}?${params.toString()}`, {
        headers: { "User-Agent": UA, "Accept": "application/json" },
        signal,
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      pages = (data?.query?.categorymembers || []).map((m: any) => ({
        title: m.title,
        pageid: m.pageid,
      }));
    }

    // shuffle و انتخاب
    const shuffled = pages.sort(() => Math.random() - 0.5).slice(0, Math.min(limit * 2, 10));

    for (const page of shuffled) {
      if (results.length >= limit) break;

      try {
        const pageParams = new URLSearchParams({
          action: "parse",
          page: page.title,
          prop: "wikitext",
          format: "json",
        });
        const pageResp = await fetch(`${url}?${pageParams.toString()}`, {
          headers: { "User-Agent": UA, "Accept": "application/json" },
          signal,
        });
        if (!pageResp.ok) continue;

        const pageData = await pageResp.json();
        const wikitext = pageData?.parse?.wikitext?.["*"] || "";
        const extracted = extractPoemFromWikitext(wikitext, page.title, source);
        if (!extracted) continue;

        results.push({
          title: extracted.title,
          author: extracted.author,
          type: "poem",
          language: source.code,
          originalLines: extracted.lines,
          source: `Wikisource ${source.flag} ${source.name}`,
          sourceUrl: `https://${source.wikisource}/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
        });

        await new Promise((r) => setTimeout(r, 200));
      } catch (err) {
        continue;
      }
    }
  } catch (err) {
    console.error(`[wikisource ${source.code}] error:`, err);
  }

  return results;
}

function extractPoemFromWikitext(
  wikitext: string,
  pageTitle: string,
  source: typeof LANGUAGE_SOURCES[string]
): { title: string; author: string; lines: string[] } | null {
  if (!wikitext || wikitext.length < 50) return null;

  let author = "";
  const headerAuthorMatch = wikitext.match(
    /\|\s*(?:author|override_author|نویسنده)\s*=\s*([^|\}\n]+)/i
  );
  if (headerAuthorMatch) {
    author = headerAuthorMatch[1].trim();
    author = author.replace(/\[\[(?:[^\|\]]*\|)?([^\]]+)\]\]/g, "$1").trim();
  }

  let text = wikitext;

  // اولویت ۱: <poem> blocks
  const poemBlocks: string[] = [];
  const poemRegex = /<poem[^>]*>([\s\S]*?)<\/poem>/gi;
  let match;
  while ((match = poemRegex.exec(text)) !== null) {
    const block = match[1].trim();
    if (block.length > 20) poemBlocks.push(block);
  }

  if (poemBlocks.length > 0) {
    text = poemBlocks.join("\n\n");
  } else {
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

  const rawLines = text.split("\n");
  const lines: string[] = [];

  for (const line of rawLines) {
    let cleaned = line;
    cleaned = cleaned.replace(/\[\[(?:[^\|\]]*\|)?([^\]]+)\]\]/g, "$1");
    cleaned = cleaned.replace(/'{2,3}/g, "");
    cleaned = cleaned.replace(/<[^>]+>/g, "");
    cleaned = cleaned.replace(/\{\{[^}]*\}\}/g, "");
    cleaned = cleaned.replace(/&nbsp;/g, " ");
    cleaned = cleaned.trim();

    if (!cleaned) {
      if (lines.length > 0 && lines[lines.length - 1]) lines.push("");
      continue;
    }

    if (/^\[\[(Category|File|Author):/i.test(cleaned)) continue;
    if (/^\{\{(DEFAULTSORT|authority|page-break)/i.test(cleaned)) continue;
    if (/^\d{4}\s*[-–]\s*\d{0,4}$/.test(cleaned)) continue;
    if (/^(ISBN|ISSN|DOI|OCLC)\s*[:：]/i.test(cleaned)) continue;
    if (/^(volume|chapter|part|section|kapitel|band|tome)\s+\d+/i.test(cleaned)) continue;
    if (cleaned.length < 2) continue;

    lines.push(cleaned);
  }

  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();

  const finalLines: string[] = [];
  let lastEmpty = false;
  for (const l of lines) {
    if (!l.trim()) {
      if (!lastEmpty) finalLines.push(l);
      lastEmpty = true;
    } else {
      finalLines.push(l);
      lastEmpty = false;
    }
  }

  if (finalLines.length < 4) return null;
  if (!isValidPoem(finalLines)) return null;

  return {
    title: pageTitle.replace(/_/g, " "),
    author: author || "نامشخص",
    lines: finalLines,
  };
}

// ---------- اعتبارسنجی ----------

function isValidLyric(lines: string[]): boolean {
  if (lines.length < 4) return false;
  if (lines.length > 200) return false;

  const text = lines.join("\n");
  if (text.length < 80) return false;
  if (text.length > 10000) return false;

  // میانگین طول خط - ترانه معمولاً خطوط ۱۰-۲۰۰ کاراکتر داره
  const avgLen = text.length / lines.length;
  if (avgLen > 200) return false;
  if (avgLen < 5) return false;

  // الگوهای غیر ترانه‌ای
  const nonLyricPatterns = [
    /\b(instrumental)\b/i,
    /\b(translation|transliteration|romanization)\s*[:：]/i,
    /\b(verse|chorus|bridge|intro|outro)\s*[:：\[\]]/i, // ساختار آهنگ با []
    /\[(Verse|Chorus|Bridge|Intro|Outro|Hook|Pre-Chorus)/i,
    /\bBuy (now|this)/i,
    /\bSubscribe (to|for)/i,
  ];
  for (const p of nonLyricPatterns) {
    if (p.test(text)) return false;
  }

  // تشخیص کد
  if (/(\{\{|\}\}|function\s*\(|=>\s|\bvar\s|\bconst\s|console\.log)/.test(text)) {
    return false;
  }

  // تشخیص صفحات توضیحی ویکی
  if (/(Category|Categoría|Catégorie|Kategorie|Categoria|تصنيف|رده|分类)\s*:/i.test(text)) {
    return false;
  }

  // خطوط خیلی بلند (متن نثر) رو رد کن
  const longLines = lines.filter((l) => l.length > 200).length;
  if (longLines > lines.length * 0.2) return false;

  // نسبت حروف به عدد و نماد
  const letters = (text.match(/[a-zA-Z\u00C0-\u024F\u0600-\u06FF\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) || []).length;
  const symbols = (text.match(/[^\w\s\u00C0-\u024F\u0600-\u06FF\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) || []).length;
  if (letters < symbols * 0.4) return false;

  return true;
}

function isValidPoem(lines: string[]): boolean {
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length < 4) return false;

  const text = nonEmpty.join("\n");
  if (text.length < 100) return false;
  if (text.length > 8000) return false;

  const avgLen = text.length / nonEmpty.length;
  if (avgLen > 300) return false;
  if (avgLen < 8) return false;

  // الگوهای غیر شعری - صفحات توضیحی
  const descriptionPatterns = [
    /^(Category|Categoría|Catégorie|Kategorie|Categoria|تصنيف|رده|分类):/im,
    /^\[\[(Category|File|Author|Catégorie|Kategorie|Categoria|تصنيف|رده):/im,
    /^(ISBN|ISSN|DOI|OCLC)\s*[:：]/im,
    /^(volume|chapter|part|section|kapitel|band|tome)\s+\d+/im,
    /^\d{4}\s*[-–]\s*\d{0,4}$/m,
  ];
  for (const p of descriptionPatterns) {
    if (p.test(text)) return false;
  }

  // متن‌های توصیفی درباره شعر (نه خود شعر)
  const descriptionTextPatterns = [
    /\b(verfasste|geschrieben von|sammlung)\b.{0,50}\b(\d{4}|Jahr|im)\b/i,
    /\b(wrote|written by|composed|first published)\b.{0,50}\b(in \d{4})\b/i,
    /\b(écrit|publié|recueil)\b.{0,50}\b(en \d{4})\b/i,
    /\b(escrito|publicado|recopilación)\b.{0,50}\b(en \d{4})\b/i,
  ];
  for (const p of descriptionTextPatterns) {
    if (p.test(text)) return false;
  }

  // کد برنامه‌نویسی
  if (/(\{\{|\}\}|function\s*\(|=>\s|\bvar\s|\bconst\s|console\.log)/.test(text)) {
    return false;
  }

  const letters = (text.match(/[a-zA-Z\u0600-\u06FF\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) || []).length;
  const symbols = (text.match(/[^\w\s\u0600-\u06FF\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) || []).length;
  if (letters < symbols * 0.5) return false;

  // حداقل ۵ خط شعرگونه
  const shortPoemLines = nonEmpty.filter((l) => l.length >= 5 && l.length <= 150).length;
  if (shortPoemLines < 4) return false;

  return true;
}

// ---------- ترکیب همه منابع ----------

export async function fetchFromAllSources(
  options: FetchOptions
): Promise<PoemItem[]> {
  const preferredType = options.preferredType || "both";
  const results: PoemItem[] = [];

  // 1. ترانه‌ها (LRCLIB و Lyrics.ovh)
  if (preferredType === "lyric" || preferredType === "both") {
    console.log("[fetch] starting lyrics sources...");

    // LRCLIB رو اول بزن (سریع و حجم بالا)
    const lrclibLimit = Math.ceil(options.limit * 0.6);
    const lrclibItems = await fetchFromLRCLIB({
      ...options,
      limit: lrclibLimit,
    });
    results.push(...lrclibItems);

    // Lyrics.ovh برای تکمیل
    if (results.length < options.limit) {
      const ovhLimit = options.limit - results.length;
      const ovhItems = await fetchFromLyricsOvh({
        ...options,
        limit: ovhLimit,
      });
      results.push(...ovhItems);
    }
  }

  // 2. شعر کلاسیک (Wikisource)
  if ((preferredType === "poem" || preferredType === "both") && results.length < options.limit) {
    console.log("[fetch] starting wikisource...");
    const wsLimit = options.limit - results.length;
    const wsItems = await fetchFromWikisource({
      ...options,
      limit: wsLimit,
    });
    results.push(...wsItems);
  }

  // shuffle نهایی
  return results.sort(() => Math.random() - 0.5).slice(0, options.limit);
}
