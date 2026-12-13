import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { recordApiMetric } from "@/lib/metrics";

export async function GET() {
  const t0 = performance.now();
  try {
    const db = getDb();
    const row = db.prepare("SELECT COUNT(*) AS users FROM users").get() as {
      users: number;
    };
    recordApiMetric("/api/health", performance.now() - t0, 200);
    return NextResponse.json({
      ok: true,
      status: "healthy",
      users: row.users,
      timestamp: new Date().toISOString(),
    });
  } catch {
    recordApiMetric("/api/health", performance.now() - t0, 503);
    return NextResponse.json(
      { ok: false, status: "unhealthy" },
      { status: 503 }
    );
  }
}
