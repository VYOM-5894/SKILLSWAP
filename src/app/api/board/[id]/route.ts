import { NextRequest, NextResponse } from "next/server";
import { AccountabilityError } from "@/lib/accountability";
import { getSessionUserId } from "@/lib/auth";
import {
  BoardRequestError,
  creatorConfirmBoardRequest,
  creatorDeclineResponder,
  respondAcceptBoardRequest,
  withdrawBoardRequest,
} from "@/lib/board";
import { getDb } from "@/lib/db";

type BoardAction = "respond_accept" | "creator_confirm" | "creator_decline" | "withdraw";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const { id } = await context.params;
  const requestId = Number(id);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    return NextResponse.json({ error: "Invalid request id." }, { status: 400 });
  }

  try {
    const body = (await req.json()) as { action?: BoardAction; note?: string };
    const db = getDb();

    let updated;
    if (body.action === "respond_accept") {
      updated = respondAcceptBoardRequest(db, requestId, userId, body.note || "");
    } else if (body.action === "creator_confirm") {
      updated = creatorConfirmBoardRequest(db, requestId, userId);
    } else if (body.action === "creator_decline") {
      updated = creatorDeclineResponder(db, requestId, userId);
    } else if (body.action === "withdraw") {
      updated = withdrawBoardRequest(db, requestId, userId);
    } else {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    return NextResponse.json({ request: updated });
  } catch (err) {
    if (err instanceof BoardRequestError || err instanceof AccountabilityError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to update request." }, { status: 500 });
  }
}
