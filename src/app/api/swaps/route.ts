import { NextRequest, NextResponse } from "next/server";
import { AccountabilityError } from "@/lib/accountability";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { createSwapRequest, listSwapsForUser, SwapActionError } from "@/lib/swaps";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const db = getDb();
  const swaps = listSwapsForUser(db, userId);
  return NextResponse.json({ swaps }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Please sign in to propose a swap." }, { status: 401 });
  }

  const limit = checkRateLimit(`swap-create:${userId}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many swap requests. Wait ${limit.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      receiverId?: number;
      offeredSkillId?: number;
      requestedSkillId?: number;
      message?: string;
    };

    const receiverId = Number(body.receiverId);
    const offeredSkillId = Number(body.offeredSkillId);
    const requestedSkillId = Number(body.requestedSkillId);
    const message = body.message || "";

    if (
      !Number.isInteger(receiverId) ||
      !Number.isInteger(offeredSkillId) ||
      !Number.isInteger(requestedSkillId)
    ) {
      return NextResponse.json(
        { error: "Receiver, offered skill, and requested skill are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const swap = createSwapRequest(db, userId, {
      receiverId,
      offeredSkillId,
      requestedSkillId,
      message,
    });
    return NextResponse.json({ swap }, { status: 201 });
  } catch (err) {
    if (err instanceof SwapActionError || err instanceof AccountabilityError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to create swap request." }, { status: 500 });
  }
}
