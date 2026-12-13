import type { DatabaseSync } from "node:sqlite";
import type {
  AccountabilityLogView,
  SwapEscrowView,
  SwapSessionView,
} from "./types.ts";

export class AccountabilityError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const ESCROW_STAKE = 20;
export const COMPLETION_BONUS_CREDITS = 15;
export const PENALTY_TRUST_DROP = 20;

function withWriteTx<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore
    }
    throw err;
  }
}

export function assertUserEligibleToSwap(db: DatabaseSync, userId: number): void {
  const user = db
    .prepare(
      "SELECT id, trust_score, skill_credits, restricted_until FROM users WHERE id = ?"
    )
    .get(userId) as
    | {
        id: number;
        trust_score: number;
        skill_credits: number;
        restricted_until: string | null;
      }
    | undefined;

  if (!user) {
    throw new AccountabilityError("User not found.", 404);
  }

  if (user.restricted_until) {
    const until = new Date(user.restricted_until.replace(" ", "T") + "Z");
    if (!Number.isNaN(until.getTime()) && until.getTime() > Date.now()) {
      throw new AccountabilityError(
        `Account restricted until ${until.toLocaleDateString("en-IN")} due to unfulfilled teaching obligations.`,
        403
      );
    }
  }

  if (user.trust_score < 40) {
    throw new AccountabilityError(
      `Your Trust Score (${user.trust_score}/100) is too low. Teach your active partners to rebuild trust before starting new swaps.`,
      403
    );
  }

  if (user.skill_credits < ESCROW_STAKE) {
    throw new AccountabilityError(
      `Insufficient Skill Credits (${user.skill_credits}). You need at least ${ESCROW_STAKE} credits to stake in swap escrow—fulfill an active teaching session to earn credits.`,
      403
    );
  }

  const taught = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM swap_sessions WHERE teacher_id = ? AND status = 'verified'"
      )
      .get(userId) as { c: number }
  ).c;

  const learned = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM swap_sessions WHERE learner_id = ? AND status = 'verified'"
      )
      .get(userId) as { c: number }
  ).c;

  if (learned - taught >= 2) {
    throw new AccountabilityError(
      `Reciprocity Lock: You have received ${learned} verified lessons but only taught ${taught}. Teach back in your existing swaps before opening new ones.`,
      403
    );
  }
}

export function lockSwapEscrowInTx(
  db: DatabaseSync,
  swapId: number,
  userAId: number,
  userBId: number
): void {
  const existing = db
    .prepare("SELECT swap_request_id FROM swap_escrow WHERE swap_request_id = ?")
    .get(swapId) as { swap_request_id: number } | undefined;
  if (existing) return;

  const stakeRows = db
    .prepare("SELECT id, plan_tier FROM users WHERE id IN (?, ?)")
    .all(userAId, userBId) as Array<{ id: number; plan_tier?: string }>;
  const stakeA =
    stakeRows.find((u) => u.id === userAId)?.plan_tier === "pro"
      ? Math.max(10, Math.round(ESCROW_STAKE / 2))
      : ESCROW_STAKE;
  const stakeB =
    stakeRows.find((u) => u.id === userBId)?.plan_tier === "pro"
      ? Math.max(10, Math.round(ESCROW_STAKE / 2))
      : ESCROW_STAKE;
  const recordedStake = Math.min(stakeA, stakeB);

  db.prepare(
    "UPDATE users SET skill_credits = MAX(0, skill_credits - ?) WHERE id = ?"
  ).run(stakeA, userAId);
  db.prepare(
    "UPDATE users SET skill_credits = MAX(0, skill_credits - ?) WHERE id = ?"
  ).run(stakeB, userBId);

  db.prepare(
    `INSERT INTO swap_escrow (swap_request_id, stake_per_user, user_a_id, user_b_id, status)
     VALUES (?, ?, ?, ?, 'locked')`
  ).run(swapId, recordedStake, userAId, userBId);

  const insLog = db.prepare(
    `INSERT INTO accountability_logs (user_id, swap_request_id, event_type, credit_delta, trust_delta, detail)
     VALUES (?, ?, 'escrow_locked', ?, 0, ?)`
  );
  insLog.run(
    userAId,
    swapId,
    -stakeA,
    `Staked ${stakeA} Skill Credits into reciprocal swap escrow`
  );
  insLog.run(
    userBId,
    swapId,
    -stakeB,
    `Staked ${stakeB} Skill Credits into reciprocal swap escrow`
  );
}

export function settleSwapOnCompletionInTx(
  db: DatabaseSync,
  swapId: number,
  actorUserId: number
): void {
  const swap = db
    .prepare("SELECT sender_id, receiver_id FROM swap_requests WHERE id = ?")
    .get(swapId) as { sender_id: number; receiver_id: number } | undefined;
  if (!swap) return;

  const taughtBySender = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM swap_sessions WHERE swap_request_id = ? AND teacher_id = ? AND status = 'verified'"
      )
      .get(swapId, swap.sender_id) as { c: number }
  ).c;

  const taughtByReceiver = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM swap_sessions WHERE swap_request_id = ? AND teacher_id = ? AND status = 'verified'"
      )
      .get(swapId, swap.receiver_id) as { c: number }
  ).c;

  // Prevent a free-rider from closing a swap when one side taught and the other did not
  if (
    (taughtBySender > 0 && taughtByReceiver === 0) ||
    (taughtByReceiver > 0 && taughtBySender === 0)
  ) {
    const indebtedUserId = taughtBySender > 0 ? swap.receiver_id : swap.sender_id;
    if (actorUserId === indebtedUserId) {
      throw new AccountabilityError(
        "You cannot complete this swap until you fulfill your reciprocal teaching session.",
        403
      );
    }
    throw new AccountabilityError(
      "Your partner hasn't fulfilled their reciprocal teaching turn yet. Verify their teaching session first, or report a missed responsibility.",
      400
    );
  }

  const escrow = db
    .prepare("SELECT * FROM swap_escrow WHERE swap_request_id = ?")
    .get(swapId) as
    | {
        swap_request_id: number;
        stake_per_user: number;
        user_a_id: number;
        user_b_id: number;
        status: string;
      }
    | undefined;

  if (!escrow || escrow.status !== "locked") return;

  const bothFulfilled = taughtBySender > 0 && taughtByReceiver > 0;
  const creditReturn = bothFulfilled
    ? escrow.stake_per_user + COMPLETION_BONUS_CREDITS
    : escrow.stake_per_user;
  const trustReward = bothFulfilled ? 4 : 0;

  db.prepare(
    `UPDATE users
     SET skill_credits = skill_credits + ?,
         trust_score = MIN(100, trust_score + ?)
     WHERE id IN (?, ?)`
  ).run(creditReturn, trustReward, escrow.user_a_id, escrow.user_b_id);

  db.prepare(
    "UPDATE swap_escrow SET status = 'released', settled_at = CURRENT_TIMESTAMP WHERE swap_request_id = ?"
  ).run(swapId);

  const detail = bothFulfilled
    ? `Both partners taught verified sessions — returned ${escrow.stake_per_user} stake + ${COMPLETION_BONUS_CREDITS} Willingness Bonus`
    : `Swap closed with 0 sessions — returned ${escrow.stake_per_user} escrowed credits`;

  const insLog = db.prepare(
    `INSERT INTO accountability_logs (user_id, swap_request_id, event_type, credit_delta, trust_delta, detail)
     VALUES (?, ?, 'escrow_released', ?, ?, ?)`
  );
  insLog.run(escrow.user_a_id, swapId, creditReturn, trustReward, detail);
  insLog.run(escrow.user_b_id, swapId, creditReturn, trustReward, detail);
}

export function getSwapAccountability(
  db: DatabaseSync,
  swapId: number,
  actorUserId: number
): {
  sessions: SwapSessionView[];
  escrow: SwapEscrowView | null;
  myTaughtCount: number;
  partnerTaughtCount: number;
  partnerTrustScore: number;
  partnerTeachingStreak: number;
  logs: AccountabilityLogView[];
} {
  const swap = db
    .prepare("SELECT id, sender_id, receiver_id FROM swap_requests WHERE id = ?")
    .get(swapId) as { id: number; sender_id: number; receiver_id: number } | undefined;

  if (!swap) {
    throw new AccountabilityError("Swap not found.", 404);
  }
  if (swap.sender_id !== actorUserId && swap.receiver_id !== actorUserId) {
    throw new AccountabilityError("Forbidden.", 403);
  }

  const partnerId =
    swap.sender_id === actorUserId ? swap.receiver_id : swap.sender_id;

  const partnerRow = db
    .prepare("SELECT trust_score, teaching_streak FROM users WHERE id = ?")
    .get(partnerId) as { trust_score: number; teaching_streak: number };

  const sessions = db
    .prepare(
      `SELECT
         ss.id,
         ss.swap_request_id AS swapRequestId,
         ss.teacher_id AS teacherId,
         t.name AS teacherName,
         ss.learner_id AS learnerId,
         l.name AS learnerName,
         ss.topic,
         ss.scheduled_for AS scheduledFor,
         ss.duration_mins AS durationMins,
         ss.teacher_confirmed AS teacherConfirmedInt,
         ss.learner_confirmed AS learnerConfirmedInt,
         ss.status,
         ss.created_at AS createdAt,
         ss.verified_at AS verifiedAt
       FROM swap_sessions ss
       JOIN users t ON t.id = ss.teacher_id
       JOIN users l ON l.id = ss.learner_id
       WHERE ss.swap_request_id = ?
       ORDER BY ss.id DESC
       LIMIT 40`
    )
    .all(swapId) as unknown as Array<
    Omit<SwapSessionView, "teacherConfirmed" | "learnerConfirmed"> & {
      teacherConfirmedInt: number;
      learnerConfirmedInt: number;
    }
  >;

  const mappedSessions: SwapSessionView[] = sessions.map((s) => ({
    id: s.id,
    swapRequestId: s.swapRequestId,
    teacherId: s.teacherId,
    teacherName: s.teacherName,
    learnerId: s.learnerId,
    learnerName: s.learnerName,
    topic: s.topic,
    scheduledFor: s.scheduledFor,
    durationMins: s.durationMins,
    teacherConfirmed: s.teacherConfirmedInt === 1,
    learnerConfirmed: s.learnerConfirmedInt === 1,
    status: s.status,
    createdAt: s.createdAt,
    verifiedAt: s.verifiedAt,
  }));

  const escrowRow = db
    .prepare(
      `SELECT
         swap_request_id AS swapRequestId,
         stake_per_user AS stakePerUser,
         user_a_id AS userAId,
         user_b_id AS userBId,
         status,
         settled_at AS settledAt
       FROM swap_escrow WHERE swap_request_id = ?`
    )
    .get(swapId) as SwapEscrowView | undefined;

  const logs = db
    .prepare(
      `SELECT
         al.id,
         al.user_id AS userId,
         u.name AS userName,
         al.swap_request_id AS swapRequestId,
         al.event_type AS eventType,
         al.credit_delta AS creditDelta,
         al.trust_delta AS trustDelta,
         al.detail,
         al.created_at AS createdAt
       FROM accountability_logs al
       JOIN users u ON u.id = al.user_id
       WHERE al.swap_request_id = ?
       ORDER BY al.id DESC
       LIMIT 20`
    )
    .all(swapId) as unknown as AccountabilityLogView[];

  const myTaughtCount = mappedSessions.filter(
    (s) => s.status === "verified" && s.teacherId === actorUserId
  ).length;
  const partnerTaughtCount = mappedSessions.filter(
    (s) => s.status === "verified" && s.teacherId === partnerId
  ).length;

  return {
    sessions: mappedSessions,
    escrow: escrowRow ?? null,
    myTaughtCount,
    partnerTaughtCount,
    partnerTrustScore: partnerRow?.trust_score ?? 85,
    partnerTeachingStreak: partnerRow?.teaching_streak ?? 0,
    logs,
  };
}

export function scheduleSwapSession(
  db: DatabaseSync,
  swapId: number,
  actorUserId: number,
  input: {
    teacherRole: "me" | "partner";
    topic: string;
    scheduledFor: string;
    durationMins?: number;
  }
): SwapSessionView {
  const topic = input.topic.trim().slice(0, 120);
  const scheduledFor = input.scheduledFor.trim().slice(0, 80);
  const durationMins = Math.min(Math.max(15, Math.floor(input.durationMins || 45)), 180);

  if (!topic || !scheduledFor) {
    throw new AccountabilityError("Topic and session date/time are required.", 400);
  }

  return withWriteTx(db, () => {
    const swap = db
      .prepare("SELECT id, sender_id, receiver_id, status FROM swap_requests WHERE id = ?")
      .get(swapId) as
      | { id: number; sender_id: number; receiver_id: number; status: string }
      | undefined;

    if (!swap) throw new AccountabilityError("Swap not found.", 404);
    if (swap.sender_id !== actorUserId && swap.receiver_id !== actorUserId) {
      throw new AccountabilityError("Forbidden.", 403);
    }
    if (swap.status !== "accepted") {
      throw new AccountabilityError(
        "Sessions can only be scheduled on accepted swaps.",
        400
      );
    }

    const partnerId =
      swap.sender_id === actorUserId ? swap.receiver_id : swap.sender_id;
    const teacherId = input.teacherRole === "me" ? actorUserId : partnerId;
    const learnerId = teacherId === actorUserId ? partnerId : actorUserId;

    const res = db
      .prepare(
        `INSERT INTO swap_sessions
         (swap_request_id, teacher_id, learner_id, topic, scheduled_for, duration_mins, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(swapId, teacherId, learnerId, topic, scheduledFor, durationMins, actorUserId);

    const sessionId = Number(res.lastInsertRowid);
    const row = db
      .prepare(
        `SELECT
           ss.id, ss.swap_request_id AS swapRequestId,
           ss.teacher_id AS teacherId, t.name AS teacherName,
           ss.learner_id AS learnerId, l.name AS learnerName,
           ss.topic, ss.scheduled_for AS scheduledFor, ss.duration_mins AS durationMins,
           ss.teacher_confirmed AS teacherConfirmedInt,
           ss.learner_confirmed AS learnerConfirmedInt,
           ss.status, ss.created_at AS createdAt, ss.verified_at AS verifiedAt
         FROM swap_sessions ss
         JOIN users t ON t.id = ss.teacher_id
         JOIN users l ON l.id = ss.learner_id
         WHERE ss.id = ?`
      )
      .get(sessionId) as unknown as Omit<
      SwapSessionView,
      "teacherConfirmed" | "learnerConfirmed"
    > & { teacherConfirmedInt: number; learnerConfirmedInt: number };

    return {
      ...row,
      teacherConfirmed: row.teacherConfirmedInt === 1,
      learnerConfirmed: row.learnerConfirmedInt === 1,
    };
  });
}

export function confirmSwapSession(
  db: DatabaseSync,
  swapId: number,
  sessionId: number,
  actorUserId: number
): SwapSessionView {
  return withWriteTx(db, () => {
    const session = db
      .prepare("SELECT * FROM swap_sessions WHERE id = ? AND swap_request_id = ?")
      .get(sessionId, swapId) as
      | {
          id: number;
          swap_request_id: number;
          teacher_id: number;
          learner_id: number;
          topic: string;
          teacher_confirmed: number;
          learner_confirmed: number;
          status: string;
        }
      | undefined;

    if (!session) {
      throw new AccountabilityError("Session not found.", 404);
    }
    if (session.status !== "scheduled") {
      throw new AccountabilityError("This session is already closed.", 400);
    }
    if (session.teacher_id !== actorUserId && session.learner_id !== actorUserId) {
      throw new AccountabilityError("Forbidden.", 403);
    }

    const nextTeacherConfirmed =
      session.teacher_id === actorUserId ? 1 : session.teacher_confirmed;
    const nextLearnerConfirmed =
      session.learner_id === actorUserId ? 1 : session.learner_confirmed;

    const bothConfirmed = nextTeacherConfirmed === 1 && nextLearnerConfirmed === 1;

    db.prepare(
      `UPDATE swap_sessions
       SET teacher_confirmed = ?,
           learner_confirmed = ?,
           status = ?,
           verified_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE verified_at END
       WHERE id = ?`
    ).run(
      nextTeacherConfirmed,
      nextLearnerConfirmed,
      bothConfirmed ? "verified" : "scheduled",
      bothConfirmed ? 1 : 0,
      sessionId
    );

    if (bothConfirmed) {
      // Reward willing teacher upon dual verification
      db.prepare(
        `UPDATE users
         SET skill_credits = skill_credits + 5,
             trust_score = MIN(100, trust_score + 2),
             teaching_streak = teaching_streak + 1
         WHERE id = ?`
      ).run(session.teacher_id);

      db.prepare(
        `INSERT INTO accountability_logs (user_id, swap_request_id, event_type, credit_delta, trust_delta, detail)
         VALUES (?, ?, 'session_verified', 5, 2, ?)`
      ).run(
        session.teacher_id,
        swapId,
        `Verified teaching "${session.topic}" (+5 Credits, +2 Trust, streak +1)`
      );
    }

    const updated = db
      .prepare(
        `SELECT
           ss.id, ss.swap_request_id AS swapRequestId,
           ss.teacher_id AS teacherId, t.name AS teacherName,
           ss.learner_id AS learnerId, l.name AS learnerName,
           ss.topic, ss.scheduled_for AS scheduledFor, ss.duration_mins AS durationMins,
           ss.teacher_confirmed AS teacherConfirmedInt,
           ss.learner_confirmed AS learnerConfirmedInt,
           ss.status, ss.created_at AS createdAt, ss.verified_at AS verifiedAt
         FROM swap_sessions ss
         JOIN users t ON t.id = ss.teacher_id
         JOIN users l ON l.id = ss.learner_id
         WHERE ss.id = ?`
      )
      .get(sessionId) as unknown as Omit<
      SwapSessionView,
      "teacherConfirmed" | "learnerConfirmed"
    > & { teacherConfirmedInt: number; learnerConfirmedInt: number };

    return {
      ...updated,
      teacherConfirmed: updated.teacherConfirmedInt === 1,
      learnerConfirmed: updated.learnerConfirmedInt === 1,
    };
  });
}

export function reportMissedResponsibility(
  db: DatabaseSync,
  swapId: number,
  reporterId: number,
  input: { sessionId?: number; reason?: string } = {}
): {
  defaulterTrustScore: number;
  escrowForfeited: boolean;
  restrictedUntil: string | null;
} {
  return withWriteTx(db, () => {
    const swap = db
      .prepare("SELECT id, sender_id, receiver_id, status FROM swap_requests WHERE id = ?")
      .get(swapId) as
      | { id: number; sender_id: number; receiver_id: number; status: string }
      | undefined;

    if (!swap) throw new AccountabilityError("Swap not found.", 404);
    if (swap.sender_id !== reporterId && swap.receiver_id !== reporterId) {
      throw new AccountabilityError("Forbidden.", 403);
    }
    if (swap.status !== "accepted") {
      throw new AccountabilityError(
        "Missed responsibility can only be reported on active accepted swaps.",
        400
      );
    }

    const defaulterId =
      swap.sender_id === reporterId ? swap.receiver_id : swap.sender_id;

    if (input.sessionId) {
      const sess = db
        .prepare("SELECT * FROM swap_sessions WHERE id = ? AND swap_request_id = ?")
        .get(input.sessionId, swapId) as
        | { id: number; teacher_id: number; status: string }
        | undefined;
      if (!sess) throw new AccountabilityError("Session not found.", 404);
      if (sess.teacher_id !== defaulterId) {
        throw new AccountabilityError(
          "You can only report a missed session when your partner was the assigned teacher.",
          400
        );
      }
      if (sess.status !== "scheduled") {
        throw new AccountabilityError("Session is already verified or penalized.", 400);
      }
      db.prepare("UPDATE swap_sessions SET status = 'missed' WHERE id = ?").run(sess.id);
    } else {
      const reporterTaught = (
        db
          .prepare(
            "SELECT COUNT(*) AS c FROM swap_sessions WHERE swap_request_id = ? AND teacher_id = ? AND status = 'verified'"
          )
          .get(swapId, reporterId) as { c: number }
      ).c;
      const defaulterTaught = (
        db
          .prepare(
            "SELECT COUNT(*) AS c FROM swap_sessions WHERE swap_request_id = ? AND teacher_id = ? AND status = 'verified'"
          )
          .get(swapId, defaulterId) as { c: number }
      ).c;

      if (reporterTaught <= defaulterTaught) {
        throw new AccountabilityError(
          "Teach at least one verified session first, or report a specific missed scheduled session.",
          400
        );
      }
    }

    // Apply Trust & Streak Penalty to defaulter
    const defaulterRow = db
      .prepare("SELECT trust_score, defaults_count FROM users WHERE id = ?")
      .get(defaulterId) as { trust_score: number; defaults_count: number };

    const nextTrust = Math.max(0, defaulterRow.trust_score - PENALTY_TRUST_DROP);
    const nextDefaults = defaulterRow.defaults_count + 1;
    const shouldFreeze = nextTrust < 40 || nextDefaults >= 2;
    const restrictedExpr = shouldFreeze ? "datetime('now', '+7 days')" : "restricted_until";

    db.prepare(
      `UPDATE users
       SET trust_score = ?,
           defaults_count = ?,
           teaching_streak = 0,
           restricted_until = ${restrictedExpr}
       WHERE id = ?`
    ).run(nextTrust, nextDefaults, defaulterId);

    const updatedDefaulter = db
      .prepare("SELECT restricted_until FROM users WHERE id = ?")
      .get(defaulterId) as { restricted_until: string | null };

    // Forfeit defaulter's escrowed credits to the honest reporter
    const escrow = db
      .prepare("SELECT * FROM swap_escrow WHERE swap_request_id = ?")
      .get(swapId) as
      | {
          stake_per_user: number;
          user_a_id: number;
          user_b_id: number;
          status: string;
        }
      | undefined;

    let escrowForfeited = false;
    if (escrow && escrow.status === "locked") {
      escrowForfeited = true;
      const forfeitStatus =
        escrow.user_a_id === reporterId ? "forfeited_to_a" : "forfeited_to_b";

      // Return reporter's own 20 stake + transfer defaulter's 20 stake = 40 credits to reporter
      const payout = escrow.stake_per_user * 2;
      db.prepare("UPDATE users SET skill_credits = skill_credits + ? WHERE id = ?").run(
        payout,
        reporterId
      );
      db.prepare(
        "UPDATE swap_escrow SET status = ?, settled_at = CURRENT_TIMESTAMP WHERE swap_request_id = ?"
      ).run(forfeitStatus, swapId);

      db.prepare(
        `INSERT INTO accountability_logs (user_id, swap_request_id, event_type, credit_delta, trust_delta, detail)
         VALUES (?, ?, 'escrow_compensation', ?, 0, ?)`
      ).run(
        reporterId,
        swapId,
        payout,
        `Received ${payout} Skill Credits (own stake + partner forfeit) after missed teaching responsibility`
      );
    }

    const reasonText = (input.reason || "Failed to fulfill reciprocal teaching obligation")
      .trim()
      .slice(0, 200);

    db.prepare(
      `INSERT INTO accountability_logs (user_id, swap_request_id, event_type, credit_delta, trust_delta, detail)
       VALUES (?, ?, 'responsibility_penalty', ?, ?, ?)`
    ).run(
      defaulterId,
      swapId,
      escrowForfeited ? -ESCROW_STAKE : 0,
      -PENALTY_TRUST_DROP,
      `${reasonText}${shouldFreeze ? " — 7-day swap restriction applied" : ""}`
    );

    return {
      defaulterTrustScore: nextTrust,
      escrowForfeited,
      restrictedUntil: updatedDefaulter.restricted_until,
    };
  });
}

export function getUserAccountabilityLogs(
  db: DatabaseSync,
  userId: number
): AccountabilityLogView[] {
  return db
    .prepare(
      `SELECT
         al.id,
         al.user_id AS userId,
         u.name AS userName,
         al.swap_request_id AS swapRequestId,
         al.event_type AS eventType,
         al.credit_delta AS creditDelta,
         al.trust_delta AS trustDelta,
         al.detail,
         al.created_at AS createdAt
       FROM accountability_logs al
       JOIN users u ON u.id = al.user_id
       WHERE al.user_id = ?
       ORDER BY al.id DESC
       LIMIT 25`
    )
    .all(userId) as unknown as AccountabilityLogView[];
}
