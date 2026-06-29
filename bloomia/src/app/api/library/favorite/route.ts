import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * API: PATCH /api/library/favorite
 * Body: { id: string, favorite: boolean }
 * علامت‌گذاری یا حذف علامت مورد علاقه
 */

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, favorite } = body;

    if (!id) {
      return NextResponse.json({ error: "آیدی لازم است" }, { status: 400 });
    }

    const updated = await db.poem.update({
      where: { id },
      data: { favorite: !!favorite },
    });

    return NextResponse.json({ success: true, poem: updated });
  } catch (err: any) {
    console.error("[favorite] error:", err);
    return NextResponse.json(
      { error: err?.message || "خطای سرور" },
      { status: 500 }
    );
  }
}
