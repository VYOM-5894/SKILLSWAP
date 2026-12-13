import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { findMatchesForUser, findQuickMatches } from "@/lib/matching";
import { recordApiMetric } from "@/lib/metrics";

export async function GET(req: NextRequest) {
  const t0 = performance.now();
  const db = getDb();
  const sp = req.nextUrl.searchParams;
  const offer = sp.get("offer") || "";
  const want = sp.get("want") || "";
  const category = sp.get("category") || "";
  const city = sp.get("city") || "";
  const q = sp.get("q") || "";
  const modeParam = sp.get("mode") || "all";
  const limit = Number(sp.get("limit") || "18");
  const offset = Number(sp.get("offset") || "0");

  if (offer.trim() || want.trim()) {
    const page = findQuickMatches(db, offer, want, category, q, city, limit, offset);
    recordApiMetric("/api/matches", performance.now() - t0, 200);
    return NextResponse.json({
      matches: page.matches,
      total: page.total,
      hasMore: page.hasMore,
      personalized: false,
    });
  }

  const userId = await getSessionUserId();
  if (userId) {
    const validModes = new Set(["all", "mutual", "can_teach_me", "wants_my_skill"]);
    const mode = validModes.has(modeParam)
      ? (modeParam as "all" | "mutual" | "can_teach_me" | "wants_my_skill")
      : "all";
    const page = findMatchesForUser(db, userId, {
      mode,
      category,
      city,
      q,
      limit,
      offset,
    });
    recordApiMetric("/api/matches", performance.now() - t0, 200);
    return NextResponse.json(
      {
        matches: page.matches,
        total: page.total,
        hasMore: page.hasMore,
        personalized: true,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const page = findQuickMatches(db, "", "", category, q, city, limit, offset);
  recordApiMetric("/api/matches", performance.now() - t0, 200);
  return NextResponse.json({
    matches: page.matches,
    total: page.total,
    hasMore: page.hasMore,
    personalized: false,
  });
}
