import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import { assertUserEligibleToSwap, lockSwapEscrowInTx } from "./accountability.ts";
import { slugifySkill } from "./seed.ts";
import type { BoardRequestStatus, BoardRequestView, TrackEventView } from "./types.ts";

export class BoardRequestError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface RawBoardRow {
  id: number;
  creator_id: number;
  creator_name: string;
  creator_avatar_color: string;
  creator_plan_tier?: string;
  offer_skill_name: string;
  want_skill_name: string;
  level: string;
  city: string;
  availability: string;
  notes: string;
  attachment_name: string;
  attachment_note: string;
  responder_id: number | null;
  responder_name: string | null;
  responder_note: string;
  creator_accepted: number;
  responder_accepted: number;
  status: BoardRequestStatus;
  linked_swap_id: number | null;
  created_at: string;
  updated_at: string;
  removed_from_live_at: string | null;
}

function mapBoardRow(row: RawBoardRow, events?: TrackEventView[]): BoardRequestView {
  return {
    id: row.id,
    creatorId: row.creator_id,
    creatorName: row.creator_name,
    creatorAvatarColor: row.creator_avatar_color,
    creatorPlanTier: row.creator_plan_tier === "pro" ? "pro" : "free",
    offerSkillName: row.offer_skill_name,
    wantSkillName: row.want_skill_name,
    level: row.level,
    city: row.city,
    availability: row.availability,
    notes: row.notes,
    attachmentName: row.attachment_name,
    attachmentNote: row.attachment_note,
    responderId: row.responder_id,
    responderName: row.responder_name,
    responderNote: row.responder_note,
    creatorAccepted: row.creator_accepted === 1,
    responderAccepted: row.responder_accepted === 1,
    status: row.status,
    linkedSwapId: row.linked_swap_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    removedFromLiveAt: row.removed_from_live_at,
    events,
  };
}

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

const BASE_SELECT = `
  SELECT
    br.*,
    c.name AS creator_name,
    c.avatar_color AS creator_avatar_color,
    c.plan_tier AS creator_plan_tier,
    r.name AS responder_name
  FROM swap_board_requests br
  JOIN users c ON c.id = br.creator_id
  LEFT JOIN users r ON r.id = br.responder_id
`;

function hydrateEventsForRequests(
  db: DatabaseSync,
  requestIds: number[]
): Map<number, TrackEventView[]> {
  const map = new Map<number, TrackEventView[]>();
  if (requestIds.length === 0) return map;
  const placeholders = requestIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT
         id,
         board_request_id AS boardRequestId,
         actor_name AS actorName,
         event_type AS eventType,
         detail,
         created_at AS createdAt
       FROM request_track_events
       WHERE board_request_id IN (${placeholders})
       ORDER BY id ASC`
    )
    .all(...requestIds) as unknown as TrackEventView[];

  for (const ev of rows) {
    const list = map.get(ev.boardRequestId) ?? [];
    list.push(ev);
    map.set(ev.boardRequestId, list);
  }
  return map;
}

export function listLiveDashboardRequests(
  db: DatabaseSync,
  options: { q?: string; city?: string; limit?: number; offset?: number } = {}
): { requests: BoardRequestView[]; total: number } {
  const whereParts = ["br.status IN ('open', 'awaiting_creator')"];
  const params: SQLInputValue[] = [];

  const q = (options.q || "").trim().toLowerCase();
  if (q) {
    const like = `%${q}%`;
    whereParts.push(
      "(LOWER(br.offer_skill_name) LIKE ? OR LOWER(br.want_skill_name) LIKE ? OR LOWER(br.notes) LIKE ? OR LOWER(c.name) LIKE ?)"
    );
    params.push(like, like, like, like);
  }

  const city = (options.city || "").trim().toLowerCase();
  if (city && city !== "all india" && city !== "all") {
    whereParts.push("LOWER(br.city) LIKE ?");
    params.push(`%${city}%`);
  }

  const limit = Math.min(Math.max(1, options.limit || 24), 50);
  const offset = Math.max(0, options.offset || 0);

  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM swap_board_requests br
       JOIN users c ON c.id = br.creator_id
       WHERE ${whereParts.join(" AND ")}`
    )
    .get(...params) as { total: number };

  const rows = db
    .prepare(
      `${BASE_SELECT}
       WHERE ${whereParts.join(" AND ")}
       ORDER BY (c.plan_tier = 'pro') DESC, br.updated_at DESC, br.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as unknown as RawBoardRow[];

  const eventMap = hydrateEventsForRequests(
    db,
    rows.map((r) => r.id)
  );

  return {
    requests: rows.map((r) => mapBoardRow(r, eventMap.get(r.id) ?? [])),
    total: countRow.total,
  };
}

export function listTrackRecord(
  db: DatabaseSync,
  userId?: number | null
): BoardRequestView[] {
  let rows: RawBoardRow[];
  if (userId) {
    rows = db
      .prepare(
        `${BASE_SELECT}
         WHERE br.creator_id = ? OR br.responder_id = ? OR br.status = 'matched'
         ORDER BY br.updated_at DESC, br.id DESC
         LIMIT 50`
      )
      .all(userId, userId) as unknown as RawBoardRow[];
  } else {
    rows = db
      .prepare(
        `${BASE_SELECT}
         ORDER BY br.updated_at DESC, br.id DESC
         LIMIT 30`
      )
      .all() as unknown as RawBoardRow[];
  }

  const eventMap = hydrateEventsForRequests(
    db,
    rows.map((r) => r.id)
  );
  return rows.map((r) => mapBoardRow(r, eventMap.get(r.id) ?? []));
}

export function getBoardRequestById(
  db: DatabaseSync,
  id: number
): BoardRequestView | null {
  const row = db
    .prepare(`${BASE_SELECT} WHERE br.id = ?`)
    .get(id) as RawBoardRow | undefined;
  if (!row) return null;
  const eventMap = hydrateEventsForRequests(db, [row.id]);
  return mapBoardRow(row, eventMap.get(row.id) ?? []);
}

export function uploadBoardRequest(
  db: DatabaseSync,
  creatorId: number,
  input: {
    offerSkillName: string;
    wantSkillName: string;
    level?: string;
    city?: string;
    availability?: string;
    notes?: string;
    attachmentName?: string;
    attachmentNote?: string;
  }
): BoardRequestView {
  const offer = input.offerSkillName.trim().slice(0, 60);
  const want = input.wantSkillName.trim().slice(0, 60);
  const notes = (input.notes || "").trim().slice(0, 800);
  const level = ["Beginner", "Intermediate", "Advanced"].includes(input.level || "")
    ? (input.level as string)
    : "Intermediate";
  const city = (input.city || "Online (All India · IST)").trim().slice(0, 100);
  const availability = (input.availability || "Flexible (IST)").trim().slice(0, 100);
  const attachmentName = (input.attachmentName || "").trim().slice(0, 120);
  const attachmentNote = (input.attachmentNote || "").trim().slice(0, 2000);

  if (!offer || !want) {
    throw new BoardRequestError(
      "Both the skill you offer and the skill you want are required.",
      400
    );
  }

  return withWriteTx(db, () => {
    assertUserEligibleToSwap(db, creatorId);
    const user = db
      .prepare("SELECT id, name, plan_tier FROM users WHERE id = ?")
      .get(creatorId) as { id: number; name: string; plan_tier?: string } | undefined;
    if (!user) {
      throw new BoardRequestError("User account not found.", 404);
    }

    if (user.plan_tier !== "pro") {
      const limitRow = db
        .prepare("SELECT value FROM site_settings WHERE key = 'free_board_post_limit'")
        .get() as { value: string } | undefined;
      const freeLimit = Math.max(1, Number.parseInt(limitRow?.value || "3", 10) || 3);
      const activeCount = (
        db
          .prepare(
            "SELECT COUNT(*) AS c FROM swap_board_requests WHERE creator_id = ? AND status IN ('open', 'awaiting_creator')"
          )
          .get(creatorId) as { c: number }
      ).c;

      if (activeCount >= freeLimit) {
        throw new BoardRequestError(
          `Free accounts can keep up to ${freeLimit} active Live Board requests at once. Withdraw an old request or upgrade to SkillSwap Pro for unlimited priority slots.`,
          403
        );
      }
    }

    const res = db
      .prepare(
        `INSERT INTO swap_board_requests
         (creator_id, offer_skill_name, want_skill_name, level, city, availability, notes, attachment_name, attachment_note, creator_accepted, responder_accepted, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'open')`
      )
      .run(
        creatorId,
        offer,
        want,
        level,
        city,
        availability,
        notes,
        attachmentName,
        attachmentNote
      );

    const requestId = Number(res.lastInsertRowid);
    db.prepare(
      `INSERT INTO request_track_events (board_request_id, actor_id, actor_name, event_type, detail)
       VALUES (?, ?, ?, 'uploaded', ?)`
    ).run(
      requestId,
      creatorId,
      user.name,
      `Uploaded request to Live Dashboard (${offer} ⇄ ${want})`
    );

    const view = getBoardRequestById(db, requestId);
    if (!view) throw new BoardRequestError("Failed to load uploaded request.", 500);
    return view;
  });
}

export function respondAcceptBoardRequest(
  db: DatabaseSync,
  requestId: number,
  responderId: number,
  responderNote = ""
): BoardRequestView {
  const cleanNote = responderNote.trim().slice(0, 600);

  return withWriteTx(db, () => {
    assertUserEligibleToSwap(db, responderId);
    const reqRow = db
      .prepare("SELECT * FROM swap_board_requests WHERE id = ?")
      .get(requestId) as RawBoardRow | undefined;

    if (!reqRow) {
      throw new BoardRequestError("Live request not found.", 404);
    }
    if (reqRow.creator_id === responderId) {
      throw new BoardRequestError("You cannot accept your own live request.", 400);
    }
    if (reqRow.status !== "open") {
      throw new BoardRequestError(
        "This request is already awaiting confirmation or completed.",
        409
      );
    }

    const responder = db
      .prepare("SELECT id, name FROM users WHERE id = ?")
      .get(responderId) as { id: number; name: string } | undefined;
    if (!responder) {
      throw new BoardRequestError("User not found.", 404);
    }

    db.prepare(
      `UPDATE swap_board_requests
       SET responder_id = ?,
           responder_note = ?,
           responder_accepted = 1,
           status = 'awaiting_creator',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(responderId, cleanNote, requestId);

    db.prepare(
      `INSERT INTO request_track_events (board_request_id, actor_id, actor_name, event_type, detail)
       VALUES (?, ?, ?, 'responder_accepted', ?)`
    ).run(
      requestId,
      responderId,
      responder.name,
      `${responder.name} accepted this swap request — awaiting creator confirmation`
    );

    const view = getBoardRequestById(db, requestId);
    if (!view) throw new BoardRequestError("Failed to load request.", 500);
    return view;
  });
}

function ensureSkillId(db: DatabaseSync, name: string): number {
  const slug = slugifySkill(name) || "general-skill";
  db.prepare("INSERT OR IGNORE INTO skills (name, slug, category) VALUES (?, ?, 'Other')").run(
    name,
    slug
  );
  const row = db.prepare("SELECT id FROM skills WHERE slug = ?").get(slug) as { id: number };
  return row.id;
}

export function creatorConfirmBoardRequest(
  db: DatabaseSync,
  requestId: number,
  creatorId: number
): BoardRequestView {
  return withWriteTx(db, () => {
    const reqRow = db
      .prepare("SELECT * FROM swap_board_requests WHERE id = ?")
      .get(requestId) as RawBoardRow | undefined;

    if (!reqRow) {
      throw new BoardRequestError("Request not found.", 404);
    }
    if (reqRow.creator_id !== creatorId) {
      throw new BoardRequestError("Only the request owner can confirm on their end.", 403);
    }
    if (reqRow.status !== "awaiting_creator" || reqRow.responder_accepted !== 1 || !reqRow.responder_id) {
      throw new BoardRequestError(
        "A partner must accept this request first before mutual confirmation.",
        400
      );
    }

    assertUserEligibleToSwap(db, creatorId);
    assertUserEligibleToSwap(db, reqRow.responder_id);

    const creator = db
      .prepare("SELECT id, name FROM users WHERE id = ?")
      .get(creatorId) as { id: number; name: string };
    const responder = db
      .prepare("SELECT id, name FROM users WHERE id = ?")
      .get(reqRow.responder_id) as { id: number; name: string };

    // Create connected 1-on-1 swap thread in swap_requests
    const offerSkillId = ensureSkillId(db, reqRow.offer_skill_name);
    const wantSkillId = ensureSkillId(db, reqRow.want_skill_name);

    const introMessage =
      reqRow.responder_note ||
      `Matched via Live Board (${reqRow.offer_skill_name} ⇄ ${reqRow.want_skill_name}). Ready to schedule!`;

    const swapRes = db
      .prepare(
        `INSERT INTO swap_requests
         (sender_id, receiver_id, offered_skill_id, requested_skill_id, message, status)
         VALUES (?, ?, ?, ?, ?, 'accepted')`
      )
      .run(reqRow.responder_id, creatorId, wantSkillId, offerSkillId, introMessage);
    const linkedSwapId = Number(swapRes.lastInsertRowid);

    lockSwapEscrowInTx(db, linkedSwapId, reqRow.responder_id, creatorId);

    db.prepare(
      "INSERT INTO messages (swap_request_id, sender_id, body) VALUES (?, ?, ?)"
    ).run(linkedSwapId, reqRow.responder_id, introMessage);

    db.prepare(
      "INSERT INTO messages (swap_request_id, sender_id, body) VALUES (?, ?, ?)"
    ).run(
      linkedSwapId,
      creatorId,
      `Accepted on both ends! Let's coordinate our ${reqRow.offer_skill_name} ⇄ ${reqRow.want_skill_name} sessions.`
    );

    // Mark both accepted and remove from Live Dashboard
    db.prepare(
      `UPDATE swap_board_requests
       SET creator_accepted = 1,
           status = 'matched',
           linked_swap_id = ?,
           removed_from_live_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(linkedSwapId, requestId);

    const insEvent = db.prepare(
      `INSERT INTO request_track_events (board_request_id, actor_id, actor_name, event_type, detail)
       VALUES (?, ?, ?, ?, ?)`
    );
    insEvent.run(
      requestId,
      creatorId,
      creator.name,
      "creator_accepted",
      `${creator.name} confirmed the swap on their end`
    );
    insEvent.run(
      requestId,
      creatorId,
      "System",
      "removed_from_live",
      `Accepted by both ${creator.name} & ${responder.name} — removed from Live Dashboard and moved to My Swaps`
    );

    const view = getBoardRequestById(db, requestId);
    if (!view) throw new BoardRequestError("Failed to load confirmed request.", 500);
    return view;
  });
}

export function creatorDeclineResponder(
  db: DatabaseSync,
  requestId: number,
  creatorId: number
): BoardRequestView {
  return withWriteTx(db, () => {
    const reqRow = db
      .prepare("SELECT * FROM swap_board_requests WHERE id = ?")
      .get(requestId) as RawBoardRow | undefined;

    if (!reqRow) throw new BoardRequestError("Request not found.", 404);
    if (reqRow.creator_id !== creatorId) {
      throw new BoardRequestError("Only the request owner can reopen it.", 403);
    }
    if (reqRow.status !== "awaiting_creator") {
      throw new BoardRequestError("Request is not awaiting confirmation.", 400);
    }

    const creator = db
      .prepare("SELECT name FROM users WHERE id = ?")
      .get(creatorId) as { name: string };

    db.prepare(
      `UPDATE swap_board_requests
       SET responder_id = NULL,
           responder_note = '',
           responder_accepted = 0,
           status = 'open',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(requestId);

    db.prepare(
      `INSERT INTO request_track_events (board_request_id, actor_id, actor_name, event_type, detail)
       VALUES (?, ?, ?, 'reopened', ?)`
    ).run(
      requestId,
      creatorId,
      creator.name,
      `${creator.name} reopened the request on the Live Dashboard`
    );

    const view = getBoardRequestById(db, requestId);
    if (!view) throw new BoardRequestError("Failed to reload request.", 500);
    return view;
  });
}

export function withdrawBoardRequest(
  db: DatabaseSync,
  requestId: number,
  creatorId: number
): BoardRequestView {
  return withWriteTx(db, () => {
    const reqRow = db
      .prepare("SELECT * FROM swap_board_requests WHERE id = ?")
      .get(requestId) as RawBoardRow | undefined;

    if (!reqRow) throw new BoardRequestError("Request not found.", 404);
    if (reqRow.creator_id !== creatorId) {
      throw new BoardRequestError("Only the request owner can withdraw it.", 403);
    }
    if (reqRow.status === "matched" || reqRow.status === "withdrawn") {
      throw new BoardRequestError("Request is already closed.", 400);
    }

    const creator = db
      .prepare("SELECT name FROM users WHERE id = ?")
      .get(creatorId) as { name: string };

    db.prepare(
      `UPDATE swap_board_requests
       SET status = 'withdrawn',
           removed_from_live_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(requestId);

    db.prepare(
      `INSERT INTO request_track_events (board_request_id, actor_id, actor_name, event_type, detail)
       VALUES (?, ?, ?, 'withdrawn', ?)`
    ).run(
      requestId,
      creatorId,
      creator.name,
      `${creator.name} withdrew the request from the Live Dashboard`
    );

    const view = getBoardRequestById(db, requestId);
    if (!view) throw new BoardRequestError("Failed to load request.", 500);
    return view;
  });
}
