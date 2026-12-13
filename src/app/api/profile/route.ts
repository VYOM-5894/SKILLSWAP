import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUserProfileById } from "@/lib/matching";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const db = getDb();
  const profile = getUserProfileById(db, userId);
  if (!profile) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  return NextResponse.json({ user: profile }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      bio?: string;
      location?: string;
      availability?: string;
    };

    const name = (body.name || "").trim();
    const bio = (body.bio || "").trim();
    const location = (body.location || "Online (All India · IST)").trim() || "Online (All India · IST)";
    const availability = (body.availability || "Flexible (IST)").trim() || "Flexible (IST)";

    if (!name || name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }
    if (bio.length > 500 || location.length > 100 || availability.length > 100) {
      return NextResponse.json(
        { error: "Bio, location, or availability exceeds allowed length." },
        { status: 400 }
      );
    }

    const db = getDb();
    db.prepare(
      "UPDATE users SET name = ?, bio = ?, location = ?, availability = ? WHERE id = ?"
    ).run(name, bio, location, availability, userId);

    const updated = getUserProfileById(db, userId);
    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update profile." }, { status: 400 });
  }
}
