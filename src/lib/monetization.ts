import crypto from "node:crypto";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type {
  CohortInquiryView,
  CreditPackSpec,
  OrderItemType,
  PaymentOrderView,
  PlanTier,
  PricingCatalog,
  WorkshopView,
} from "./types.ts";

export class MonetizationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const CREDIT_PACKS: CreditPackSpec[] = [
  {
    id: 1,
    code: "starter_50",
    label: "Starter Escrow Pack",
    credits: 50,
    priceInr: 49,
    tagline: "Covers 2+ instant reciprocal swap escrows",
  },
  {
    id: 2,
    code: "momentum_120",
    label: "Momentum Pack",
    credits: 120,
    priceInr: 99,
    tagline: "Best value for active weekly learners",
  },
  {
    id: 3,
    code: "vault_280",
    label: "Mentor Vault",
    credits: 280,
    priceInr: 199,
    tagline: "Deep reserve for multi-skill sprints",
  },
];

function withWriteTx<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const res = fn();
    db.exec("COMMIT");
    return res;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

function readIntSetting(db: DatabaseSync, key: string, fallback: number): number {
  const row = db
    .prepare("SELECT value FROM site_settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  if (!row) return fallback;
  const parsed = Number.parseInt(row.value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getMonetizationCatalog(db: DatabaseSync): PricingCatalog {
  return {
    proMonthlyInr: readIntSetting(db, "pro_monthly_inr", 149),
    proYearlyInr: readIntSetting(db, "pro_yearly_inr", 1199),
    workshopFeePercent: Math.min(35, Math.max(5, readIntSetting(db, "workshop_fee_percent", 15))),
    workshopMinTrust: readIntSetting(db, "workshop_min_trust", 90),
    workshopMinStreak: readIntSetting(db, "workshop_min_streak", 3),
    freeBoardPostLimit: readIntSetting(db, "free_board_post_limit", 3),
    creditPacks: CREDIT_PACKS,
  };
}

export function isUserProActive(row: {
  plan_tier?: string;
  plan_expires_at?: string | null;
}): boolean {
  if (row.plan_tier !== "pro") return false;
  if (!row.plan_expires_at) return true;
  const parsed = new Date(row.plan_expires_at.replace(" ", "T") + "Z");
  if (Number.isNaN(parsed.getTime())) return true;
  return parsed.getTime() > Date.now();
}

export function canHostWorkshop(
  user: { planTier: PlanTier; trustScore: number; teachingStreak: number },
  catalog: PricingCatalog
): { eligible: boolean; reason: string } {
  if (user.planTier === "pro") {
    return { eligible: true, reason: "Unlocked via SkillSwap Pro membership." };
  }
  if (
    user.trustScore >= catalog.workshopMinTrust &&
    user.teachingStreak >= catalog.workshopMinStreak
  ) {
    return {
      eligible: true,
      reason: `Earned free via merit (Trust ${user.trustScore} ≥ ${catalog.workshopMinTrust} & ${user.teachingStreak} verified taught sessions).`,
    };
  }
  return {
    eligible: false,
    reason: `Reach Trust ${catalog.workshopMinTrust}+ and ${catalog.workshopMinStreak}+ verified taught sessions to unlock free workshop hosting, or activate SkillSwap Pro.`,
  };
}

export function listWorkshops(
  db: DatabaseSync,
  options: { category?: string; viewerId?: number | null } = {}
): WorkshopView[] {
  const where: string[] = ["w.status = 'open'"];
  const params: SQLInputValue[] = [];

  if (options.category && options.category !== "All") {
    where.push("LOWER(w.category) = ?");
    params.push(options.category.trim().toLowerCase());
  }

  const rows = db
    .prepare(
      `SELECT
         w.id, w.host_id AS hostId, u.name AS hostName, u.avatar_color AS hostAvatarColor,
         u.trust_score AS hostTrustScore, u.verified_badge AS hostVerified,
         w.title, w.skill_name AS skillName, w.category, w.city,
         w.scheduled_for AS scheduledFor, w.duration_mins AS durationMins,
         w.price_inr AS priceInr, w.max_seats AS maxSeats, w.seats_booked AS seatsBooked,
         w.description, w.status, w.created_at AS createdAt
       FROM workshops w
       JOIN users u ON u.id = w.host_id
       WHERE ${where.join(" AND ")}
       ORDER BY (u.plan_tier = 'pro') DESC, w.id DESC
       LIMIT 50`
    )
    .all(...params) as unknown as Array<
    Omit<WorkshopView, "hostVerified" | "enrolledByViewer"> & { hostVerified: number }
  >;

  const enrolledIds = new Set<number>();
  if (options.viewerId) {
    const enrollRows = db
      .prepare("SELECT workshop_id FROM workshop_enrollments WHERE user_id = ?")
      .all(options.viewerId) as Array<{ workshop_id: number }>;
    for (const r of enrollRows) enrolledIds.add(r.workshop_id);
  }

  return rows.map((r) => ({
    ...r,
    hostVerified: r.hostVerified === 1,
    enrolledByViewer: enrolledIds.has(r.id),
  }));
}

export function createWorkshop(
  db: DatabaseSync,
  hostId: number,
  input: {
    title: string;
    skillName: string;
    category: string;
    city: string;
    scheduledFor: string;
    durationMins?: number;
    priceInr: number;
    maxSeats?: number;
    description?: string;
  }
): WorkshopView {
  const user = db
    .prepare(
      "SELECT id, name, avatar_color, trust_score, teaching_streak, plan_tier, plan_expires_at, verified_badge FROM users WHERE id = ?"
    )
    .get(hostId) as
    | {
        id: number;
        name: string;
        avatar_color: string;
        trust_score: number;
        teaching_streak: number;
        plan_tier: string;
        plan_expires_at: string | null;
        verified_badge: number;
      }
    | undefined;
  if (!user) throw new MonetizationError("User not found.", 404);

  const catalog = getMonetizationCatalog(db);
  const planTier: PlanTier = isUserProActive(user) ? "pro" : "free";
  const check = canHostWorkshop(
    { planTier, trustScore: user.trust_score, teachingStreak: user.teaching_streak },
    catalog
  );
  if (!check.eligible) {
    throw new MonetizationError(check.reason, 403);
  }

  const title = (input.title || "").trim();
  const skillName = (input.skillName || "").trim();
  const category = (input.category || "Other").trim();
  const city = (input.city || "Online (All India · IST)").trim();
  const scheduledFor = (input.scheduledFor || "").trim();
  const description = (input.description || "").trim();
  const durationMins = Math.min(180, Math.max(30, Number(input.durationMins || 60)));
  const priceInr = Math.round(Number(input.priceInr || 0));
  const maxSeats = Math.min(100, Math.max(3, Math.round(Number(input.maxSeats || 12))));

  if (title.length < 5 || !skillName || !scheduledFor) {
    throw new MonetizationError(
      "Title (min 5 chars), skill name, and scheduled time are required.",
      400
    );
  }
  if (!Number.isFinite(priceInr) || priceInr < 99 || priceInr > 2999) {
    throw new MonetizationError(
      "Keep workshop pricing accessible between ₹99 and ₹2,999 per seat.",
      400
    );
  }

  const res = db
    .prepare(
      `INSERT INTO workshops (host_id, title, skill_name, category, city, scheduled_for, duration_mins, price_inr, max_seats, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(hostId, title, skillName, category, city, scheduledFor, durationMins, priceInr, maxSeats, description);

  const id = Number(res.lastInsertRowid);
  const created = listWorkshops(db, { viewerId: hostId }).find((w) => w.id === id);
  if (!created) throw new MonetizationError("Workshop creation failed.", 500);
  return created;
}

export function createAndCompleteCheckout(
  db: DatabaseSync,
  userId: number,
  input: {
    itemType: OrderItemType;
    itemRefId?: number | null;
    paymentMethod?: string;
    idempotencyKey?: string;
  }
): {
  order: PaymentOrderView;
  alreadyProcessed: boolean;
} {
  const catalog = getMonetizationCatalog(db);
  const method = (input.paymentMethod || "upi").trim().toLowerCase();
  if (!["upi", "card", "netbanking"].includes(method)) {
    throw new MonetizationError("Unsupported payment method.", 400);
  }

  return withWriteTx(db, () => {
    const user = db
      .prepare("SELECT id, name, skill_credits, plan_tier, plan_expires_at FROM users WHERE id = ?")
      .get(userId) as
      | {
          id: number;
          name: string;
          skill_credits: number;
          plan_tier: string;
          plan_expires_at: string | null;
        }
      | undefined;
    if (!user) throw new MonetizationError("User not found.", 404);

    if (input.idempotencyKey) {
      const existing = db
        .prepare("SELECT * FROM payment_orders WHERE order_ref = ? AND user_id = ?")
        .get(input.idempotencyKey.trim(), userId) as Record<string, unknown> | undefined;
      if (existing && existing.status === "paid") {
        return {
          order: mapOrderRow(existing, user.name),
          alreadyProcessed: true,
        };
      }
    }

    let amountInr = 0;
    let platformFeeInr = 0;
    let creatorPayoutInr = 0;
    let creditsGranted = 0;
    let itemLabel = "";
    const itemRefId = input.itemRefId ?? null;

    if (input.itemType === "pro_monthly") {
      amountInr = catalog.proMonthlyInr;
      platformFeeInr = amountInr;
      itemLabel = "SkillSwap Pro (30 Days)";
      db.prepare(
        `UPDATE users
         SET plan_tier = 'pro',
             verified_badge = 1,
             plan_expires_at = datetime('now', '+30 days')
         WHERE id = ?`
      ).run(userId);
    } else if (input.itemType === "pro_yearly") {
      amountInr = catalog.proYearlyInr;
      platformFeeInr = amountInr;
      itemLabel = "SkillSwap Pro Annual (365 Days)";
      db.prepare(
        `UPDATE users
         SET plan_tier = 'pro',
             verified_badge = 1,
             plan_expires_at = datetime('now', '+365 days')
         WHERE id = ?`
      ).run(userId);
    } else if (input.itemType === "credit_pack") {
      const pack = catalog.creditPacks.find((p) => p.id === Number(itemRefId));
      if (!pack) {
        throw new MonetizationError("Selected Skill Credit pack was not found.", 404);
      }
      amountInr = pack.priceInr;
      platformFeeInr = amountInr;
      creditsGranted = pack.credits;
      itemLabel = `${pack.label} (+${pack.credits} Credits)`;

      db.prepare(
        "UPDATE users SET skill_credits = skill_credits + ? WHERE id = ?"
      ).run(pack.credits, userId);

      db.prepare(
        `INSERT INTO accountability_logs (user_id, event_type, credit_delta, trust_delta, detail)
         VALUES (?, 'credit_pack_purchase', ?, 0, ?)`
      ).run(userId, pack.credits, `Purchased ${pack.label} via ${method.toUpperCase()} (₹${pack.priceInr})`);
    } else if (input.itemType === "workshop_seat") {
      if (!itemRefId) {
        throw new MonetizationError("Workshop ID is required.", 400);
      }
      const workshop = db
        .prepare("SELECT * FROM workshops WHERE id = ? AND status = 'open'")
        .get(itemRefId) as
        | {
            id: number;
            host_id: number;
            title: string;
            price_inr: number;
            max_seats: number;
            seats_booked: number;
          }
        | undefined;
      if (!workshop) {
        throw new MonetizationError("Workshop not found or no longer open.", 404);
      }
      if (workshop.host_id === userId) {
        throw new MonetizationError("You are already hosting this workshop.", 400);
      }
      if (workshop.seats_booked >= workshop.max_seats) {
        throw new MonetizationError("All seats for this workshop have been booked.", 409);
      }
      const dupEnroll = db
        .prepare("SELECT id FROM workshop_enrollments WHERE workshop_id = ? AND user_id = ?")
        .get(workshop.id, userId);
      if (dupEnroll) {
        throw new MonetizationError("You are already enrolled in this workshop.", 409);
      }

      amountInr = workshop.price_inr;
      platformFeeInr = Math.round((amountInr * catalog.workshopFeePercent) / 100);
      creatorPayoutInr = amountInr - platformFeeInr;
      itemLabel = `Workshop Seat: ${workshop.title}`;

      db.prepare("UPDATE workshops SET seats_booked = seats_booked + 1 WHERE id = ?").run(
        workshop.id
      );
    } else {
      throw new MonetizationError("Invalid order type.", 400);
    }

    const orderRef =
      input.idempotencyKey?.trim() ||
      `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const insOrder = db
      .prepare(
        `INSERT INTO payment_orders
           (order_ref, user_id, item_type, item_ref_id, item_label, amount_inr, platform_fee_inr, creator_payout_inr, credits_granted, payment_method, status, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', CURRENT_TIMESTAMP)`
      )
      .run(
        orderRef,
        userId,
        input.itemType,
        itemRefId,
        itemLabel,
        amountInr,
        platformFeeInr,
        creatorPayoutInr,
        creditsGranted,
        method
      );

    const orderId = Number(insOrder.lastInsertRowid);

    if (input.itemType === "workshop_seat" && itemRefId) {
      db.prepare(
        "INSERT INTO workshop_enrollments (workshop_id, user_id, order_id) VALUES (?, ?, ?)"
      ).run(itemRefId, userId, orderId);
    }

    const saved = db
      .prepare("SELECT * FROM payment_orders WHERE id = ?")
      .get(orderId) as Record<string, unknown>;

    return {
      order: mapOrderRow(saved, user.name),
      alreadyProcessed: false,
    };
  });
}

function mapOrderRow(row: Record<string, unknown>, userName?: string): PaymentOrderView {
  return {
    id: Number(row.id),
    orderRef: String(row.order_ref),
    userId: Number(row.user_id),
    userName: userName || (row.user_name ? String(row.user_name) : undefined),
    itemType: row.item_type as OrderItemType,
    itemRefId: row.item_ref_id !== null && row.item_ref_id !== undefined ? Number(row.item_ref_id) : null,
    itemLabel: String(row.item_label || ""),
    amountInr: Number(row.amount_inr || 0),
    platformFeeInr: Number(row.platform_fee_inr || 0),
    creatorPayoutInr: Number(row.creator_payout_inr || 0),
    creditsGranted: Number(row.credits_granted || 0),
    paymentMethod: String(row.payment_method || "upi"),
    status: row.status as "created" | "paid" | "failed",
    createdAt: String(row.created_at),
    paidAt: row.paid_at ? String(row.paid_at) : null,
  };
}

export function listUserOrders(db: DatabaseSync, userId: number): PaymentOrderView[] {
  const rows = db
    .prepare("SELECT * FROM payment_orders WHERE user_id = ? ORDER BY id DESC LIMIT 20")
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map((r) => mapOrderRow(r));
}

export function submitCohortInquiry(
  db: DatabaseSync,
  input: {
    orgName: string;
    contactName: string;
    contactEmail: string;
    orgType: "college" | "company" | "bootcamp";
    seatCount: number;
    goals?: string;
  }
): CohortInquiryView {
  const orgName = (input.orgName || "").trim();
  const contactName = (input.contactName || "").trim();
  const contactEmail = (input.contactEmail || "").trim().toLowerCase();
  const orgType = ["college", "company", "bootcamp"].includes(input.orgType)
    ? input.orgType
    : "college";
  const seatCount = Math.min(5000, Math.max(10, Math.round(Number(input.seatCount || 50))));
  const goals = (input.goals || "").trim();

  if (orgName.length < 2 || contactName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new MonetizationError(
      "Organization name, contact name, and valid official email are required.",
      400
    );
  }

  const res = db
    .prepare(
      `INSERT INTO cohort_inquiries (org_name, contact_name, contact_email, org_type, seat_count, goals)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(orgName, contactName, contactEmail, orgType, seatCount, goals);

  return db
    .prepare(
      `SELECT id, org_name AS orgName, contact_name AS contactName, contact_email AS contactEmail,
              org_type AS orgType, seat_count AS seatCount, goals, status, created_at AS createdAt
       FROM cohort_inquiries WHERE id = ?`
    )
    .get(Number(res.lastInsertRowid)) as unknown as CohortInquiryView;
}

export function listCohortInquiries(db: DatabaseSync): CohortInquiryView[] {
  return db
    .prepare(
      `SELECT id, org_name AS orgName, contact_name AS contactName, contact_email AS contactEmail,
              org_type AS orgType, seat_count AS seatCount, goals, status, created_at AS createdAt
       FROM cohort_inquiries ORDER BY id DESC LIMIT 30`
    )
    .all() as unknown as CohortInquiryView[];
}

export function updateCohortInquiryStatus(
  db: DatabaseSync,
  id: number,
  status: "new" | "contacted" | "active"
): void {
  if (!["new", "contacted", "active"].includes(status)) {
    throw new MonetizationError("Invalid cohort status.", 400);
  }
  db.prepare("UPDATE cohort_inquiries SET status = ? WHERE id = ?").run(status, id);
}
