import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedIfEmpty } from "./seed.ts";

const globalForDb = globalThis as typeof globalThis & {
  __skillswapDb?: DatabaseSync;
  __skillswapDbPath?: string;
};

function resolveDbPath(): string {
  if (process.env.SKILLSWAP_DB_PATH) {
    return process.env.SKILLSWAP_DB_PATH;
  }
  return path.join(process.cwd(), "data", "skill-swap.db");
}

function ensureColumn(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string
): void {
  const cols = db
    .prepare(`PRAGMA table_info(${table})`)
    .all() as unknown as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA synchronous = NORMAL;
    PRAGMA cache_size = -20000;
    PRAGMA temp_store = MEMORY;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      bio TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT 'Online',
      availability TEXT NOT NULL DEFAULT 'Flexible',
      avatar_color TEXT NOT NULL DEFAULT '#C66B4E',
      trust_score INTEGER NOT NULL DEFAULT 85,
      skill_credits INTEGER NOT NULL DEFAULT 100,
      teaching_streak INTEGER NOT NULL DEFAULT 0,
      defaults_count INTEGER NOT NULL DEFAULT 0,
      restricted_until TEXT,
      plan_tier TEXT NOT NULL DEFAULT 'free',
      plan_expires_at TEXT,
      verified_badge INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL DEFAULT 'Other'
    );

    CREATE TABLE IF NOT EXISTS user_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('offer', 'want')),
      level TEXT NOT NULL CHECK(level IN ('Beginner', 'Intermediate', 'Advanced')) DEFAULT 'Intermediate',
      notes TEXT NOT NULL DEFAULT '',
      UNIQUE(user_id, skill_id, type)
    );

    CREATE TABLE IF NOT EXISTS swap_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      offered_skill_id INTEGER NOT NULL REFERENCES skills(id),
      requested_skill_id INTEGER NOT NULL REFERENCES skills(id),
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('pending', 'accepted', 'declined', 'completed', 'cancelled')) DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      swap_request_id INTEGER NOT NULL REFERENCES swap_requests(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS swap_board_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      offer_skill_name TEXT NOT NULL,
      want_skill_name TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'Intermediate',
      city TEXT NOT NULL DEFAULT 'Online (All India · IST)',
      availability TEXT NOT NULL DEFAULT 'Flexible (IST)',
      notes TEXT NOT NULL DEFAULT '',
      attachment_name TEXT NOT NULL DEFAULT '',
      attachment_note TEXT NOT NULL DEFAULT '',
      responder_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      responder_note TEXT NOT NULL DEFAULT '',
      creator_accepted INTEGER NOT NULL DEFAULT 0,
      responder_accepted INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('open', 'awaiting_creator', 'matched', 'withdrawn')) DEFAULT 'open',
      linked_swap_id INTEGER REFERENCES swap_requests(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      removed_from_live_at TEXT
    );

    CREATE TABLE IF NOT EXISTS request_track_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      board_request_id INTEGER NOT NULL REFERENCES swap_board_requests(id) ON DELETE CASCADE,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      event_type TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS swap_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      swap_request_id INTEGER NOT NULL REFERENCES swap_requests(id) ON DELETE CASCADE,
      teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      topic TEXT NOT NULL,
      scheduled_for TEXT NOT NULL,
      duration_mins INTEGER NOT NULL DEFAULT 45,
      teacher_confirmed INTEGER NOT NULL DEFAULT 0,
      learner_confirmed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('scheduled', 'verified', 'missed')) DEFAULT 'scheduled',
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      verified_at TEXT
    );

    CREATE TABLE IF NOT EXISTS swap_escrow (
      swap_request_id INTEGER PRIMARY KEY REFERENCES swap_requests(id) ON DELETE CASCADE,
      stake_per_user INTEGER NOT NULL DEFAULT 20,
      user_a_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_b_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK(status IN ('locked', 'released', 'forfeited_to_a', 'forfeited_to_b')) DEFAULT 'locked',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      settled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS accountability_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      swap_request_id INTEGER REFERENCES swap_requests(id) ON DELETE SET NULL,
      event_type TEXT NOT NULL,
      credit_delta INTEGER NOT NULL DEFAULT 0,
      trust_delta INTEGER NOT NULL DEFAULT 0,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS payment_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_ref TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_type TEXT NOT NULL CHECK(item_type IN ('pro_monthly', 'pro_yearly', 'credit_pack', 'workshop_seat')),
      item_ref_id INTEGER,
      item_label TEXT NOT NULL DEFAULT '',
      amount_inr INTEGER NOT NULL,
      platform_fee_inr INTEGER NOT NULL,
      creator_payout_inr INTEGER NOT NULL DEFAULT 0,
      credits_granted INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'upi',
      status TEXT NOT NULL CHECK(status IN ('created', 'paid', 'failed')) DEFAULT 'created',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      paid_at TEXT
    );

    CREATE TABLE IF NOT EXISTS workshops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      host_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      skill_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Other',
      city TEXT NOT NULL DEFAULT 'Online (All India · IST)',
      scheduled_for TEXT NOT NULL,
      duration_mins INTEGER NOT NULL DEFAULT 60,
      price_inr INTEGER NOT NULL,
      max_seats INTEGER NOT NULL DEFAULT 12,
      seats_booked INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('open', 'completed', 'cancelled')) DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workshop_enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workshop_id INTEGER NOT NULL REFERENCES workshops(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_id INTEGER REFERENCES payment_orders(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(workshop_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS cohort_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      org_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      org_type TEXT NOT NULL CHECK(org_type IN ('college', 'company', 'bootcamp')) DEFAULT 'college',
      seat_count INTEGER NOT NULL DEFAULT 50,
      goals TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('new', 'contacted', 'active')) DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_user_skills_user ON user_skills(user_id);
    CREATE INDEX IF NOT EXISTS idx_user_skills_skill ON user_skills(skill_id);
    CREATE INDEX IF NOT EXISTS idx_user_skills_type_skill_user ON user_skills(type, skill_id, user_id);
    CREATE INDEX IF NOT EXISTS idx_users_location ON users(location);
    CREATE INDEX IF NOT EXISTS idx_skills_category ON skills(category);
    CREATE INDEX IF NOT EXISTS idx_swap_participants ON swap_requests(sender_id, receiver_id);
    CREATE INDEX IF NOT EXISTS idx_swap_requests_status ON swap_requests(status, updated_at);
    CREATE INDEX IF NOT EXISTS idx_messages_swap ON messages(swap_request_id);
    CREATE INDEX IF NOT EXISTS idx_board_status_updated ON swap_board_requests(status, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_board_creator ON swap_board_requests(creator_id, status);
    CREATE INDEX IF NOT EXISTS idx_track_events_req ON request_track_events(board_request_id, id ASC);
    CREATE INDEX IF NOT EXISTS idx_swap_sessions_swap ON swap_sessions(swap_request_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_accountability_user ON accountability_logs(user_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders(user_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_payment_orders_status ON payment_orders(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_workshops_status ON workshops(status, id DESC);
  `);

  // Safe migrations for existing databases created before accountability/admin/revenue columns
  ensureColumn(db, "users", "role", "TEXT NOT NULL DEFAULT 'user'");
  ensureColumn(db, "users", "trust_score", "INTEGER NOT NULL DEFAULT 85");
  ensureColumn(db, "users", "skill_credits", "INTEGER NOT NULL DEFAULT 100");
  ensureColumn(db, "users", "teaching_streak", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "users", "defaults_count", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "users", "restricted_until", "TEXT");
  ensureColumn(db, "users", "plan_tier", "TEXT NOT NULL DEFAULT 'free'");
  ensureColumn(db, "users", "plan_expires_at", "TEXT");
  ensureColumn(db, "users", "verified_badge", "INTEGER NOT NULL DEFAULT 0");
}

export function getDb(): DatabaseSync {
  const dbPath = resolveDbPath();
  if (globalForDb.__skillswapDb && globalForDb.__skillswapDbPath === dbPath) {
    return globalForDb.__skillswapDb;
  }

  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  initSchema(db);
  seedIfEmpty(db);

  globalForDb.__skillswapDb = db;
  globalForDb.__skillswapDbPath = dbPath;
  return db;
}

export function closeDbForTests(): void {
  if (globalForDb.__skillswapDb) {
    globalForDb.__skillswapDb.close();
    globalForDb.__skillswapDb = undefined;
    globalForDb.__skillswapDbPath = undefined;
  }
}
