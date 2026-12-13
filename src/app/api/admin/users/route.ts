import { NextRequest, NextResponse } from "next/server";
import {
  AdminAuthError,
  adminUpdateUser,
  assertIsAdmin,
  listAdminUsers,
} from "@/lib/admin";
import { getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const userId = await getSessionUserId();
    assertIsAdmin(db, userId);

    const q = req.nextUrl.searchParams.get("q") || "";
    const users = listAdminUsers(db, q);
    return NextResponse.json({ users }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to list users." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const db = getDb();
    const adminId = assertIsAdmin(db, await getSessionUserId());

    const body = (await req.json()) as {
      targetUserId?: number;
      type?: "adjust" | "restrict_7d" | "unrestrict" | "set_role" | "delete";
      trustScore?: number;
      skillCredits?: number;
      role?: "user" | "admin";
    };

    const targetId = Number(body.targetUserId);
    if (!Number.isInteger(targetId) || targetId <= 0 || !body.type) {
      return NextResponse.json({ error: "Invalid target user or action." }, { status: 400 });
    }

    let action:
      | { type: "adjust"; trustScore?: number; skillCredits?: number }
      | { type: "restrict_7d" }
      | { type: "unrestrict" }
      | { type: "set_role"; role: "user" | "admin" }
      | { type: "delete" };

    if (body.type === "adjust") {
      action = {
        type: "adjust",
        trustScore: body.trustScore,
        skillCredits: body.skillCredits,
      };
    } else if (body.type === "set_role") {
      action = { type: "set_role", role: body.role === "admin" ? "admin" : "user" };
    } else {
      action = { type: body.type };
    }

    const result = adminUpdateUser(db, adminId, targetId, action);
    return NextResponse.json({ result });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Admin user update failed." }, { status: 500 });
  }
}
