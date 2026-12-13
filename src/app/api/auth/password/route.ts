import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  getSessionUserId,
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/auth";

export async function PATCH(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    const currentPassword = body.currentPassword || "";
    const newPassword = body.newPassword || "";

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      return NextResponse.json({ error: strengthError }, { status: 400 });
    }

    const db = getDb();
    const row = db
      .prepare("SELECT id, password_hash FROM users WHERE id = ?")
      .get(userId) as { id: number; password_hash: string } | undefined;

    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 403 }
      );
    }

    const nextHash = hashPassword(newPassword);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(nextHash, userId);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update password." }, { status: 500 });
  }
}
