import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUserProfileById } from "@/lib/matching";
import { getMonetizationCatalog, listUserOrders } from "@/lib/monetization";

export async function GET() {
  try {
    const db = getDb();
    const userId = await getSessionUserId();
    const catalog = getMonetizationCatalog(db);
    const user = userId ? getUserProfileById(db, userId) : null;
    const orders = userId ? listUserOrders(db, userId) : [];

    return NextResponse.json(
      { catalog, user, orders },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load pricing catalog." },
      { status: 500 }
    );
  }
}
