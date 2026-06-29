import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fetchFromAllSources, PoemItem } from "@/lib/poetry/sources";
import { translatePoem, categorizePoem } from "@/lib/poetry/translator";
import crypto from "crypto";

/**
 * API: POST /api/auto-fetch
 * جستجوی خودکار - واکشی، ترجمه، دسته‌بندی و ذخیره در کتابخانه
 * این endpoint هر ۵ دقیقه از کلاینت فراخوانی میشه
 */

export const maxDuration = 60;
export const dynamic = "force-dynamic";

// قفل سراسری برای جلوگیری از اجرای همزمان
let isAutoFetching = false;

// تعداد بیشتری واکشی کن تا шанс پیدا کردن آیتم جدید بیشتر بشه
const AUTO_FETCH_LIMIT = 12;

function makeUid(item: PoemItem): string {
  const raw = `${item.source}|${item.title}|${item.author}|${item.originalLines[0]?.slice(0, 50) || ""}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

export async function POST() {
  // اگه در حال اجراست، رد کن
  if (isAutoFetching) {
    return NextResponse.json({
      success: false,
      skipped: true,
      message: "قبلاً در حال اجراست",
    });
  }

  isAutoFetching = true;
  const startedAt = new Date();
  console.log(`[auto-fetch] starting at ${startedAt.toISOString()}`);

  try {
    // واکشی از منابع - تعداد بیشتر برای شانس پیدا کردن جدید
    const items = await fetchFromAllSources({
      limit: AUTO_FETCH_LIMIT,
      preferredType: "both",
    });

    console.log(`[auto-fetch] fetched ${items.length} items`);

    if (items.length === 0) {
      await db.fetchLog.create({
        data: {
          runAt: startedAt,
          found: 0,
          newItems: 0,
          source: "all",
          success: true,
        },
      });

      return NextResponse.json({
        success: true,
        found: 0,
        newItems: 0,
        message: "چیزی پیدا نشد",
      });
    }

    // قبل از ترجمه، تکراری‌ها رو حذف کن (برای صرفه‌جویی در API)
    const newItems: PoemItem[] = [];
    let duplicateCount = 0;

    for (const item of items) {
      const uid = makeUid(item);
      const existing = await db.poem.findUnique({ where: { uid } }).catch(() => null);
      if (existing) {
        duplicateCount++;
        continue;
      }
      item.uid = uid; // ذخیره برای استفاده بعدی
      newItems.push(item);
    }

    console.log(`[auto-fetch] ${newItems.length} new, ${duplicateCount} duplicates`);

    if (newItems.length === 0) {
      // همه تکراری بودن
      await db.fetchLog.create({
        data: {
          runAt: startedAt,
          found: items.length,
          newItems: 0,
          source: "all",
          success: true,
        },
      });

      return NextResponse.json({
        success: true,
        found: items.length,
        newItems: 0,
        duplicates: duplicateCount,
        message: "همه تکراری بودن",
      });
    }

    // ترجمه فقط آیتم‌های جدید
    console.log(`[auto-fetch] translating ${newItems.length} new items...`);
    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      console.log(`[auto-fetch] translate ${i + 1}/${newItems.length}: ${item.title.slice(0, 40)}`);
      const translation = await translatePoem(item);
      item.translation = translation;
      // delay بین ترجمه‌ها برای جلوگیری از rate limit
      if (i < newItems.length - 1) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    // دسته‌بندی
    for (const item of newItems) {
      item.category = categorizePoem(item);
    }

    // ذخیره در دیتابیس
    let savedCount = 0;
    for (const item of newItems) {
      try {
        await db.poem.create({
          data: {
            uid: item.uid!,
            title: item.title.slice(0, 200),
            author: item.author.slice(0, 200),
            type: item.type,
            language: item.language,
            originalLines: item.originalLines.join("\n").slice(0, 10000),
            translation: (item.translation || []).join("\n").slice(0, 10000),
            source: item.source,
            sourceUrl: item.sourceUrl || null,
            album: item.album || null,
            duration: item.duration || null,
            category: item.category || null,
          },
        });
        savedCount++;
      } catch (err: any) {
        // اگه unique constraint خطا داد، یعنی تکراریه
        if (!err?.message?.includes("Unique constraint")) {
          console.error("[auto-fetch] save error:", err?.message);
        }
      }
    }

    // ثبت لاگ
    await db.fetchLog.create({
      data: {
        runAt: startedAt,
        found: items.length,
        newItems: savedCount,
        source: "all",
        success: true,
      },
    });

    const duration = Date.now() - startedAt.getTime();
    console.log(
      `[auto-fetch] done: ${items.length} found, ${savedCount} new saved, ${duplicateCount} duplicates, ${duration}ms`
    );

    return NextResponse.json({
      success: true,
      found: items.length,
      newItems: savedCount,
      duplicates: duplicateCount,
      duration: Math.round(duration / 1000),
      newTitles: newItems.slice(0, savedCount).map((i) => i.title),
    });
  } catch (err: any) {
    console.error("[auto-fetch] fatal:", err);

    await db.fetchLog.create({
      data: {
        runAt: startedAt,
        found: 0,
        newItems: 0,
        source: "all",
        success: false,
        error: err?.message || "نامشخص",
      },
    }).catch(() => {});

    return NextResponse.json(
      {
        success: false,
        error: err?.message || "خطا",
      },
      { status: 500 }
    );
  } finally {
    isAutoFetching = false;
  }
}
