import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * API: GET /api/stats
 * آمار کتابخانه
 */

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const total = await db.poem.count();
    const lyrics = await db.poem.count({ where: { type: "lyric" } });
    const poems = await db.poem.count({ where: { type: "poem" } });
    const favorites = await db.poem.count({ where: { favorite: true } });
    const viewed = await db.poem.count({ where: { viewed: true } });

    // دسته‌ها
    const categoriesRaw = await db.poem.groupBy({
      by: ["category"],
      _count: true,
      where: { category: { not: null } },
      orderBy: { _count: { category: "desc" } },
    });

    // زبان‌ها
    const languagesRaw = await db.poem.groupBy({
      by: ["language"],
      _count: true,
      orderBy: { _count: { language: "desc" } },
    });

    // آخرین لاگ‌ها
    const recentLogs = await db.fetchLog.findMany({
      orderBy: { runAt: "desc" },
      take: 5,
    });

    // آخرین واکشی
    const lastFetch = recentLogs[0]?.runAt || null;
    const totalFetched = await db.fetchLog.aggregate({ _sum: { newItems: true } });

    return NextResponse.json({
      total,
      lyrics,
      poems,
      favorites,
      viewed,
      categories: categoriesRaw.map((c) => ({
        name: c.category,
        count: c._count,
      })),
      languages: languagesRaw.map((l) => ({
        code: l.language,
        count: l._count,
      })),
      lastFetch,
      totalFetched: totalFetched._sum.newItems || 0,
      recentLogs: recentLogs.map((l) => ({
        runAt: l.runAt,
        found: l.found,
        newItems: l.newItems,
        source: l.source,
        success: l.success,
      })),
    });
  } catch (err: any) {
    console.error("[stats] error:", err);
    return NextResponse.json(
      { error: err?.message || "خطای سرور" },
      { status: 500 }
    );
  }
}
