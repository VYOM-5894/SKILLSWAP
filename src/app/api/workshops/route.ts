import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUserProfileById } from "@/lib/matching";
import {
  canHostWorkshop,
  createWorkshop,
  getMonetizationCatalog,
  listWorkshops,
  MonetizationError,
} from "@/lib/monetization";

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const viewerId = await getSessionUserId();
    const category = req.nextUrl.searchParams.get("category") || "All";
    const workshops = listWorkshops(db, { category, viewerId });
    const catalog = getMonetizationCatalog(db);
    const viewer = viewerId ? getUserProfileById(db, viewerId) : null;
    const hostEligibility = viewer
      ? canHostWorkshop(
          {
            planTier: viewer.planTier,
            trustScore: viewer.trustScore,
            teachingStreak: viewer.teachingStreak,
          },
          catalog
        )
      : {
          eligible: false,
          reason: "Sign in to check your host eligibility.",
        };

    return NextResponse.json(
      { workshops, catalog, hostEligibility },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load workshops." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const body = (await req.json()) as {
      title?: string;
      skillName?: string;
      category?: string;
      city?: string;
      scheduledFor?: string;
      durationMins?: number;
      priceInr?: number;
      maxSeats?: number;
      description?: string;
    };

    const db = getDb();
    const workshop = createWorkshop(db, userId, {
      title: body.title || "",
      skillName: body.skillName || "",
      category: body.category || "Other",
      city: body.city || "Online (All India · IST)",
      scheduledFor: body.scheduledFor || "",
      durationMins: body.durationMins,
      priceInr: Number(body.priceInr || 0),
      maxSeats: body.maxSeats,
      description: body.description,
    });

    return NextResponse.json({ workshop }, { status: 201 });
  } catch (err) {
    if (err instanceof MonetizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Failed to create workshop." },
      { status: 500 }
    );
  }
}
