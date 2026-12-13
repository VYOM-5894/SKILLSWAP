import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  addMessageToSwap,
  listMessagesForSwap,
  SwapActionError,
} from "@/lib/swaps";

export async function GET(
  _req: NextRequest,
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
    const db = getDb();
    const messages = listMessagesForSwap(db, swapId, userId);
    return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof SwapActionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to load messages." }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const limit = checkRateLimit(`msg:${userId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Slow down—try again in ${limit.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const { id } = await context.params;
  const swapId = Number(id);
  if (!Number.isInteger(swapId) || swapId <= 0) {
    return NextResponse.json({ error: "Invalid swap id." }, { status: 400 });
  }

  try {
    const body = (await req.json()) as { body?: string };
    const db = getDb();
    const message = addMessageToSwap(db, swapId, userId, body.body || "");
    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    if (err instanceof SwapActionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to send message." }, { status: 500 });
  }
}
