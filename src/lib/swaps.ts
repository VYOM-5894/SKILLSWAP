import type { DatabaseSync } from "node:sqlite";
import {
  AccountabilityError,
  assertUserEligibleToSwap,
  lockSwapEscrowInTx,
  settleSwapOnCompletionInTx,
} from "./accountability.ts";
import type { SwapMessageView, SwapRequestView, SwapStatus } from "./types.ts";

export class SwapActionError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface RawSwapRow {
  id: number;
  sender_id: number;
  receiver_id: number;
  offered_skill_id: number;
  offered_skill_name: string;
  offered_skill_category: string;
  requested_skill_id: number;
  requested_skill_name: string;
  requested_skill_category: string;
  message: string;
  status: SwapStatus;
  created_at: string;
  updated_at: string;
  partner_id: number;
  partner_name: string;
  partner_location: string;
  partner_availability: string;
  partner_avatar_color: string;
  message_count: number;
  last_message_at: string | null;
}

function mapRawSwap(row: RawSwapRow, currentUserId: number): SwapRequestView {
  return {
    id: row.id,
    status: row.status,
    message: row.message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isSender: row.sender_id === currentUserId,
    offeredSkill: {
      id: row.offered_skill_id,
      name: row.offered_skill_name,
      category: row.offered_skill_category,
    },
    requestedSkill: {
      id: row.requested_skill_id,
      name: row.requested_skill_name,
      category: row.requested_skill_category,
    },
    partner: {
      id: row.partner_id,
      name: row.partner_name,
      location: row.partner_location,
      availability: row.partner_availability,
      avatarColor: row.partner_avatar_color,
    },
    messageCount: Number(row.message_count || 0),
    lastMessageAt: row.last_message_at,
  };
}

function withWriteTx<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback error if connection closed
    }
    throw err;
  }
}

export function listSwapsForUser(db: DatabaseSync, userId: number): SwapRequestView[] {
  const rows = db
    .prepare(
      `SELECT
         sr.id,
         sr.sender_id,
         sr.receiver_id,
         sr.offered_skill_id,
         os.name AS offered_skill_name,
         os.category AS offered_skill_category,
         sr.requested_skill_id,
         rs.name AS requested_skill_name,
         rs.category AS requested_skill_category,
         sr.message,
         sr.status,
         sr.created_at,
         sr.updated_at,
         partner.id AS partner_id,
         partner.name AS partner_name,
         partner.location AS partner_location,
         partner.availability AS partner_availability,
         partner.avatar_color AS partner_avatar_color,
         (SELECT COUNT(*) FROM messages m WHERE m.swap_request_id = sr.id) AS message_count,
         (SELECT MAX(m.created_at) FROM messages m WHERE m.swap_request_id = sr.id) AS last_message_at
       FROM swap_requests sr
       JOIN skills os ON os.id = sr.offered_skill_id
       JOIN skills rs ON rs.id = sr.requested_skill_id
       JOIN users partner ON partner.id = CASE
         WHEN sr.sender_id = ? THEN sr.receiver_id
         ELSE sr.sender_id
       END
       WHERE sr.sender_id = ? OR sr.receiver_id = ?
       ORDER BY sr.updated_at DESC, sr.id DESC
       LIMIT 100`
    )
    .all(userId, userId, userId) as unknown as RawSwapRow[];

  return rows.map((r) => mapRawSwap(r, userId));
}

export function getSwapViewById(
  db: DatabaseSync,
  swapId: number,
  userId: number
): SwapRequestView | null {
  const row = db
    .prepare(
      `SELECT
         sr.id,
         sr.sender_id,
         sr.receiver_id,
         sr.offered_skill_id,
         os.name AS offered_skill_name,
         os.category AS offered_skill_category,
         sr.requested_skill_id,
         rs.name AS requested_skill_name,
         rs.category AS requested_skill_category,
         sr.message,
         sr.status,
         sr.created_at,
         sr.updated_at,
         partner.id AS partner_id,
         partner.name AS partner_name,
         partner.location AS partner_location,
         partner.availability AS partner_availability,
         partner.avatar_color AS partner_avatar_color,
         (SELECT COUNT(*) FROM messages m WHERE m.swap_request_id = sr.id) AS message_count,
         (SELECT MAX(m.created_at) FROM messages m WHERE m.swap_request_id = sr.id) AS last_message_at
       FROM swap_requests sr
       JOIN skills os ON os.id = sr.offered_skill_id
       JOIN skills rs ON rs.id = sr.requested_skill_id
       JOIN users partner ON partner.id = CASE
         WHEN sr.sender_id = ? THEN sr.receiver_id
         ELSE sr.sender_id
       END
       WHERE sr.id = ? AND (sr.sender_id = ? OR sr.receiver_id = ?)`
    )
    .get(userId, swapId, userId, userId) as RawSwapRow | undefined;

  return row ? mapRawSwap(row, userId) : null;
}

export function createSwapRequest(
  db: DatabaseSync,
  senderId: number,
  input: {
    receiverId: number;
    offeredSkillId: number;
    requestedSkillId: number;
    message: string;
  }
): SwapRequestView {
  if (input.receiverId === senderId) {
    throw new SwapActionError("You cannot propose a swap with yourself.", 400);
  }

  const cleanMsg = input.message.trim();
  if (!cleanMsg) {
    throw new SwapActionError("Please write a short intro message.", 400);
  }
  if (cleanMsg.length > 1000) {
    throw new SwapActionError("Intro message must be 1000 characters or fewer.", 400);
  }

  return withWriteTx(db, () => {
    assertUserEligibleToSwap(db, senderId);
    const receiver = db
      .prepare("SELECT id FROM users WHERE id = ?")
      .get(input.receiverId) as { id: number } | undefined;
    if (!receiver) {
      throw new SwapActionError("Target user not found.", 404);
    }

    const offeredSkill = db
      .prepare("SELECT id FROM skills WHERE id = ?")
      .get(input.offeredSkillId) as { id: number } | undefined;
    const requestedSkill = db
      .prepare("SELECT id FROM skills WHERE id = ?")
      .get(input.requestedSkillId) as { id: number } | undefined;
    if (!offeredSkill || !requestedSkill) {
      throw new SwapActionError("Selected skill does not exist.", 400);
    }

    const existing = db
      .prepare(
        `SELECT id FROM swap_requests
         WHERE ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))
           AND status IN ('pending', 'accepted')`
      )
      .get(senderId, input.receiverId, input.receiverId, senderId) as
      | { id: number }
      | undefined;

    if (existing) {
      throw new SwapActionError(
        "You already have a pending or active swap with this person.",
        409
      );
    }

    const res = db
      .prepare(
        `INSERT INTO swap_requests (sender_id, receiver_id, offered_skill_id, requested_skill_id, message, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`
      )
      .run(senderId, input.receiverId, input.offeredSkillId, input.requestedSkillId, cleanMsg);

    const swapId = Number(res.lastInsertRowid);
    db.prepare(
      "INSERT INTO messages (swap_request_id, sender_id, body) VALUES (?, ?, ?)"
    ).run(swapId, senderId, cleanMsg);

    const view = getSwapViewById(db, swapId, senderId);
    if (!view) {
      throw new SwapActionError("Failed to load created swap.", 500);
    }
    return view;
  });
}

export function updateSwapStatus(
  db: DatabaseSync,
  swapId: number,
  actorUserId: number,
  nextStatus: SwapStatus
): SwapRequestView {
  return withWriteTx(db, () => {
    const row = db
      .prepare("SELECT id, sender_id, receiver_id, status FROM swap_requests WHERE id = ?")
      .get(swapId) as
      | { id: number; sender_id: number; receiver_id: number; status: SwapStatus }
      | undefined;

    if (!row) {
      throw new SwapActionError("Swap request not found.", 404);
    }

    const isSender = row.sender_id === actorUserId;
    const isReceiver = row.receiver_id === actorUserId;
    if (!isSender && !isReceiver) {
      throw new SwapActionError("Forbidden.", 403);
    }

    if (nextStatus === "accepted" || nextStatus === "declined") {
      if (!isReceiver) {
        throw new SwapActionError("Only the recipient can accept or decline a swap.", 403);
      }
      if (row.status !== "pending") {
        throw new SwapActionError("Only pending swaps can be accepted or declined.", 400);
      }
    } else if (nextStatus === "cancelled") {
      if (!isSender) {
        throw new SwapActionError("Only the sender can cancel a swap request.", 403);
      }
      if (row.status !== "pending") {
        throw new SwapActionError("Only pending swaps can be cancelled.", 400);
      }
    } else if (nextStatus === "completed") {
      if (row.status !== "accepted") {
        throw new SwapActionError("Only accepted swaps can be marked completed.", 400);
      }
    } else {
      throw new SwapActionError("Invalid swap status transition.", 400);
    }

    if (nextStatus === "accepted") {
      assertUserEligibleToSwap(db, row.sender_id);
      assertUserEligibleToSwap(db, row.receiver_id);
      lockSwapEscrowInTx(db, swapId, row.sender_id, row.receiver_id);
    } else if (nextStatus === "completed") {
      settleSwapOnCompletionInTx(db, swapId, actorUserId);
    }

    db.prepare(
      "UPDATE swap_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).run(nextStatus, swapId);

    const updated = getSwapViewById(db, swapId, actorUserId);
    if (!updated) {
      throw new SwapActionError("Swap not found after update.", 500);
    }
    return updated;
  });
}

export function listMessagesForSwap(
  db: DatabaseSync,
  swapId: number,
  actorUserId: number
): SwapMessageView[] {
  const swap = db
    .prepare("SELECT sender_id, receiver_id FROM swap_requests WHERE id = ?")
    .get(swapId) as { sender_id: number; receiver_id: number } | undefined;

  if (!swap) {
    throw new SwapActionError("Swap request not found.", 404);
  }
  if (swap.sender_id !== actorUserId && swap.receiver_id !== actorUserId) {
    throw new SwapActionError("Forbidden.", 403);
  }

  return db
    .prepare(
      `SELECT
         m.id,
         m.swap_request_id AS swapRequestId,
         m.sender_id AS senderId,
         u.name AS senderName,
         u.avatar_color AS senderAvatarColor,
         m.body,
         m.created_at AS createdAt
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.swap_request_id = ?
       ORDER BY m.id ASC
       LIMIT 200`
    )
    .all(swapId) as unknown as SwapMessageView[];
}

export function addMessageToSwap(
  db: DatabaseSync,
  swapId: number,
  senderId: number,
  body: string
): SwapMessageView {
  const clean = body.trim();
  if (!clean) {
    throw new SwapActionError("Message cannot be empty.", 400);
  }
  if (clean.length > 1000) {
    throw new SwapActionError("Message must be 1000 characters or fewer.", 400);
  }

  return withWriteTx(db, () => {
    const swap = db
      .prepare("SELECT sender_id, receiver_id, status FROM swap_requests WHERE id = ?")
      .get(swapId) as { sender_id: number; receiver_id: number; status: SwapStatus } | undefined;

    if (!swap) {
      throw new SwapActionError("Swap request not found.", 404);
    }
    if (swap.sender_id !== senderId && swap.receiver_id !== senderId) {
      throw new SwapActionError("Forbidden.", 403);
    }
    if (swap.status === "declined" || swap.status === "cancelled") {
      throw new SwapActionError("Cannot send messages on a closed swap.", 400);
    }

    const res = db
      .prepare("INSERT INTO messages (swap_request_id, sender_id, body) VALUES (?, ?, ?)")
      .run(swapId, senderId, clean);

    db.prepare(
      "UPDATE swap_requests SET updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).run(swapId);

    const msgId = Number(res.lastInsertRowid);
    return db
      .prepare(
        `SELECT
           m.id,
           m.swap_request_id AS swapRequestId,
           m.sender_id AS senderId,
           u.name AS senderName,
           u.avatar_color AS senderAvatarColor,
           m.body,
           m.created_at AS createdAt
         FROM messages m
         JOIN users u ON u.id = m.sender_id
         WHERE m.id = ?`
      )
      .get(msgId) as unknown as SwapMessageView;
  });
}
