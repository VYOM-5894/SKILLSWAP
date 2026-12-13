import { NextRequest, NextResponse } from "next/server";
import {
  AdminAuthError,
  assertIsAdmin,
  browseDatabaseTable,
  executeAdminSql,
  getDatabaseTablesMeta,
} from "@/lib/admin";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    assertIsAdmin(db, await getSessionUserId());

    const table = req.nextUrl.searchParams.get("table");
    if (!table) {
      const tables = getDatabaseTablesMeta(db);
      return NextResponse.json({ tables }, { headers: { "Cache-Control": "no-store" } });
    }

    const limit = Number(req.nextUrl.searchParams.get("limit") || "25");
    const offset = Number(req.nextUrl.searchParams.get("offset") || "0");
    const data = browseDatabaseTable(db, table, limit, offset);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Database browse failed." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const db = getDb();
    assertIsAdmin(db, await getSessionUserId());

    const body = (await req.json()) as { sql?: string; allowWrite?: boolean };
    const result = executeAdminSql(db, body.sql || "", Boolean(body.allowWrite));
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const msg = err instanceof Error ? err.message : "SQL execution failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
