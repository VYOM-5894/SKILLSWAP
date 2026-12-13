import { NextRequest, NextResponse } from "next/server";
import {
  AdminAuthError,
  assertIsAdmin,
  getAdminPerformanceMatrix,
  updateSiteSetting,
} from "@/lib/admin";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { MonetizationError, updateCohortInquiryStatus } from "@/lib/monetization";

export async function GET() {
  try {
    const db = getDb();
    const userId = await getSessionUserId();
    assertIsAdmin(db, userId);

    const matrix = getAdminPerformanceMatrix(db);
    return NextResponse.json(matrix, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AdminAuthError || err instanceof MonetizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to load admin overview." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const db = getDb();
    const userId = await getSessionUserId();
    assertIsAdmin(db, userId);

    const body = (await req.json()) as {
      key?: string;
      value?: string;
      boardWithdrawId?: number;
      swapCancelId?: number;
      cohortId?: number;
      cohortStatus?: "new" | "contacted" | "active";
    };

    if (body.cohortId && body.cohortStatus) {
      updateCohortInquiryStatus(db, Number(body.cohortId), body.cohortStatus);
      return NextResponse.json({ ok: true });
    }

    if (body.boardWithdrawId) {
      db.prepare(
        "UPDATE swap_board_requests SET status = 'withdrawn', removed_from_live_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
      ).run(Number(body.boardWithdrawId));
      return NextResponse.json({ ok: true });
    }

    if (body.swapCancelId) {
      db.prepare(
        "UPDATE swap_requests SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
      ).run(Number(body.swapCancelId));
      return NextResponse.json({ ok: true });
    }

    if (body.key !== undefined && body.value !== undefined) {
      const settings = updateSiteSetting(db, body.key, String(body.value));
      return NextResponse.json({ settings });
    }

    return NextResponse.json({ error: "No valid admin action supplied." }, { status: 400 });
  } catch (err) {
    if (err instanceof AdminAuthError || err instanceof MonetizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Admin update failed." }, { status: 500 });
  }
}
