import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();

  if (q) {
    const skills = db
      .prepare(
        `SELECT s.id, s.name, s.slug, s.category
         FROM skills s
         LEFT JOIN user_skills us ON us.skill_id = s.id
         WHERE LOWER(s.name) LIKE ? OR LOWER(s.category) LIKE ?
         GROUP BY s.id
         ORDER BY COUNT(us.id) DESC, s.name ASC
         LIMIT 50`
      )
      .all(`%${q}%`, `%${q}%`);
    return NextResponse.json({ skills });
  }

  const skills = db
    .prepare(
      `SELECT s.id, s.name, s.slug, s.category
       FROM skills s
       LEFT JOIN user_skills us ON us.skill_id = s.id
       GROUP BY s.id
       ORDER BY COUNT(us.id) DESC, s.name ASC
       LIMIT 50`
    )
    .all();
  return NextResponse.json({ skills });
}
