import { NextRequest, NextResponse } from "next/server";
import { AccountabilityError } from "@/lib/accountability";
import { getSessionUserId } from "@/lib/auth";
import {
  BoardRequestError,
  listLiveDashboardRequests,
  listTrackRecord,
  uploadBoardRequest,
} from "@/lib/board";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const db = getDb();
  const userId = await getSessionUserId();
  const sp = req.nextUrl.searchParams;
  const q = sp.get("q") || "";
  const city = sp.get("city") || "";
  const limit = Number(sp.get("limit") || "24");
  const offset = Number(sp.get("offset") || "0");

  const live = listLiveDashboardRequests(db, { q, city, limit, offset });
  const trackRecord = listTrackRecord(db, userId);

  return NextResponse.json(
    {
      requests: live.requests,
      total: live.total,
      trackRecord,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json(
      { error: "Please sign in to upload a swap request." },
      { status: 401 }
    );
  }

  const limit = checkRateLimit(`board-post:${userId}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests uploaded. Try again in ${limit.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      offerSkillName?: string;
      wantSkillName?: string;
      level?: string;
      city?: string;
      availability?: string;
      notes?: string;
      attachmentName?: string;
      attachmentNote?: string;
    };

    const db = getDb();
    const created = uploadBoardRequest(db, userId, {
      offerSkillName: body.offerSkillName || "",
      wantSkillName: body.wantSkillName || "",
      level: body.level,
      city: body.city,
      availability: body.availability,
      notes: body.notes,
      attachmentName: body.attachmentName,
      attachmentNote: body.attachmentNote,
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    if (err instanceof BoardRequestError || err instanceof AccountabilityError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Failed to upload swap request." },
      { status: 500 }
    );
  }
}
