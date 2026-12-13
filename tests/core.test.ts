import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { closeDbForTests, getDb } from "../src/lib/db.ts";
import {
  hashPassword,
  isValidEmail,
  signSessionToken,
  validatePasswordStrength,
  verifyPassword,
  verifySessionToken,
} from "../src/lib/auth.ts";
import { findMatchesForUser, findQuickMatches, getUserProfileById } from "../src/lib/matching.ts";
import { slugifySkill } from "../src/lib/seed.ts";
import { checkRateLimit } from "../src/lib/rate-limit.ts";
import {
  AccountabilityError,
  assertUserEligibleToSwap,
  confirmSwapSession,
  getSwapAccountability,
  reportMissedResponsibility,
  scheduleSwapSession,
} from "../src/lib/accountability.ts";
import {
  BoardRequestError,
  creatorConfirmBoardRequest,
  listLiveDashboardRequests,
  listTrackRecord,
  respondAcceptBoardRequest,
  uploadBoardRequest,
} from "../src/lib/board.ts";
import {
  createAndCompleteCheckout,
  createWorkshop,
  getMonetizationCatalog,
  listWorkshops,
  MonetizationError,
  submitCohortInquiry,
} from "../src/lib/monetization.ts";
import {
  AdminAuthError,
  adminUpdateUser,
  assertIsAdmin,
  executeAdminSql,
  getAdminPerformanceMatrix,
  updateSiteSetting,
} from "../src/lib/admin.ts";
import {
  addMessageToSwap,
  createSwapRequest,
  listMessagesForSwap,
  listSwapsForUser,
  SwapActionError,
  updateSwapStatus,
} from "../src/lib/swaps.ts";

function setupTempDb() {
  closeDbForTests();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "skillswap-test-"));
  const dbPath = path.join(tmpDir, "test.db");
  process.env.SKILLSWAP_DB_PATH = dbPath;
  const db = getDb();
  return {
    db,
    cleanup: () => {
      closeDbForTests();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test("password hashing, strength validation, and expiring HMAC session tokens work accurately", () => {
  assert.equal(isValidEmail("aarav@skillswap.in"), true);
  assert.equal(isValidEmail("not-an-email"), false);

  assert.ok(validatePasswordStrength("short1") !== null);
  assert.ok(validatePasswordStrength("onlyletters") !== null);
  assert.equal(validatePasswordStrength("StrongPass9"), null);

  const hash = hashPassword("secret-guitar-123");
  assert.equal(verifyPassword("secret-guitar-123", hash), true);
  assert.equal(verifyPassword("wrong-password", hash), false);

  const token = signSessionToken(42);
  assert.equal(verifySessionToken(token), 42);
  assert.equal(verifySessionToken(`${token}tampered`), null);

  const expiredToken = signSessionToken(42, -1000);
  assert.equal(verifySessionToken(expiredToken), null);
});

test("database seeds Indian demo users and mutual matching prioritizes Guitar <-> Python", () => {
  const { db, cleanup } = setupTempDb();
  try {
    const aarav = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("aarav@skillswap.demo") as { id: number };
    const ananya = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("ananya@skillswap.demo") as { id: number };

    assert.ok(aarav?.id);
    assert.ok(ananya?.id);

    const page = findMatchesForUser(db, aarav.id, { mode: "mutual" });
    assert.ok(page.matches.length >= 1, "Expected at least 1 mutual match for Aarav");

    const ananyaMatch = page.matches.find((m) => m.user.id === ananya.id);
    assert.ok(ananyaMatch, "Expected Ananya Iyer to be a mutual match for Aarav");
    assert.equal(ananyaMatch.matchType, "mutual");
    assert.ok(ananyaMatch.theyTeachMe.some((s) => s.slug === "python"));
    assert.ok(ananyaMatch.iTeachThem.some((s) => s.slug === "guitar"));

    // Quick matcher without login + Indian city filter
    const quick = findQuickMatches(db, "Guitar", "Python");
    assert.equal(quick.matches[0].user.name, "Ananya Iyer");
    assert.equal(quick.matches[0].matchType, "mutual");

    const chennaiOnly = findMatchesForUser(db, aarav.id, { city: "Chennai" });
    assert.equal(chennaiOnly.total, 1);
    assert.equal(chennaiOnly.matches.length, 1);
    assert.equal(chennaiOnly.matches[0].user.name, "Ananya Iyer");
  } finally {
    cleanup();
  }
});

test("users can add unlimited distinct skills across offers and wants", () => {
  const { db, cleanup } = setupTempDb();
  try {
    const aarav = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("aarav@skillswap.demo") as { id: number };

    const extraSkills = [
      "Singing",
      "Songwriting",
      "Ukulele",
      "Audio Mixing",
      "Podcasting",
      "Bonsai Care",
      "Origami",
      "Calligraphy",
    ];

    for (const name of extraSkills) {
      const slug = slugifySkill(name);
      db.prepare("INSERT OR IGNORE INTO skills (name, slug, category) VALUES (?, ?, ?)").run(
        name,
        slug,
        "Creative"
      );
      const sk = db.prepare("SELECT id FROM skills WHERE slug = ?").get(slug) as { id: number };
      db.prepare(
        "INSERT OR IGNORE INTO user_skills (user_id, skill_id, type, level, notes) VALUES (?, ?, 'offer', 'Intermediate', '')"
      ).run(aarav.id, sk.id);
    }

    const profile = getUserProfileById(db, aarav.id);
    assert.ok(profile);
    assert.ok(profile.offers.length >= 11, "Expected Aarav to hold 11+ offered skills");
  } finally {
    cleanup();
  }
});

test("swap request lifecycle enforces permissions and supports 1-on-1 chat", () => {
  const { db, cleanup } = setupTempDb();
  try {
    const aarav = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("aarav@skillswap.demo") as { id: number };
    const ananya = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("ananya@skillswap.demo") as { id: number };
    const guitar = db
      .prepare("SELECT id FROM skills WHERE slug = 'guitar'")
      .get() as { id: number };
    const python = db
      .prepare("SELECT id FROM skills WHERE slug = 'python'")
      .get() as { id: number };

    const created = createSwapRequest(db, aarav.id, {
      receiverId: ananya.id,
      offeredSkillId: guitar.id,
      requestedSkillId: python.id,
      message: "Hey Ananya, let's swap Guitar for Python!",
    });

    assert.equal(created.status, "pending");

    assert.throws(
      () => updateSwapStatus(db, created.id, aarav.id, "accepted"),
      (err: unknown) => err instanceof SwapActionError && err.statusCode === 403
    );

    const accepted = updateSwapStatus(db, created.id, ananya.id, "accepted");
    assert.equal(accepted.status, "accepted");

    const reply = addMessageToSwap(db, created.id, ananya.id, "Sounds awesome! Tuesday 8pm IST?");
    assert.equal(reply.senderId, ananya.id);

    const thread = listMessagesForSwap(db, created.id, aarav.id);
    assert.equal(thread.length, 2);

    const completed = updateSwapStatus(db, created.id, aarav.id, "completed");
    assert.equal(completed.status, "completed");

    const aaravSwaps = listSwapsForUser(db, aarav.id);
    assert.ok(aaravSwaps.some((s) => s.id === created.id && s.status === "completed"));

    // Oversized message rejected cleanly
    assert.throws(
      () => addMessageToSwap(db, created.id, aarav.id, "x".repeat(1001)),
      (err: unknown) => err instanceof SwapActionError && err.statusCode === 400
    );
  } finally {
    cleanup();
  }
});

test("paginated SQL matching scales cleanly across thousands of users", () => {
  const { db, cleanup } = setupTempDb();
  try {
    const aarav = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("aarav@skillswap.demo") as { id: number };
    const python = db
      .prepare("SELECT id FROM skills WHERE slug = 'python'")
      .get() as { id: number };
    const guitar = db
      .prepare("SELECT id FROM skills WHERE slug = 'guitar'")
      .get() as { id: number };

    db.exec("BEGIN");
    const insUser = db.prepare(
      "INSERT INTO users (name, email, password_hash, location) VALUES (?, ?, 'hash', 'Mumbai (Online)')"
    );
    const insSk = db.prepare(
      "INSERT INTO user_skills (user_id, skill_id, type, level) VALUES (?, ?, ?, 'Intermediate')"
    );
    for (let i = 0; i < 2000; i++) {
      const r = insUser.run(`User ${i}`, `scale${i}@test.in`);
      const uid = Number(r.lastInsertRowid);
      insSk.run(uid, python.id, "offer");
      insSk.run(uid, guitar.id, "want");
    }
    db.exec("COMMIT");

    const t0 = performance.now();
    const page1 = findMatchesForUser(db, aarav.id, {
      mode: "mutual",
      limit: 18,
      offset: 0,
    });
    const elapsedMs = performance.now() - t0;

    assert.equal(page1.matches.length, 18);
    assert.equal(page1.hasMore, true);
    assert.ok(page1.total >= 2001);
    assert.ok(elapsedMs < 250, `Expected fast SQL pagination (<250ms), got ${elapsedMs.toFixed(1)}ms`);
  } finally {
    cleanup();
  }
});

test("sliding-window rate limiter blocks excessive attempts", () => {
  const key = `test-rate-${Date.now()}`;
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  const fourth = checkRateLimit(key, 3, 60_000);
  assert.equal(fourth.allowed, false);
  assert.ok(fourth.retryAfterSec >= 1);
});

test("live board request stays visible until accepted on both ends, then removes from live dashboard & logs track record", () => {
  const { db, cleanup } = setupTempDb();
  try {
    const aarav = db
      .prepare("SELECT id FROM users WHERE email = 'aarav@skillswap.demo'")
      .get() as { id: number };
    const ananya = db
      .prepare("SELECT id FROM users WHERE email = 'ananya@skillswap.demo'")
      .get() as { id: number };

    // 1. Upload request to Live Dashboard
    const uploaded = uploadBoardRequest(db, aarav.id, {
      offerSkillName: "Acoustic Guitar",
      wantSkillName: "FastAPI",
      city: "Bengaluru (or Online)",
      notes: "Weekend IST sessions",
      attachmentName: "guitar-syllabus.pdf",
    });
    assert.equal(uploaded.status, "open");
    assert.equal(uploaded.creatorAccepted, false);
    assert.equal(uploaded.responderAccepted, false);

    let live = listLiveDashboardRequests(db);
    assert.ok(live.requests.some((r) => r.id === uploaded.id));

    // 2. Responder accepts -> still on live dashboard (only 1 side accepted)
    const afterResponder = respondAcceptBoardRequest(
      db,
      uploaded.id,
      ananya.id,
      "I can teach FastAPI!"
    );
    assert.equal(afterResponder.status, "awaiting_creator");
    assert.equal(afterResponder.responderAccepted, true);
    assert.equal(afterResponder.creatorAccepted, false);

    live = listLiveDashboardRequests(db);
    assert.ok(
      live.requests.some((r) => r.id === uploaded.id),
      "Request should remain visible until BOTH ends accept"
    );

    // 3. Creator confirms on their end -> both accepted -> REMOVED from live dashboard
    const matched = creatorConfirmBoardRequest(db, uploaded.id, aarav.id);
    assert.equal(matched.status, "matched");
    assert.equal(matched.creatorAccepted, true);
    assert.equal(matched.responderAccepted, true);
    assert.ok(matched.removedFromLiveAt);
    assert.ok(matched.linkedSwapId);

    live = listLiveDashboardRequests(db);
    assert.equal(
      live.requests.some((r) => r.id === uploaded.id),
      false,
      "Request must be removed from live dashboard after both ends accept"
    );

    // 4. Live Track Record retains full audit trail
    const track = listTrackRecord(db, aarav.id);
    const tracked = track.find((r) => r.id === uploaded.id);
    assert.ok(tracked);
    assert.equal(tracked.status, "matched");
    const eventTypes = (tracked.events || []).map((e) => e.eventType);
    assert.deepEqual(eventTypes, [
      "uploaded",
      "responder_accepted",
      "creator_accepted",
      "removed_from_live",
    ]);
  } finally {
    cleanup();
  }
});

test("reciprocal escrow, dual-verified learning, penalty forfeiture, and eligibility block work securely", () => {
  const { db, cleanup } = setupTempDb();
  try {
    const aarav = db
      .prepare("SELECT id, skill_credits, trust_score FROM users WHERE email = 'aarav@skillswap.demo'")
      .get() as { id: number; skill_credits: number; trust_score: number };
    const ananya = db
      .prepare("SELECT id, skill_credits, trust_score FROM users WHERE email = 'ananya@skillswap.demo'")
      .get() as { id: number; skill_credits: number; trust_score: number };
    const guitar = db.prepare("SELECT id FROM skills WHERE slug = 'guitar'").get() as { id: number };
    const python = db.prepare("SELECT id FROM skills WHERE slug = 'python'").get() as { id: number };

    const swap = createSwapRequest(db, aarav.id, {
      receiverId: ananya.id,
      offeredSkillId: guitar.id,
      requestedSkillId: python.id,
      message: "Let's track our Guitar <-> Python swap!",
    });

    // Accepting locks 20 credits from each user into escrow
    updateSwapStatus(db, swap.id, ananya.id, "accepted");
    let acc = getSwapAccountability(db, swap.id, aarav.id);
    assert.equal(acc.escrow?.status, "locked");
    assert.equal(acc.escrow?.stakePerUser, 20);

    // Aarav teaches Guitar: scheduled + confirmed by BOTH Aarav & Ananya
    const s1 = scheduleSwapSession(db, swap.id, aarav.id, {
      teacherRole: "me",
      topic: "Open Chords & Rhythm",
      scheduledFor: "Saturday 10 AM IST",
    });
    const afterTeacher = confirmSwapSession(db, swap.id, s1.id, aarav.id);
    assert.equal(afterTeacher.status, "scheduled"); // not verified until learner confirms too!
    const afterBoth = confirmSwapSession(db, swap.id, s1.id, ananya.id);
    assert.equal(afterBoth.status, "verified");

    // Ananya cannot mark swap completed while owing Aarav a teaching turn
    assert.throws(
      () => updateSwapStatus(db, swap.id, ananya.id, "completed"),
      (err: unknown) => err instanceof AccountabilityError && err.statusCode === 403
    );

    // Suppose Ananya misses her scheduled Python session -> Aarav reports missed responsibility
    const s2 = scheduleSwapSession(db, swap.id, aarav.id, {
      teacherRole: "partner",
      topic: "Python Automation Basics",
      scheduledFor: "Sunday 10 AM IST",
    });
    const penalty = reportMissedResponsibility(db, swap.id, aarav.id, { sessionId: s2.id });
    assert.equal(penalty.escrowForfeited, true);
    assert.equal(penalty.defaulterTrustScore, ananya.trust_score - 20);

    // Verify Aarav received the 40-credit escrow payout (20 own + 20 forfeited)
    const aaravAfter = db
      .prepare("SELECT skill_credits FROM users WHERE id = ?")
      .get(aarav.id) as { skill_credits: number };
    assert.ok(aaravAfter.skill_credits > aarav.skill_credits);

    // Triggering low trust / repeat defaults enforces 7-day restriction lock
    db.prepare("UPDATE users SET trust_score = 35 WHERE id = ?").run(ananya.id);
    assert.throws(
      () => assertUserEligibleToSwap(db, ananya.id),
      (err: unknown) => err instanceof AccountabilityError && err.statusCode === 403
    );
  } finally {
    cleanup();
  }
});

test("admin governance: role guard, site settings, user control, SQL console & performance matrix", () => {
  const { db, cleanup } = setupTempDb();
  try {
    const aarav = db
      .prepare("SELECT id FROM users WHERE email = 'aarav@skillswap.demo'")
      .get() as { id: number };
    const admin = db
      .prepare("SELECT id, role FROM users WHERE email = 'admin@skillswap.in'")
      .get() as { id: number; role: string };

    assert.equal(admin.role, "admin");
    assert.equal(assertIsAdmin(db, admin.id), admin.id);
    assert.throws(
      () => assertIsAdmin(db, aarav.id),
      (err: unknown) => err instanceof AdminAuthError && err.statusCode === 403
    );

    const matrix = getAdminPerformanceMatrix(db);
    assert.ok(matrix.kpis.totalUsers >= 10);
    assert.ok(matrix.kpis.adminCount >= 1);
    assert.ok(matrix.tables.some((t) => t.name === "users"));

    const updated = updateSiteSetting(db, "allow_registrations", "false");
    assert.equal(updated.allow_registrations, "false");

    adminUpdateUser(db, admin.id, aarav.id, { type: "restrict_7d" });
    const restrictedRow = db
      .prepare("SELECT restricted_until FROM users WHERE id = ?")
      .get(aarav.id) as { restricted_until: string | null };
    assert.ok(restrictedRow.restricted_until);

    adminUpdateUser(db, admin.id, aarav.id, { type: "unrestrict" });
    const unrestrictedRow = db
      .prepare("SELECT restricted_until FROM users WHERE id = ?")
      .get(aarav.id) as { restricted_until: string | null };
    assert.equal(unrestrictedRow.restricted_until, null);

    assert.throws(
      () => adminUpdateUser(db, admin.id, admin.id, { type: "delete" }),
      (err: unknown) => err instanceof AdminAuthError && err.statusCode === 400
    );

    const readRes = executeAdminSql(db, "SELECT id, email, password_hash FROM users LIMIT 3");
    assert.equal(readRes.rows.length, 3);
    assert.equal(readRes.rows[0].password_hash, "[scrypt-protected]");

    assert.throws(
      () => executeAdminSql(db, "DROP TABLE users", true),
      (err: unknown) => err instanceof AdminAuthError && err.statusCode === 400
    );
  } finally {
    cleanup();
  }
});

test("freemium revenue model: free board limits, idempotent Pro/credit/workshop checkout, 15% split & Admin revenue matrix", () => {
  const { db, cleanup } = setupTempDb();
  try {
    const aarav = db
      .prepare("SELECT id, skill_credits FROM users WHERE email = 'aarav@skillswap.demo'")
      .get() as { id: number; skill_credits: number };
    const ananya = db
      .prepare("SELECT id FROM users WHERE email = 'ananya@skillswap.demo'")
      .get() as { id: number };
    const vikram = db
      .prepare("SELECT id FROM users WHERE email = 'vikram@skillswap.demo'")
      .get() as { id: number };

    const catalog = getMonetizationCatalog(db);
    assert.equal(catalog.proMonthlyInr, 149);
    assert.equal(catalog.workshopFeePercent, 15);
    assert.equal(catalog.freeBoardPostLimit, 3);

    // Free user (Aarav) can post up to 3 active live board requests for ₹0; 4th triggers gentle upgrade gate
    for (let i = 1; i <= 3; i++) {
      uploadBoardRequest(db, aarav.id, {
        offerSkillName: `Guitar ${i}`,
        wantSkillName: "Python",
      });
    }
    assert.throws(
      () =>
        uploadBoardRequest(db, aarav.id, {
          offerSkillName: "Guitar 4",
          wantSkillName: "Python",
        }),
      (err: unknown) => err instanceof BoardRequestError && err.statusCode === 403
    );

    // Purchase credit pack (₹99 -> +120 cr) idempotently
    const packOrder = createAndCompleteCheckout(db, aarav.id, {
      itemType: "credit_pack",
      itemRefId: 2,
      paymentMethod: "upi",
      idempotencyKey: "TEST-IDEM-PACK-1",
    });
    assert.equal(packOrder.alreadyProcessed, false);
    assert.equal(packOrder.order.amountInr, 99);
    assert.equal(packOrder.order.creditsGranted, 120);

    const packRepeat = createAndCompleteCheckout(db, aarav.id, {
      itemType: "credit_pack",
      itemRefId: 2,
      paymentMethod: "upi",
      idempotencyKey: "TEST-IDEM-PACK-1",
    });
    assert.equal(packRepeat.alreadyProcessed, true);

    const aaravCreditsAfter = (
      db.prepare("SELECT skill_credits FROM users WHERE id = ?").get(aarav.id) as {
        skill_credits: number;
      }
    ).skill_credits;
    assert.equal(aaravCreditsAfter, aarav.skill_credits + 120);

    // Upgrade Aarav to SkillSwap Pro (₹149) -> lifts Live Board cap!
    const proOrder = createAndCompleteCheckout(db, aarav.id, {
      itemType: "pro_monthly",
      paymentMethod: "card",
    });
    assert.equal(proOrder.order.amountInr, 149);
    const aaravPro = getUserProfileById(db, aarav.id);
    assert.equal(aaravPro?.planTier, "pro");
    assert.equal(aaravPro?.verifiedBadge, true);

    const post4 = uploadBoardRequest(db, aarav.id, {
      offerSkillName: "Guitar 4",
      wantSkillName: "Python",
    });
    assert.ok(post4.id > 0);

    // Workshop hosting: low-streak free user (Vikram: streak 1) is blocked, whereas high-merit free mentor (Ananya: trust 95, streak 3) unlocks free!
    assert.throws(
      () =>
        createWorkshop(db, vikram.id, {
          title: "SQL Indexing Clinic",
          skillName: "SQL",
          category: "Programming",
          city: "Pune",
          scheduledFor: "Saturday 4 PM IST",
          priceInr: 200,
        }),
      (err: unknown) => err instanceof MonetizationError && err.statusCode === 403
    );

    const clinic = createWorkshop(db, ananya.id, {
      title: "Data Science & Clean Python Clinic",
      skillName: "Python",
      category: "Programming",
      city: "Chennai",
      scheduledFor: "Sunday 5 PM IST",
      priceInr: 400,
      maxSeats: 10,
    });
    assert.equal(clinic.priceInr, 400);

    // Aarav books a seat (₹400 -> 15% = ₹60 platform fee, ₹340 creator payout)
    const seatOrder = createAndCompleteCheckout(db, aarav.id, {
      itemType: "workshop_seat",
      itemRefId: clinic.id,
      paymentMethod: "upi",
    });
    assert.equal(seatOrder.order.platformFeeInr, 60);
    assert.equal(seatOrder.order.creatorPayoutInr, 340);

    // Duplicate enrollment blocked
    assert.throws(
      () =>
        createAndCompleteCheckout(db, aarav.id, {
          itemType: "workshop_seat",
          itemRefId: clinic.id,
          paymentMethod: "upi",
        }),
      (err: unknown) => err instanceof MonetizationError && err.statusCode === 409
    );

    const workshops = listWorkshops(db, { viewerId: aarav.id });
    assert.equal(workshops.find((w) => w.id === clinic.id)?.enrolledByViewer, true);

    // Cohort lead capture + Admin revenue KPI verification
    const lead = submitCohortInquiry(db, {
      orgName: "IIT Madras Peer Club",
      contactName: "Karthik",
      contactEmail: "karthik@iitm.ac.in",
      orgType: "college",
      seatCount: 120,
      goals: "Semester coding & music barter",
    });
    assert.equal(lead.status, "new");

    const matrix = getAdminPerformanceMatrix(db);
    assert.equal(matrix.revenue.grossGmvInr, 99 + 149 + 400);
    assert.equal(matrix.revenue.netPlatformRevenueInr, 99 + 149 + 60);
    assert.equal(matrix.revenue.creatorPayoutsInr, 340);
    assert.ok(matrix.revenue.activeProUsers >= 2);
    assert.ok(matrix.cohortInquiries.some((c) => c.orgName === "IIT Madras Peer Club"));
  } finally {
    cleanup();
  }
});
