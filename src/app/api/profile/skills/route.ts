import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUserProfileById } from "@/lib/matching";
import { slugifySkill } from "@/lib/seed";
import type { SkillLevel, SkillRelationType } from "@/lib/types";

const VALID_TYPES = new Set<SkillRelationType>(["offer", "want"]);
const VALID_LEVELS = new Set<SkillLevel>(["Beginner", "Intermediate", "Advanced"]);

interface SkillBatchItem {
  name?: string;
  category?: string;
  type?: SkillRelationType;
  level?: SkillLevel;
  notes?: string;
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as SkillBatchItem & {
      skills?: SkillBatchItem[];
    };

    const items: SkillBatchItem[] = Array.isArray(body.skills) && body.skills.length > 0
      ? body.skills
      : [
          {
            name: body.name,
            category: body.category,
            type: body.type,
            level: body.level,
            notes: body.notes,
          },
        ];

    const db = getDb();
    let addedCount = 0;

    for (const entry of items) {
      const type = entry.type || body.type;
      const level = entry.level || body.level || "Intermediate";
      const category = (entry.category || body.category || "Other").trim() || "Other";
      const notes = (entry.notes || "").trim();

      if (!type || !VALID_TYPES.has(type)) {
        return NextResponse.json(
          { error: "Skill type must be 'offer' or 'want'." },
          { status: 400 }
        );
      }
      if (!VALID_LEVELS.has(level)) {
        return NextResponse.json(
          { error: "Invalid proficiency level." },
          { status: 400 }
        );
      }

      // Allow comma-separated rapid skill entry (bounded per HTTP batch for 50k safety)
      const splitNames = (entry.name || "")
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean)
        .slice(0, 25);

      for (const rawSkillName of splitNames) {
        const cleanName = rawSkillName.slice(0, 60);
        const slug = slugifySkill(cleanName);
        if (!slug) continue;

        db.prepare(
          "INSERT OR IGNORE INTO skills (name, slug, category) VALUES (?, ?, ?)"
        ).run(cleanName, slug, category);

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
        addedCount++;
      }
    }

    if (addedCount === 0) {
      return NextResponse.json(
        { error: "Please provide at least one valid skill name." },
        { status: 400 }
      );
    }

    const updated = getUserProfileById(db, userId);
    return NextResponse.json({ user: updated, addedCount });
  } catch {
    return NextResponse.json({ error: "Failed to add skill." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const userSkillIdParam = req.nextUrl.searchParams.get("id");
  const userSkillId = Number(userSkillIdParam);
  if (!Number.isInteger(userSkillId) || userSkillId <= 0) {
    return NextResponse.json({ error: "Invalid skill entry id." }, { status: 400 });
  }

  const db = getDb();
  db.prepare("DELETE FROM user_skills WHERE id = ? AND user_id = ?").run(
    userSkillId,
    userId
  );

  const updated = getUserProfileById(db, userId);
  return NextResponse.json({ user: updated });
}
