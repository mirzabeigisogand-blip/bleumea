import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fetchFromAllSources, PoemItem } from "@/lib/poetry/sources";
import { translateBatch, categorizePoem } from "@/lib/poetry/translator";
import crypto from "crypto";

/**
 * API: POST /api/search
 * جستجوی اشعار/ترانه از چند منبع، ترجمه و ذخیره در دیتابیس
 */

export const maxDuration = 60;
export const dynamic = "force-dynamic";

interface SearchBody {
  query?: string;
  limit?: number;
  preferredType?: "poem" | "lyric" | "both";
  saveToLibrary?: boolean;
}

function makeUid(item: PoemItem): string {
  const raw = `${item.source}|${item.title}|${item.author}|${item.originalLines[0]?.slice(0, 50) || ""}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({})) as SearchBody;

  const query = (body.query || "").trim();
  const limit = Math.min(Math.max(body.limit || 20, 5), 60);
  const preferredType = body.preferredType || "both";
  const saveToLibrary = body.saveToLibrary !== false; // پیش‌فرض: ذخیره کن

  const errors: string[] = [];

  try {
    console.log(`[search] start: limit=${limit} type=${preferredType} query="${query}"`);

    // 1. واکشی از منابع با timeout
    let items: PoemItem[] = [];
    try {
      items = await Promise.race([
        fetchFromAllSources({
          limit,
          query,
          preferredType: preferredType as any,
        }),
        new Promise<PoemItem[]>((_, reject) =>
          setTimeout(() => reject(new Error("واکشی timeout شد")), 45000)
        ),
      ]);
    } catch (fetchErr: any) {
      console.error("[search] fetch error:", fetchErr?.message);
      errors.push(`خطا در واکشی: ${fetchErr?.message || "نامشخص"}`);
    }

    console.log(`[search] fetched ${items.length} items`);

    if (items.length === 0) {
      return NextResponse.json({
        poems: [],
        total: 0,
        newCount: 0,
        errors: errors.length > 0 ? errors : ["هیچ شعری پیدا نشد. دوباره تلاش کن."],
      });
    }

    // 2. ترجمه با error handling
    try {
      await translateBatch(items);
    } catch (transErr: any) {
      console.error("[search] translate error:", transErr?.message);
      errors.push(`خطا در ترجمه: ${transErr?.message || "نامشخص"}`);
      // ادامه بدیم حتی اگه ترجمه fail شد
      for (const item of items) {
        if (!item.translation || item.translation.length === 0) {
          item.translation = ["[ترجمه ناموفق بود]"];
        }
      }
    }

    // 3. دسته‌بندی هر شعر با error handling
    for (const item of items) {
      try {
        item.category = categorizePoem(item);
      } catch {
        item.category = "متفرقه";
      }
    }

    // 4. ذخیره در دیتابیس (اگه saveToLibrary فعال باشه)
    let newCount = 0;
    const savedPoems = [];

    if (saveToLibrary) {
      for (const item of items) {
        const uid = makeUid(item);
        try {
          const existing = await db.poem.findUnique({ where: { uid } });

          if (existing) {
            savedPoems.push({
              ...item,
              id: existing.id,
              favorite: existing.favorite,
              viewed: existing.viewed,
            });
          } else {
            const created = await db.poem.create({
              data: {
                uid,
                title: (item.title || "بدون عنوان").slice(0, 200),
                author: (item.author || "نامشخص").slice(0, 200),
                type: item.type,
                language: item.language || "en",
                originalLines: item.originalLines.join("\n").slice(0, 10000),
                translation: (item.translation || []).join("\n").slice(0, 10000),
                source: item.source || "unknown",
                sourceUrl: item.sourceUrl || null,
                album: item.album || null,
                duration: item.duration || null,
                category: item.category || null,
              },
            });
            newCount++;
            savedPoems.push({
              ...item,
              id: created.id,
              favorite: false,
              viewed: false,
            });
          }
        } catch (err: any) {
          console.error("[save] error:", err?.message);
          // اگه ذخیره نشد، باز هم برگردون
          savedPoems.push({
            ...item,
            id: `temp-${Date.now()}-${Math.random()}`,
            favorite: false,
            viewed: false,
          });
        }
      }
    } else {
      savedPoems.push(...items);
    }

    return NextResponse.json({
      poems: savedPoems,
      total: savedPoems.length,
      newCount,
      errors,
    });
  } catch (err: any) {
    console.error("[search] fatal:", err);
    return NextResponse.json(
      {
        poems: [],
        total: 0,
        newCount: 0,
        errors: [`خطای سرور: ${err?.message || "نامشخص"}`],
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    name: "Bloomia Search API",
    description: "جستجوی شعر و ترانه از منابع مختلف",
    endpoints: {
      "POST /api/search": "جستجوی اشعار",
      "GET /api/library": "مشاهده کتابخانه",
      "GET /api/stats": "آمار",
      "POST /api/library/favorite": "علامت‌گذاری مورد علاقه",
    },
  });
}
