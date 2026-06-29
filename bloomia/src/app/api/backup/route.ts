import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * API: GET /api/backup
 * خروجی گرفتن از تمام کتابخانه به صورت JSON
 * برای backup گرفتن و انتقال به یه سرور دیگه
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const poems = await db.poem.findMany({
      orderBy: { createdAt: "asc" },
    });

    const logs = await db.fetchLog.findMany({
      orderBy: { runAt: "asc" },
    });

    const backup = {
      version: "1.0",
      app: "bloomia",
      exportedAt: new Date().toISOString(),
      stats: {
        poemsCount: poems.length,
        logsCount: logs.length,
      },
      poems: poems.map((p) => ({
        ...p,
        originalLines: p.originalLines.split("\n"),
        translation: p.translation ? p.translation.split("\n") : [],
      })),
      logs,
    };

    const filename = `bloomia-backup-${new Date().toISOString().slice(0, 10)}.json`;

    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (err: any) {
    console.error("[backup] error:", err);
    return NextResponse.json(
      { error: err?.message || "خطا در backup" },
      { status: 500 }
    );
  }
}
