import { NextRequest, NextResponse } from "next/server";
import {
  AccountabilityError,
  confirmSwapSession,
  getSwapAccountability,
  reportMissedResponsibility,
  scheduleSwapSession,
} from "@/lib/accountability";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";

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
    const data = getSwapAccountability(db, swapId, userId);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AccountabilityError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to load accountability data." }, { status: 500 });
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

  const { id } = await context.params;
  const swapId = Number(id);
  if (!Number.isInteger(swapId) || swapId <= 0) {
    return NextResponse.json({ error: "Invalid swap id." }, { status: 400 });
  }

  try {
    const body = (await req.json()) as {
      action?: "schedule_session" | "confirm_session" | "report_missed";
      teacherRole?: "me" | "partner";
      topic?: string;
      scheduledFor?: string;
      durationMins?: number;
      sessionId?: number;
      reason?: string;
    };

    const db = getDb();
    if (body.action === "schedule_session") {
      const session = scheduleSwapSession(db, swapId, userId, {
        teacherRole: body.teacherRole === "partner" ? "partner" : "me",
        topic: body.topic || "",
        scheduledFor: body.scheduledFor || "",
        durationMins: body.durationMins,
      });
      return NextResponse.json({ session, accountability: getSwapAccountability(db, swapId, userId) }, { status: 201 });
    }

    if (body.action === "confirm_session") {
      const sessionId = Number(body.sessionId);
      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return NextResponse.json({ error: "Invalid session id." }, { status: 400 });
      }
      const session = confirmSwapSession(db, swapId, sessionId, userId);
      return NextResponse.json({ session, accountability: getSwapAccountability(db, swapId, userId) });
    }

    if (body.action === "report_missed") {
      const result = reportMissedResponsibility(db, swapId, userId, {
        sessionId: body.sessionId ? Number(body.sessionId) : undefined,
        reason: body.reason,
      });
      return NextResponse.json({ result, accountability: getSwapAccountability(db, swapId, userId) });
    }

    return NextResponse.json({ error: "Invalid accountability action." }, { status: 400 });
  } catch (err) {
    if (err instanceof AccountabilityError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Accountability update failed." }, { status: 500 });
  }
}
