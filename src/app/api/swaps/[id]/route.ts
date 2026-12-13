import { NextRequest, NextResponse } from "next/server";
import { AccountabilityError } from "@/lib/accountability";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { SwapActionError, updateSwapStatus } from "@/lib/swaps";
import type { SwapStatus } from "@/lib/types";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  const swapId = Number(id);
  if (!Number.isInteger(swapId) || swapId <= 0) {
    return NextResponse.json({ error: "Invalid swap id." }, { status: 400 });
  }

  try {
    const body = (await req.json()) as { status?: SwapStatus };
    if (!body.status) {
      return NextResponse.json({ error: "Status is required." }, { status: 400 });
    }

    const db = getDb();
    const swap = updateSwapStatus(db, swapId, userId, body.status);
    return NextResponse.json({ swap });
  } catch (err) {
    if (err instanceof SwapActionError || err instanceof AccountabilityError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to update swap." }, { status: 500 });
  }
}
