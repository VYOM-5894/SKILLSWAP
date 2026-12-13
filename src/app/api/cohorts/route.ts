import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { MonetizationError, submitCohortInquiry } from "@/lib/monetization";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`cohort:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = (await req.json()) as {
      orgName?: string;
      contactName?: string;
      contactEmail?: string;
      orgType?: "college" | "company" | "bootcamp";
      seatCount?: number;
      goals?: string;
    };

    const db = getDb();
    const inquiry = submitCohortInquiry(db, {
      orgName: body.orgName || "",
      contactName: body.contactName || "",
      contactEmail: body.contactEmail || "",
      orgType: body.orgType || "college",
      seatCount: Number(body.seatCount || 50),
      goals: body.goals,
    });

    return NextResponse.json({ inquiry }, { status: 201 });
  } catch (err) {
    if (err instanceof MonetizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Could not submit cohort inquiry." },
      { status: 500 }
    );
  }
}
