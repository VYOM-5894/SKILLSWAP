import { NextResponse } from "next/server";
import {
  AdminAuthError,
  assertIsAdmin,
  getDatabaseTablesMeta,
} from "@/lib/admin";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    assertIsAdmin(db, await getSessionUserId());

    const tables = getDatabaseTablesMeta(db);
    const dump: Record<string, unknown[]> = {};

    for (const t of tables) {
      const rows = db
        .prepare(`SELECT * FROM "${t.name}" LIMIT 1000`)
        .all() as unknown as Array<Record<string, unknown>>;
      dump[t.name] = rows.map((r) =>
        "password_hash" in r ? { ...r, password_hash: "[redacted]" } : r
      );
    }

    return new NextResponse(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          tables: dump,
        },
        null,
        2
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="skillswap-backup-${Date.now()}.json"`,
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Export failed." }, { status: 500 });
  }
}
