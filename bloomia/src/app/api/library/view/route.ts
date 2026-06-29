import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * API: PATCH /api/library/view
 * Body: { id: string }
 * علامت‌گذاری به عنوان دیده شده
 */

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "آیدی لازم است" }, { status: 400 });
    }

    const updated = await db.poem.update({
      where: { id },
      data: { viewed: true },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[view] error:", err);
    return NextResponse.json(
      { error: err?.message || "خطای سرور" },
      { status: 500 }
    );
  }
}
