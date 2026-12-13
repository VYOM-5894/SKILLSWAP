import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUserProfileById } from "@/lib/matching";
import {
  createAndCompleteCheckout,
  MonetizationError,
} from "@/lib/monetization";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { OrderItemType } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "Please sign in to complete your upgrade or top-up." },
        { status: 401 }
      );
    }

    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`checkout:${userId}:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many checkout requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = (await req.json()) as {
      itemType?: OrderItemType;
      itemRefId?: number | null;
      paymentMethod?: string;
      idempotencyKey?: string;
    };

    if (!body.itemType) {
      return NextResponse.json({ error: "itemType is required." }, { status: 400 });
    }

    const db = getDb();
    const result = createAndCompleteCheckout(db, userId, {
      itemType: body.itemType,
      itemRefId: body.itemRefId ?? null,
      paymentMethod: body.paymentMethod,
      idempotencyKey: body.idempotencyKey,
    });

    const user = getUserProfileById(db, userId);

    return NextResponse.json({
      order: result.order,
      alreadyProcessed: result.alreadyProcessed,
      user,
    });
  } catch (err) {
    if (err instanceof MonetizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Checkout failed. Please try again." },
      { status: 500 }
    );
  }
}
