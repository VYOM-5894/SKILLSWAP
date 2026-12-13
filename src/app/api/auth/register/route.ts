import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  hashPassword,
  isValidEmail,
  SESSION_COOKIE_NAME,
  signSessionToken,
  validatePasswordStrength,
} from "@/lib/auth";
import { getUserProfileById } from "@/lib/matching";
import { getPublicSiteSettings } from "@/lib/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { slugifySkill } from "@/lib/seed";
import type { SkillLevel } from "@/lib/types";

const AVATAR_PALETTE = [
  "#C66B4E",
  "#2E6F5E",
  "#8C6239",
  "#6D5A72",
  "#3D6A80",
  "#A65353",
];

type SkillInput =
  | string
  | {
      name?: string;
      category?: string;
      level?: SkillLevel;
      notes?: string;
    };

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`register:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many registrations. Try again in ${limit.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      location?: string;
      availability?: string;
      bio?: string;
      offerSkill?: string;
      wantSkill?: string;
      offerSkills?: SkillInput[];
      wantSkills?: SkillInput[];
    };

    const name = (body.name || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!name || name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }

    if (!isValidEmail(email) || email.length > 160) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const db = getDb();
    const siteSettings = getPublicSiteSettings(db);
    if (siteSettings.allow_registrations === "false") {
      return NextResponse.json(
        { error: "New registrations are temporarily paused by the administrator." },
        { status: 403 }
      );
    }

    const existing = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(email) as { id: number } | undefined;

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const avatarColor =
      AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
    const passwordHash = hashPassword(password);

    const res = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, bio, location, availability, avatar_color)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        email,
        passwordHash,
        (body.bio || "").trim(),
        (body.location || "Online (All India · IST)").trim() || "Online (All India · IST)",
        (body.availability || "Weekday Evenings (7–9 PM IST)").trim() ||
          "Weekday Evenings (7–9 PM IST)",
        avatarColor
      );

    const userId = Number(res.lastInsertRowid);

    const attachSkill = (item: SkillInput, type: "offer" | "want") => {
      const rawName = typeof item === "string" ? item : item.name || "";
      const clean = rawName.trim();
      if (!clean) return;
      const slug = slugifySkill(clean);
      if (!slug) return;

      const category =
        typeof item === "string" ? "Other" : (item.category || "Other").trim() || "Other";
      const level: SkillLevel =
        typeof item === "string"
          ? type === "offer"
            ? "Intermediate"
            : "Beginner"
          : item.level || (type === "offer" ? "Intermediate" : "Beginner");
      const notes = typeof item === "string" ? "" : (item.notes || "").trim();

      db.prepare("INSERT OR IGNORE INTO skills (name, slug, category) VALUES (?, ?, ?)").run(
        clean,
        slug,
        category
      );
      const skill = db
        .prepare("SELECT id FROM skills WHERE slug = ?")
        .get(slug) as { id: number };
      db.prepare(
        `INSERT INTO user_skills (user_id, skill_id, type, level, notes)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id, skill_id, type) DO UPDATE SET
           level = excluded.level,
           notes = excluded.notes`
      ).run(userId, skill.id, type, level, notes);
    };

    const allOffers: SkillInput[] = [
      ...(body.offerSkills || []),
      ...(body.offerSkill ? body.offerSkill.split(",") : []),
    ];
    const allWants: SkillInput[] = [
      ...(body.wantSkills || []),
      ...(body.wantSkill ? body.wantSkill.split(",") : []),
    ];

    for (const item of allOffers) attachSkill(item, "offer");
    for (const item of allWants) attachSkill(item, "want");

    const profile = getUserProfileById(db, userId);
    const token = signSessionToken(userId);
    const response = NextResponse.json({ user: profile }, { status: 201 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
