import { NextResponse } from "next/server";
import { getSessionUserId, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUserProfileById } from "@/lib/matching";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ user: null });
  }
  const db = getDb();
  const profile = getUserProfileById(db, userId);
  if (!profile) {
    const res = NextResponse.json({ user: null });
    res.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return res;
  }
  return NextResponse.json(
    { user: profile },
    { headers: { "Cache-Control": "no-store" } }
  );
}
