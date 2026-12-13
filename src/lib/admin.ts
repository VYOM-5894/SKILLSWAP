import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { getRuntimePerformanceStats } from "./metrics.ts";
import { listCohortInquiries } from "./monetization.ts";

export class AdminAuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 403) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function assertIsAdmin(db: DatabaseSync, userId: number | null): number {
  if (!userId) {
    throw new AdminAuthError("Authentication required.", 401);
  }
  const row = db
    .prepare("SELECT id, role FROM users WHERE id = ?")
    .get(userId) as { id: number; role: string } | undefined;

  if (!row || row.role !== "admin") {
    throw new AdminAuthError("Administrator access required.", 403);
  }
  return row.id;
}

export function getPublicSiteSettings(db: DatabaseSync): Record<string, string> {
  const rows = db
    .prepare("SELECT key, value FROM site_settings")
    .all() as unknown as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

export function updateSiteSetting(
  db: DatabaseSync,
  key: string,
  value: string
): Record<string, string> {
  const allowedKeys = new Set([
    "announcement_banner",
    "maintenance_mode",
    "allow_registrations",
    "escrow_stake_credits",
    "completion_bonus_credits",
    "pro_monthly_inr",
    "pro_yearly_inr",
    "workshop_fee_percent",
    "workshop_min_trust",
    "workshop_min_streak",
    "free_board_post_limit",
  ]);
  if (!allowedKeys.has(key)) {
    throw new AdminAuthError("Unknown setting key.", 400);
  }
  db.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
  ).run(key, value.trim().slice(0, 300));
  return getPublicSiteSettings(db);
}

function getDbFileSizeKb(): number {
  try {
    const dbPath =
      process.env.SKILLSWAP_DB_PATH ||
      path.join(process.cwd(), "data", "skill-swap.db");
    if (dbPath === ":memory:") return 0;
    let total = 0;
    for (const suffix of ["", "-wal", "-shm"]) {
      const p = `${dbPath}${suffix}`;
      if (fs.existsSync(p)) {
        total += fs.statSync(p).size;
      }
    }
    return Number((total / 1024).toFixed(1));
  } catch {
    return 0;
  }
}

export function getAdminPerformanceMatrix(db: DatabaseSync) {
  const userCounts = db
    .prepare(
      `SELECT
         COUNT(*) AS totalUsers,
         SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS adminCount,
         SUM(CASE WHEN trust_score < 70 THEN 1 ELSE 0 END) AS probationUsers,
         SUM(CASE WHEN restricted_until IS NOT NULL AND datetime(restricted_until) > datetime('now') THEN 1 ELSE 0 END) AS restrictedUsers,
         ROUND(AVG(trust_score), 1) AS avgTrustScore,
         SUM(skill_credits) AS totalCreditsCirculating
       FROM users`
    )
    .get() as Record<string, number>;

  const swapCounts = db
    .prepare(
      `SELECT
         COUNT(*) AS totalSwaps,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingSwaps,
         SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) AS activeSwaps,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedSwaps
       FROM swap_requests`
    )
    .get() as Record<string, number>;

  const boardCounts = db
    .prepare(
      `SELECT
         COUNT(*) AS totalBoardRequests,
         SUM(CASE WHEN status IN ('open', 'awaiting_creator') THEN 1 ELSE 0 END) AS liveBoardActive,
         SUM(CASE WHEN status = 'matched' THEN 1 ELSE 0 END) AS boardBothAccepted
       FROM swap_board_requests`
    )
    .get() as Record<string, number>;

  const sessionCounts = db
    .prepare(
      `SELECT
         COUNT(*) AS totalSessions,
         SUM(CASE WHEN status = 'verified' THEN 1 ELSE 0 END) AS verifiedSessions,
         SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduledSessions,
         SUM(CASE WHEN status = 'missed' THEN 1 ELSE 0 END) AS missedSessions
       FROM swap_sessions`
    )
    .get() as Record<string, number>;

  const escrowLocked = (
    db
      .prepare(
        "SELECT COALESCE(SUM(stake_per_user * 2), 0) AS lockedCredits FROM swap_escrow WHERE status = 'locked'"
      )
      .get() as { lockedCredits: number }
  ).lockedCredits;

  const topSkills = db
    .prepare(
      `SELECT
         s.name,
         s.category,
         SUM(CASE WHEN us.type = 'offer' THEN 1 ELSE 0 END) AS offers,
         SUM(CASE WHEN us.type = 'want' THEN 1 ELSE 0 END) AS wants
       FROM skills s
       LEFT JOIN user_skills us ON us.skill_id = s.id
       GROUP BY s.id
       ORDER BY (offers + wants) DESC, s.name ASC
       LIMIT 8`
    )
    .all() as unknown as Array<{
    name: string;
    category: string;
    offers: number;
    wants: number;
  }>;

  const recentAudit = db
    .prepare(
      `SELECT
         al.id, al.user_id AS userId, u.name AS userName,
         al.event_type AS eventType, al.credit_delta AS creditDelta,
         al.trust_delta AS trustDelta, al.detail, al.created_at AS createdAt
       FROM accountability_logs al
       JOIN users u ON u.id = al.user_id
       ORDER BY al.id DESC
       LIMIT 15`
    )
    .all();

  const tables = getDatabaseTablesMeta(db);

  const revenueRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(amount_inr), 0) AS grossGmvInr,
         COALESCE(SUM(platform_fee_inr), 0) AS netPlatformRevenueInr,
         COALESCE(SUM(CASE WHEN item_type IN ('pro_monthly', 'pro_yearly') THEN platform_fee_inr ELSE 0 END), 0) AS proRevenueInr,
         COALESCE(SUM(CASE WHEN item_type = 'credit_pack' THEN platform_fee_inr ELSE 0 END), 0) AS creditPackRevenueInr,
         COALESCE(SUM(CASE WHEN item_type = 'workshop_seat' THEN platform_fee_inr ELSE 0 END), 0) AS workshopCommissionInr,
         COALESCE(SUM(creator_payout_inr), 0) AS creatorPayoutsInr,
         COUNT(*) AS paidOrdersCount
       FROM payment_orders
       WHERE status = 'paid'`
    )
    .get() as Record<string, number>;

  const activeProUsers = (
    db
      .prepare("SELECT COUNT(*) AS c FROM users WHERE plan_tier = 'pro'")
      .get() as { c: number }
  ).c;

  const openWorkshopsCount = (
    db
      .prepare("SELECT COUNT(*) AS c FROM workshops WHERE status = 'open'")
      .get() as { c: number }
  ).c;

  const cohortInquiries = listCohortInquiries(db);

  const recentOrders = db
    .prepare(
      `SELECT
         po.id, po.order_ref AS orderRef, po.user_id AS userId, u.name AS userName,
         po.item_type AS itemType, po.item_label AS itemLabel, po.amount_inr AS amountInr,
         po.platform_fee_inr AS platformFeeInr, po.creator_payout_inr AS creatorPayoutInr,
         po.payment_method AS paymentMethod, po.status, po.created_at AS createdAt
       FROM payment_orders po
       JOIN users u ON u.id = po.user_id
       ORDER BY po.id DESC
       LIMIT 15`
    )
    .all();

  const totalUsers = Number(userCounts.totalUsers || 0);
  const proConversionRatePct =
    totalUsers > 0 ? Number(((activeProUsers / totalUsers) * 100).toFixed(1)) : 0;

  return {
    runtime: {
      ...getRuntimePerformanceStats(),
      dbSizeKb: getDbFileSizeKb(),
    },
    kpis: {
      ...userCounts,
      ...swapCounts,
      ...boardCounts,
      ...sessionCounts,
      lockedEscrowCredits: escrowLocked,
    },
    revenue: {
      ...revenueRow,
      activeProUsers,
      proConversionRatePct,
      openWorkshopsCount,
      cohortLeadsCount: cohortInquiries.length,
    },
    recentOrders,
    cohortInquiries,
    topSkills,
    recentAudit,
    settings: getPublicSiteSettings(db),
    tables,
  };
}

export function getDatabaseTablesMeta(db: DatabaseSync) {
  const tableRows = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC"
    )
    .all() as unknown as Array<{ name: string }>;

  return tableRows.map((t) => {
    const cnt = (
      db.prepare(`SELECT COUNT(*) AS c FROM "${t.name}"`).get() as { c: number }
    ).c;
    const cols = db
      .prepare(`PRAGMA table_info("${t.name}")`)
      .all() as unknown as Array<{ name: string; type: string }>;
    return {
      name: t.name,
      rowCount: cnt,
      columns: cols.map((c) => `${c.name} (${c.type || "TEXT"})`),
    };
  });
}

export function browseDatabaseTable(
  db: DatabaseSync,
  tableName: string,
  limit = 25,
  offset = 0
) {
  const validTables = new Set(getDatabaseTablesMeta(db).map((t) => t.name));
  if (!validTables.has(tableName)) {
    throw new AdminAuthError("Table not found.", 404);
  }
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const safeOffset = Math.max(0, offset);

  const rows = db
    .prepare(`SELECT * FROM "${tableName}" ORDER BY 1 DESC LIMIT ? OFFSET ?`)
    .all(safeLimit, safeOffset) as unknown as Array<Record<string, unknown>>;

  // Mask password_hash in browser view for defense-in-depth
  const sanitized = rows.map((r) => {
    if ("password_hash" in r) {
      return { ...r, password_hash: "[scrypt-protected]" };
    }
    return r;
  });

  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM "${tableName}"`).get() as { c: number }
  ).c;

  return { table: tableName, rows: sanitized, total };
}

export function executeAdminSql(
  db: DatabaseSync,
  sql: string,
  allowWrite = false
): {
  columns: string[];
  rows: Array<Record<string, unknown>>;
  changes?: number;
  durationMs: number;
} {
  const clean = sql.trim();
  if (!clean || clean.length > 2000) {
    throw new AdminAuthError("Provide a SQL query (1–2000 characters).", 400);
  }

  // Block destructive schema-level / multi-statement attacks
  if (
    /\b(DROP|ALTER|ATTACH|DETACH|VACUUM)\b/i.test(clean) ||
    clean.includes(";") && clean.replace(/;\s*$/, "").includes(";")
  ) {
    throw new AdminAuthError(
      "Multi-statement queries and DDL commands (DROP/ALTER/ATTACH) are blocked for safety.",
      400
    );
  }

  const normalized = clean.replace(/;\s*$/, "");
  const isReadOnly = /^(SELECT|PRAGMA|WITH|EXPLAIN)\b/i.test(normalized);

  if (!isReadOnly && !allowWrite) {
    throw new AdminAuthError(
      "Write SQL detected. Enable 'Allow Write SQL' checkbox to execute UPDATE/INSERT/DELETE.",
      403
    );
  }

  const t0 = performance.now();
  if (isReadOnly) {
    const rawRows = db.prepare(normalized).all() as unknown as Array<
      Record<string, unknown>
    >;
    const limited = rawRows.slice(0, 100).map((r) => {
      if ("password_hash" in r) {
        return { ...r, password_hash: "[scrypt-protected]" };
      }
      return r;
    });
    const columns = limited[0] ? Object.keys(limited[0]) : [];
    return {
      columns,
      rows: limited,
      durationMs: Number((performance.now() - t0).toFixed(2)),
    };
  }

  const info = db.prepare(normalized).run();
  return {
    columns: ["changes", "lastInsertRowid"],
    rows: [
      {
        changes: Number(info.changes),
        lastInsertRowid: Number(info.lastInsertRowid),
      },
    ],
    changes: Number(info.changes),
    durationMs: Number((performance.now() - t0).toFixed(2)),
  };
}

export function listAdminUsers(db: DatabaseSync, q = "") {
  const cleanQ = q.trim().toLowerCase();
  if (cleanQ) {
    const like = `%${cleanQ}%`;
    return db
      .prepare(
        `SELECT id, name, email, role, location, trust_score AS trustScore,
                skill_credits AS skillCredits, teaching_streak AS teachingStreak,
                defaults_count AS defaultsCount, restricted_until AS restrictedUntil,
                created_at AS createdAt
         FROM users
         WHERE LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(location) LIKE ?
         ORDER BY id DESC
         LIMIT 100`
      )
      .all(like, like, like);
  }
  return db
    .prepare(
      `SELECT id, name, email, role, location, trust_score AS trustScore,
              skill_credits AS skillCredits, teaching_streak AS teachingStreak,
              defaults_count AS defaultsCount, restricted_until AS restrictedUntil,
              created_at AS createdAt
       FROM users
       ORDER BY id DESC
       LIMIT 100`
    )
    .all();
}

export function adminUpdateUser(
  db: DatabaseSync,
  adminUserId: number,
  targetUserId: number,
  action:
    | { type: "adjust"; trustScore?: number; skillCredits?: number }
    | { type: "restrict_7d" }
    | { type: "unrestrict" }
    | { type: "set_role"; role: "user" | "admin" }
    | { type: "delete" }
) {
  if (targetUserId === adminUserId && (action.type === "delete" || action.type === "set_role" || action.type === "restrict_7d")) {
    throw new AdminAuthError("You cannot restrict, demote, or delete your own admin account.", 400);
  }

  const target = db
    .prepare("SELECT id, name FROM users WHERE id = ?")
    .get(targetUserId) as { id: number; name: string } | undefined;
  if (!target) throw new AdminAuthError("User not found.", 404);

  if (action.type === "delete") {
    db.prepare("DELETE FROM users WHERE id = ?").run(targetUserId);
    return { deleted: true };
  }

  if (action.type === "restrict_7d") {
    db.prepare(
      "UPDATE users SET restricted_until = datetime('now', '+7 days') WHERE id = ?"
    ).run(targetUserId);
    db.prepare(
      `INSERT INTO accountability_logs (user_id, event_type, credit_delta, trust_delta, detail)
       VALUES (?, 'admin_restriction', 0, 0, '7-day account restriction applied by Admin')`
    ).run(targetUserId);
  } else if (action.type === "unrestrict") {
    db.prepare(
      "UPDATE users SET restricted_until = NULL, trust_score = MAX(trust_score, 70) WHERE id = ?"
    ).run(targetUserId);
    db.prepare(
      `INSERT INTO accountability_logs (user_id, event_type, credit_delta, trust_delta, detail)
       VALUES (?, 'admin_unrestrict', 0, 0, 'Restriction lifted by Admin')`
    ).run(targetUserId);
  } else if (action.type === "set_role") {
    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(action.role, targetUserId);
  } else if (action.type === "adjust") {
    if (typeof action.trustScore === "number") {
      const clamped = Math.min(100, Math.max(0, Math.round(action.trustScore)));
      db.prepare("UPDATE users SET trust_score = ? WHERE id = ?").run(clamped, targetUserId);
    }
    if (typeof action.skillCredits === "number") {
      const clampedCr = Math.max(0, Math.round(action.skillCredits));
      db.prepare("UPDATE users SET skill_credits = ? WHERE id = ?").run(
        clampedCr,
        targetUserId
      );
    }
  }

  return db
    .prepare(
      `SELECT id, name, email, role, location, trust_score AS trustScore,
              skill_credits AS skillCredits, teaching_streak AS teachingStreak,
              defaults_count AS defaultsCount, restricted_until AS restrictedUntil
       FROM users WHERE id = ?`
    )
    .get(targetUserId);
}
