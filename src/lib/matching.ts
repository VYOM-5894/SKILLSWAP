import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type {
  MatchResult,
  MatchType,
  PublicUserCard,
  SkillItem,
  SkillLevel,
  SwapStatus,
  UserProfile,
} from "./types.ts";

interface UserRow {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
  plan_tier: "free" | "pro";
  plan_expires_at: string | null;
  verified_badge: number;
  bio: string;
  location: string;
  availability: string;
  avatar_color: string;
  trust_score: number;
  skill_credits: number;
  teaching_streak: number;
  defaults_count: number;
  restricted_until: string | null;
  created_at: string;
}

interface CandidateScoreRow {
  id: number;
  name: string;
  bio: string;
  location: string;
  availability: string;
  avatar_color: string;
  trust_score: number;
  teaching_streak: number;
  plan_tier: "free" | "pro";
  verified_badge: number;
  they_teach_count: number;
  i_teach_count: number;
  match_score: number;
  total_count: number;
}

interface JoinedSkillRow {
  id: number;
  user_id: number;
  skill_id: number;
  name: string;
  slug: string;
  category: string;
  type: "offer" | "want";
  level: SkillLevel;
  notes: string;
}

export interface PaginatedMatches {
  matches: MatchResult[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface MatchFilterOptions {
  mode?: "all" | "mutual" | "can_teach_me" | "wants_my_skill";
  category?: string;
  city?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export function getUserProfileById(db: DatabaseSync, userId: number): UserProfile | null {
  const row = db
    .prepare(
      `SELECT id, name, email, role, plan_tier, plan_expires_at, verified_badge,
              bio, location, availability, avatar_color,
              trust_score, skill_credits, teaching_streak, defaults_count, restricted_until, created_at
       FROM users WHERE id = ?`
    )
    .get(userId) as UserRow | undefined;
  if (!row) return null;

  const skillRows = db
    .prepare(
      `SELECT us.id, us.user_id, us.skill_id, s.name, s.slug, s.category, us.type, us.level, us.notes
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id = ?
       ORDER BY us.id ASC`
    )
    .all(userId) as unknown as JoinedSkillRow[];

  const offers: SkillItem[] = [];
  const wants: SkillItem[] = [];

  for (const sr of skillRows) {
    const item: SkillItem = {
      id: sr.id,
      skillId: sr.skill_id,
      name: sr.name,
      slug: sr.slug,
      category: sr.category,
      type: sr.type,
      level: sr.level,
      notes: sr.notes,
    };
    if (sr.type === "offer") offers.push(item);
    else wants.push(item);
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role === "admin" ? "admin" : "user",
    planTier: row.plan_tier === "pro" ? "pro" : "free",
    planExpiresAt: row.plan_expires_at ?? null,
    verifiedBadge: row.verified_badge === 1,
    bio: row.bio,
    location: row.location,
    availability: row.availability,
    avatarColor: row.avatar_color,
    trustScore: row.trust_score ?? 85,
    skillCredits: row.skill_credits ?? 100,
    teachingStreak: row.teaching_streak ?? 0,
    defaultsCount: row.defaults_count ?? 0,
    restrictedUntil: row.restricted_until ?? null,
    createdAt: row.created_at,
    offers,
    wants,
  };
}

function hydrateSkillsForUsers(
  db: DatabaseSync,
  userIds: number[]
): Map<number, { offers: SkillItem[]; wants: SkillItem[] }> {
  const map = new Map<number, { offers: SkillItem[]; wants: SkillItem[] }>();
  if (userIds.length === 0) return map;

  const placeholders = userIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT us.id, us.user_id, us.skill_id, s.name, s.slug, s.category, us.type, us.level, us.notes
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id IN (${placeholders})
       ORDER BY us.id ASC`
    )
    .all(...userIds) as unknown as JoinedSkillRow[];

  for (const row of rows) {
    let entry = map.get(row.user_id);
    if (!entry) {
      entry = { offers: [], wants: [] };
      map.set(row.user_id, entry);
    }
    const item: SkillItem = {
      id: row.id,
      skillId: row.skill_id,
      name: row.name,
      slug: row.slug,
      category: row.category,
      type: row.type,
      level: row.level,
      notes: row.notes,
    };
    if (row.type === "offer") entry.offers.push(item);
    else entry.wants.push(item);
  }

  return map;
}

function clampLimit(limit?: number): number {
  if (!limit || !Number.isFinite(limit)) return 18;
  return Math.min(Math.max(1, Math.floor(limit)), 36);
}

function clampOffset(offset?: number): number {
  if (!offset || !Number.isFinite(offset)) return 0;
  return Math.max(0, Math.floor(offset));
}

function buildFilterClauses(
  category: string,
  city: string,
  q: string,
  whereParts: string[],
  params: SQLInputValue[]
): void {
  const cleanCat = category.trim().toLowerCase();
  if (cleanCat && cleanCat !== "all") {
    whereParts.push(
      `EXISTS (
        SELECT 1 FROM user_skills usf
        JOIN skills sf ON sf.id = usf.skill_id
        WHERE usf.user_id = u.id AND LOWER(sf.category) = ?
      )`
    );
    params.push(cleanCat);
  }

  const cleanCity = city.trim().toLowerCase();
  if (cleanCity && cleanCity !== "all india" && cleanCity !== "all") {
    whereParts.push("LOWER(u.location) LIKE ?");
    params.push(`%${cleanCity}%`);
  }

  const cleanQ = q.trim().toLowerCase();
  if (cleanQ) {
    const like = `%${cleanQ}%`;
    whereParts.push(
      `(
        LOWER(u.name) LIKE ?
        OR LOWER(u.bio) LIKE ?
        OR LOWER(u.location) LIKE ?
        OR EXISTS (
          SELECT 1 FROM user_skills usq
          JOIN skills sq ON sq.id = usq.skill_id
          WHERE usq.user_id = u.id
            AND (LOWER(sq.name) LIKE ? OR LOWER(sq.category) LIKE ?)
        )
      )`
    );
    params.push(like, like, like, like, like);
  }
}

export function findMatchesForUser(
  db: DatabaseSync,
  currentUserId: number,
  options: MatchFilterOptions = {}
): PaginatedMatches {
  const me = getUserProfileById(db, currentUserId);
  const limit = clampLimit(options.limit);
  const offset = clampOffset(options.offset);

  if (!me) {
    return { matches: [], total: 0, limit, offset, hasMore: false };
  }

  const myOfferIds = me.offers.map((s) => s.skillId);
  const myWantIds = me.wants.map((s) => s.skillId);
  const myOfferSlugs = new Set(me.offers.map((s) => s.slug));
  const myWantSlugs = new Set(me.wants.map((s) => s.slug));

  const theyTeachExpr =
    myWantIds.length > 0
      ? `(SELECT COUNT(*) FROM user_skills ust WHERE ust.user_id = u.id AND ust.type = 'offer' AND ust.skill_id IN (${myWantIds.map(() => "?").join(",")}))`
      : "0";

  const iTeachExpr =
    myOfferIds.length > 0
      ? `(SELECT COUNT(*) FROM user_skills usi WHERE usi.user_id = u.id AND usi.type = 'want' AND usi.skill_id IN (${myOfferIds.map(() => "?").join(",")}))`
      : "0";

  const myCityToken = me.location.split("(")[0].trim().toLowerCase();
  const cityBoostExpr = myCityToken
    ? "CASE WHEN LOWER(u.location) LIKE ? THEN 8 ELSE 0 END"
    : "0";

  const cteParams: SQLInputValue[] = [...myWantIds, ...myOfferIds];
  if (myCityToken) cteParams.push(`%${myCityToken}%`);

  const whereParts: string[] = ["u.id != ?"];
  const whereParams: SQLInputValue[] = [currentUserId];

  buildFilterClauses(
    options.category || "",
    options.city || "",
    options.q || "",
    whereParts,
    whereParams
  );

  const mode = options.mode || "all";
  let modeClause = "";
  if (mode === "mutual") {
    modeClause = "WHERE they_teach_count > 0 AND i_teach_count > 0";
  } else if (mode === "can_teach_me") {
    modeClause = "WHERE they_teach_count > 0";
  } else if (mode === "wants_my_skill") {
    modeClause = "WHERE i_teach_count > 0";
  }

  const sql = `
    WITH scored AS (
      SELECT
        u.id,
        u.name,
        u.bio,
        u.location,
        u.availability,
        u.avatar_color,
        u.trust_score,
        u.teaching_streak,
        u.plan_tier,
        u.verified_badge,
        ${theyTeachExpr} AS they_teach_count,
        ${iTeachExpr} AS i_teach_count,
        ${cityBoostExpr} AS city_boost
      FROM users u
      WHERE ${whereParts.join(" AND ")}
    ),
    ranked AS (
      SELECT
        id, name, bio, location, availability, avatar_color,
        trust_score, teaching_streak, plan_tier, verified_badge,
        they_teach_count, i_teach_count,
        (
          CASE
            WHEN they_teach_count > 0 AND i_teach_count > 0
              THEN 100 + they_teach_count * 25 + i_teach_count * 25
            WHEN they_teach_count > 0 OR i_teach_count > 0
              THEN 45 + they_teach_count * 15 + i_teach_count * 15
            ELSE 10
          END + city_boost
          + CASE WHEN trust_score >= 90 THEN 12 WHEN trust_score < 60 THEN -25 ELSE 0 END
          + CASE WHEN plan_tier = 'pro' THEN 6 ELSE 0 END
        ) AS match_score
      FROM scored
      ${modeClause}
    )
    SELECT
      id, name, bio, location, availability, avatar_color,
      trust_score, teaching_streak, plan_tier, verified_badge,
      they_teach_count, i_teach_count, match_score,
      COUNT(*) OVER() AS total_count
    FROM ranked
    ORDER BY match_score DESC, id ASC
    LIMIT ? OFFSET ?
  `;

  const rows = db
    .prepare(sql)
    .all(...cteParams, ...whereParams, limit, offset) as unknown as CandidateScoreRow[];

  const total = rows[0]?.total_count ?? 0;
  const candidateIds = rows.map((r) => r.id);
  const skillMap = hydrateSkillsForUsers(db, candidateIds);

  // Hydrate existing swap statuses ONLY for returned candidates
  const swapByPartner = new Map<number, { id: number; status: SwapStatus }>();
  if (candidateIds.length > 0) {
    const placeholders = candidateIds.map(() => "?").join(",");
    const swapRows = db
      .prepare(
        `SELECT id, sender_id, receiver_id, status
         FROM swap_requests
         WHERE status IN ('pending', 'accepted', 'completed')
           AND (
             (sender_id = ? AND receiver_id IN (${placeholders}))
             OR (receiver_id = ? AND sender_id IN (${placeholders}))
           )
         ORDER BY id DESC`
      )
      .all(currentUserId, ...candidateIds, currentUserId, ...candidateIds) as unknown as {
      id: number;
      sender_id: number;
      receiver_id: number;
      status: SwapStatus;
    }[];

    for (const s of swapRows) {
      const partnerId = s.sender_id === currentUserId ? s.receiver_id : s.sender_id;
      if (!swapByPartner.has(partnerId)) {
        swapByPartner.set(partnerId, { id: s.id, status: s.status });
      }
    }
  }

  const matches: MatchResult[] = rows.map((row) => {
    const sk = skillMap.get(row.id) ?? { offers: [], wants: [] };
    const theyTeachMe = sk.offers.filter((s) => myWantSlugs.has(s.slug));
    const iTeachThem = me.offers.filter((s) =>
      sk.wants.some((cw) => cw.slug === s.slug)
    );

    let matchType: MatchType = "explore";
    if (theyTeachMe.length > 0 && iTeachThem.length > 0) matchType = "mutual";
    else if (theyTeachMe.length > 0 || iTeachThem.length > 0) matchType = "partial";

    const existing = swapByPartner.get(row.id);
    const card: PublicUserCard = {
      id: row.id,
      name: row.name,
      bio: row.bio,
      location: row.location,
      availability: row.availability,
      avatarColor: row.avatar_color,
      trustScore: row.trust_score ?? 85,
      teachingStreak: row.teaching_streak ?? 0,
      planTier: row.plan_tier === "pro" ? "pro" : "free",
      verifiedBadge: row.verified_badge === 1,
      offers: sk.offers,
      wants: sk.wants,
    };

    return {
      user: card,
      matchType,
      matchScore: row.match_score,
      theyTeachMe,
      iTeachThem,
      existingSwapStatus: existing?.status ?? null,
      existingSwapId: existing?.id ?? null,
    };
  });

  return {
    matches,
    total,
    limit,
    offset,
    hasMore: offset + matches.length < total,
  };
}

function matchesQueryTerm(skill: SkillItem, term: string): boolean {
  if (!term) return false;
  const clean = term.trim().toLowerCase();
  return (
    skill.name.toLowerCase().includes(clean) ||
    skill.slug.includes(clean.replace(/\s+/g, "-")) ||
    skill.category.toLowerCase().includes(clean)
  );
}

export function findQuickMatches(
  db: DatabaseSync,
  offerQuery: string,
  wantQuery: string,
  category = "",
  q = "",
  city = "",
  limitParam = 18,
  offsetParam = 0
): PaginatedMatches {
  const offerTerm = offerQuery.trim().toLowerCase();
  const wantTerm = wantQuery.trim().toLowerCase();
  const limit = clampLimit(limitParam);
  const offset = clampOffset(offsetParam);

  const theyTeachExpr = wantTerm
    ? `(SELECT COUNT(*) FROM user_skills ust JOIN skills st ON st.id = ust.skill_id
        WHERE ust.user_id = u.id AND ust.type = 'offer'
          AND (LOWER(st.name) LIKE ? OR LOWER(st.slug) LIKE ? OR LOWER(st.category) LIKE ?))`
    : "0";

  const candidateWantsExpr = offerTerm
    ? `(SELECT COUNT(*) FROM user_skills usi JOIN skills si ON si.id = usi.skill_id
        WHERE usi.user_id = u.id AND usi.type = 'want'
          AND (LOWER(si.name) LIKE ? OR LOWER(si.slug) LIKE ? OR LOWER(si.category) LIKE ?))`
    : "0";

  const cteParams: SQLInputValue[] = [];
  if (wantTerm) {
    const wl = `%${wantTerm}%`;
    const ws = `%${wantTerm.replace(/\s+/g, "-")}%`;
    cteParams.push(wl, ws, wl);
  }
  if (offerTerm) {
    const ol = `%${offerTerm}%`;
    const os = `%${offerTerm.replace(/\s+/g, "-")}%`;
    cteParams.push(ol, os, ol);
  }

  const whereParts: string[] = ["1=1"];
  const whereParams: SQLInputValue[] = [];
  buildFilterClauses(category, city, q, whereParts, whereParams);

  const bothProvided = Boolean(offerTerm && wantTerm);
  const scoreExpr = bothProvided
    ? `CASE
         WHEN they_teach_count > 0 AND i_teach_count > 0
           THEN 120 + they_teach_count * 20 + i_teach_count * 20
         WHEN they_teach_count > 0 OR i_teach_count > 0
           THEN 55 + they_teach_count * 15 + i_teach_count * 15
         ELSE 10
       END`
    : `CASE
         WHEN they_teach_count > 0 OR i_teach_count > 0
           THEN 60 + they_teach_count * 15 + i_teach_count * 15
         ELSE 10
       END`;

  const sql = `
    WITH scored AS (
      SELECT
        u.id, u.name, u.bio, u.location, u.availability, u.avatar_color,
        u.trust_score, u.teaching_streak, u.plan_tier, u.verified_badge,
        ${theyTeachExpr} AS they_teach_count,
        ${candidateWantsExpr} AS i_teach_count
      FROM users u
      WHERE ${whereParts.join(" AND ")}
    )
    SELECT
      id, name, bio, location, availability, avatar_color,
      trust_score, teaching_streak, plan_tier, verified_badge,
      they_teach_count, i_teach_count,
      (${scoreExpr} + CASE WHEN plan_tier = 'pro' THEN 6 ELSE 0 END) AS match_score,
      COUNT(*) OVER() AS total_count
    FROM scored
    ORDER BY match_score DESC, id ASC
    LIMIT ? OFFSET ?
  `;

  const rows = db
    .prepare(sql)
    .all(...cteParams, ...whereParams, limit, offset) as unknown as CandidateScoreRow[];

  const total = rows[0]?.total_count ?? 0;
  const skillMap = hydrateSkillsForUsers(
    db,
    rows.map((r) => r.id)
  );

  const matches: MatchResult[] = rows.map((row) => {
    const sk = skillMap.get(row.id) ?? { offers: [], wants: [] };
    const theyTeachMe = wantTerm
      ? sk.offers.filter((s) => matchesQueryTerm(s, wantTerm))
      : [];
    const candidateWantsMySkill = offerTerm
      ? sk.wants.filter((s) => matchesQueryTerm(s, offerTerm))
      : [];

    let matchType: MatchType = "explore";
    if (bothProvided && theyTeachMe.length > 0 && candidateWantsMySkill.length > 0) {
      matchType = "mutual";
    } else if (theyTeachMe.length > 0 || candidateWantsMySkill.length > 0) {
      matchType = "partial";
    }

    return {
      user: {
        id: row.id,
        name: row.name,
        bio: row.bio,
        location: row.location,
        availability: row.availability,
        avatarColor: row.avatar_color,
        trustScore: row.trust_score ?? 85,
        teachingStreak: row.teaching_streak ?? 0,
        planTier: row.plan_tier === "pro" ? "pro" : "free",
        verifiedBadge: row.verified_badge === 1,
        offers: sk.offers,
        wants: sk.wants,
      },
      matchType,
      matchScore: row.match_score,
      theyTeachMe,
      iTeachThem: candidateWantsMySkill,
      existingSwapStatus: null,
      existingSwapId: null,
    };
  });

  return {
    matches,
    total,
    limit,
    offset,
    hasMore: offset + matches.length < total,
  };
}
