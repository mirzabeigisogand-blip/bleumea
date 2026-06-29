import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * API: DELETE /api/library/[id]
 * حذف یک شعر از کتابخانه
 */

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    await db.poem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[delete] error:", err);
    return NextResponse.json(
      { error: err?.message || "خطای سرور" },
      { status: 500 }
    );
  }
}
