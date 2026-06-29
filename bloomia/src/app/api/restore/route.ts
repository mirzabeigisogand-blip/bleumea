import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * API: POST /api/restore
 * بازگرداندن backup - body باید JSON باش که از /api/backup گرفته شده
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body || !body.poems || !Array.isArray(body.poems)) {
      return NextResponse.json(
        { error: "فرمت backup نامعتبره" },
        { status: 400 }
      );
    }

    let restored = 0;
    let skipped = 0;

    for (const poem of body.poems) {
      try {
        if (!poem.uid) {
          skipped++;
          continue;
        }

        const existing = await db.poem.findUnique({ where: { uid: poem.uid } });
        if (existing) {
          skipped++;
          continue;
        }

        await db.poem.create({
          data: {
            uid: poem.uid,
            title: (poem.title || "بدون عنوان").slice(0, 200),
            author: (poem.author || "نامشخص").slice(0, 200),
            type: poem.type || "poem",
            language: poem.language || "en",
            originalLines: Array.isArray(poem.originalLines)
              ? poem.originalLines.join("\n").slice(0, 10000)
              : (poem.originalLines || "").slice(0, 10000),
            translation: Array.isArray(poem.translation)
              ? poem.translation.join("\n").slice(0, 10000)
              : (poem.translation || "").slice(0, 10000),
            source: poem.source || "imported",
            sourceUrl: poem.sourceUrl || null,
            album: poem.album || null,
            duration: poem.duration || null,
            category: poem.category || null,
            favorite: poem.favorite || false,
            viewed: poem.viewed || false,
          },
        });
        restored++;
      } catch (err) {
        console.error("[restore] poem error:", err);
        skipped++;
      }
    }

    return NextResponse.json({
      success: true,
      restored,
      skipped,
      total: body.poems.length,
    });
  } catch (err: any) {
    console.error("[restore] error:", err);
    return NextResponse.json(
      { error: err?.message || "خطا در restore" },
      { status: 500 }
    );
  }
}
