import { NextResponse } from "next/server";
import { getUserAccountabilityLogs } from "@/lib/accountability";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const db = getDb();
  const logs = getUserAccountabilityLogs(db, userId);
  return NextResponse.json({ logs }, { headers: { "Cache-Control": "no-store" } });
}
