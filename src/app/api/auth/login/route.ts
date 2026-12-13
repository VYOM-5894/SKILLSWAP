import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  isValidEmail,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { getUserProfileById } from "@/lib/matching";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`login:${ip}`, 20, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many sign-in attempts. Try again in ${limit.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    const body = (await req.json()) as {
      email?: string;
      password?: string;
    };

    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!isValidEmail(email) || !password) {
      return NextResponse.json(
        { error: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const db = getDb();
    const userRow = db
      .prepare("SELECT id, email, password_hash FROM users WHERE email = ?")
      .get(email) as
      | { id: number; email: string; password_hash: string }
      | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const profile = getUserProfileById(db, userRow.id);
    const token = signSessionToken(userRow.id);
    const response = NextResponse.json({ user: profile });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Sign in failed." }, { status: 500 });
  }
}
