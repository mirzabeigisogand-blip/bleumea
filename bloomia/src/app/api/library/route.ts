import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * API: GET /api/library
 * گرفتن لیست اشعار ذخیره شده با فیلتر و مرتب‌سازی
 */

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const category = url.searchParams.get("category") || undefined;
  const type = url.searchParams.get("type") || undefined;
  const language = url.searchParams.get("language") || undefined;
  const favoriteStr = url.searchParams.get("favorite");
  const favorite = favoriteStr === "true" ? true : favoriteStr === "false" ? false : undefined;
  const search = url.searchParams.get("search") || undefined;
  const sort = url.searchParams.get("sort") || "createdAt";
  const order = url.searchParams.get("order") || "desc";
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1"));
  const pageSize = Math.min(100, Math.max(10, parseInt(url.searchParams.get("pageSize") || "30")));

  try {
    const where: any = {};
    if (category) where.category = category;
    if (type) where.type = type;
    if (language) where.language = language;
    if (favorite !== undefined) where.favorite = favorite;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { author: { contains: search } },
      ];
    }

    const totalCount = await db.poem.count({ where });

    const poems = await db.poem.findMany({
      where,
      orderBy: { [sort]: order },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    const categories = await db.poem.findMany({
      where: { category: { not: null } },
      select: { category: true },
      distinct: ["category"],
    });

    return NextResponse.json({
      poems: poems.map((p) => ({
        ...p,
        originalLines: p.originalLines.split("\n"),
        translation: p.translation ? p.translation.split("\n") : [],
      })),
      total: totalCount,
      page,
      pageSize,
      hasMore: page * pageSize < totalCount,
      categories: categories.map((c) => c.category).filter(Boolean),
    });
  } catch (err: any) {
    console.error("[library] error:", err);
    return NextResponse.json(
      { error: err?.message || "خطای سرور" },
      { status: 500 }
    );
  }
}
