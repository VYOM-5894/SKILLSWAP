import type { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./auth.ts";

export function slugifySkill(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface SeedSkillDef {
  name: string;
  category: string;
}

interface SeedUserSkill {
  skill: string;
  type: "offer" | "want";
  level: "Beginner" | "Intermediate" | "Advanced";
  notes: string;
}

interface SeedUserDef {
  name: string;
  email: string;
  bio: string;
  location: string;
  availability: string;
  avatarColor: string;
  skills: SeedUserSkill[];
}

const SEED_SKILLS: SeedSkillDef[] = [
  { name: "Guitar", category: "Music" },
  { name: "Music Theory", category: "Music" },
  { name: "Tabla", category: "Music" },
  { name: "Classical Dance", category: "Creative" },
  { name: "Python", category: "Programming" },
  { name: "Data Visualization", category: "Programming" },
  { name: "SQL", category: "Programming" },
  { name: "JavaScript", category: "Programming" },
  { name: "React", category: "Programming" },
  { name: "System Design", category: "Programming" },
  { name: "Spanish", category: "Languages" },
  { name: "Hindi Literature", category: "Languages" },
  { name: "Photography", category: "Creative" },
  { name: "Video Editing", category: "Creative" },
  { name: "Watercolor Painting", category: "Creative" },
  { name: "Illustration", category: "Creative" },
  { name: "Creative Writing", category: "Creative" },
  { name: "UI/UX Design", category: "Design" },
  { name: "Figma", category: "Design" },
  { name: "Sourdough Baking", category: "Culinary" },
  { name: "Filter Coffee Brewing", category: "Culinary" },
  { name: "Indian Street Food", category: "Culinary" },
  { name: "Italian Cooking", category: "Culinary" },
  { name: "Yoga", category: "Wellness" },
  { name: "Public Speaking", category: "Communication" },
  { name: "Digital Marketing", category: "Communication" },
  { name: "Chess Strategy", category: "Other" },
  { name: "Excel & Financial Modeling", category: "Other" },
];

const SEED_USERS: SeedUserDef[] = [
  {
    name: "Aarav Sharma",
    email: "aarav@skillswap.demo",
    bio: "Acoustic & fingerstyle guitarist from Bengaluru for 9 years. Looking to automate workflows and build data scripts with Python.",
    location: "Bengaluru (or Online)",
    availability: "Weeknights & Saturday mornings",
    avatarColor: "#C66B4E",
    skills: [
      {
        skill: "Guitar",
        type: "offer",
        level: "Advanced",
        notes: "Chords, fingerpicking, Bollywood & indie acoustics, rhythm fundamentals.",
      },
      {
        skill: "Music Theory",
        type: "offer",
        level: "Intermediate",
        notes: "Scales, chord progressions, and ear training made practical.",
      },
      {
        skill: "Tabla",
        type: "offer",
        level: "Intermediate",
        notes: "Basic taals and rhythm coordination for beginners.",
      },
      {
        skill: "Python",
        type: "want",
        level: "Beginner",
        notes: "Starting from scratch—automation scripts and data basics.",
      },
      {
        skill: "Spanish",
        type: "want",
        level: "Beginner",
        notes: "Conversational travel Spanish.",
      },
    ],
  },
  {
    name: "Ananya Iyer",
    email: "ananya@skillswap.demo",
    bio: "Data engineer in Chennai who writes Python daily. Always wanted to play acoustic guitar with live guidance.",
    location: "Chennai (Online)",
    availability: "Tue/Thu evenings & Sundays",
    avatarColor: "#2E6F5E",
    skills: [
      {
        skill: "Python",
        type: "offer",
        level: "Advanced",
        notes: "Clean Python, APIs, pandas, and hands-on mini projects.",
      },
      {
        skill: "Data Visualization",
        type: "offer",
        level: "Intermediate",
        notes: "Charts, dashboards, and visual storytelling.",
      },
      {
        skill: "SQL",
        type: "offer",
        level: "Advanced",
        notes: "Joins, window functions, and query tuning.",
      },
      {
        skill: "Guitar",
        type: "want",
        level: "Beginner",
        notes: "Complete beginner—open chords and strumming patterns.",
      },
      {
        skill: "Sourdough Baking",
        type: "want",
        level: "Beginner",
        notes: "Starter care and crusty loaf shaping.",
      },
    ],
  },
  {
    name: "Rohan Deshmukh",
    email: "rohan@skillswap.demo",
    bio: "Travel photographer & filmmaker in Pune. Happy to trade conversational Spanish or photo/video coaching.",
    location: "Pune (or Online)",
    availability: "Flexible IST evenings",
    avatarColor: "#8C6239",
    skills: [
      {
        skill: "Spanish",
        type: "offer",
        level: "Advanced",
        notes: "Natural daily conversation practice and pronunciation.",
      },
      {
        skill: "Photography",
        type: "offer",
        level: "Intermediate",
        notes: "Natural light portraits, framing, and Lightroom edits.",
      },
      {
        skill: "Video Editing",
        type: "offer",
        level: "Intermediate",
        notes: "Story pacing, color grading, and crisp reels.",
      },
      {
        skill: "Guitar",
        type: "want",
        level: "Intermediate",
        notes: "Want to move from open chords into barre chords.",
      },
      {
        skill: "UI/UX Design",
        type: "want",
        level: "Beginner",
        notes: "Portfolio website layout principles.",
      },
    ],
  },
  {
    name: "Diya Patel",
    email: "diya@skillswap.demo",
    bio: "Product designer in Ahmedabad crafting warm minimalist interfaces. Looking to learn Python scripting and stage confidence.",
    location: "Ahmedabad (Online)",
    availability: "Weekdays after 7 PM IST",
    avatarColor: "#6D5A72",
    skills: [
      {
        skill: "UI/UX Design",
        type: "offer",
        level: "Advanced",
        notes: "Design systems, visual hierarchy, wireframing, and critique.",
      },
      {
        skill: "Figma",
        type: "offer",
        level: "Advanced",
        notes: "Auto-layout, component variants, and prototyping.",
      },
      {
        skill: "Illustration",
        type: "offer",
        level: "Intermediate",
        notes: "Editorial vector art and warm color palettes.",
      },
      {
        skill: "Python",
        type: "want",
        level: "Intermediate",
        notes: "Automating design ops and quick CLI helpers.",
      },
      {
        skill: "Public Speaking",
        type: "want",
        level: "Intermediate",
        notes: "Presenting design rationale clearly to stakeholders.",
      },
    ],
  },
  {
    name: "Kabir Malhotra",
    email: "kabir@skillswap.demo",
    bio: "Artisan baker and South Indian filter coffee enthusiast in Delhi NCR. Ready to trade culinary craft for photography or JS.",
    location: "New Delhi (or Online)",
    availability: "Afternoons & Weekends",
    avatarColor: "#B07D4F",
    skills: [
      {
        skill: "Sourdough Baking",
        type: "offer",
        level: "Advanced",
        notes: "Hydration ratios, fermentation timing, and scoring.",
      },
      {
        skill: "Filter Coffee Brewing",
        type: "offer",
        level: "Advanced",
        notes: "Roast ratios, decoction brewing, and tasting notes.",
      },
      {
        skill: "Indian Street Food",
        type: "offer",
        level: "Intermediate",
        notes: "Chaat chutneys, masala blends, and home-style pav bhaji.",
      },
      {
        skill: "Photography",
        type: "want",
        level: "Beginner",
        notes: "Food & coffee flat-lay lighting.",
      },
      {
        skill: "JavaScript",
        type: "want",
        level: "Beginner",
        notes: "Building interactive baking ratio calculators.",
      },
    ],
  },
  {
    name: "Meera Nair",
    email: "meera@skillswap.demo",
    bio: "Bharatanatyam artist & weekend watercolorist in Kochi. Seeking Italian pasta craft and conversational Spanish.",
    location: "Kochi (Online)",
    availability: "Mornings & Sundays",
    avatarColor: "#A65353",
    skills: [
      {
        skill: "Classical Dance",
        type: "offer",
        level: "Advanced",
        notes: "Rhythm, posture, and expressive storytelling.",
      },
      {
        skill: "Watercolor Painting",
        type: "offer",
        level: "Intermediate",
        notes: "Wet-on-wet washes and botanical sketches.",
      },
      {
        skill: "Yoga",
        type: "offer",
        level: "Intermediate",
        notes: "Breathwork and gentle flexibility flows.",
      },
      {
        skill: "Italian Cooking",
        type: "want",
        level: "Beginner",
        notes: "Handmade pasta and classic tomato sauces.",
      },
      {
        skill: "Spanish",
        type: "want",
        level: "Intermediate",
        notes: "Listening fluency and idioms.",
      },
    ],
  },
  {
    name: "Vikram Reddy",
    email: "vikram@skillswap.demo",
    bio: "Frontend architect in Hyderabad building scalable React apps. Want to understand chord theory for music production.",
    location: "Hyderabad (Online)",
    availability: "Wednesday evenings & Weekends",
    avatarColor: "#3D6A80",
    skills: [
      {
        skill: "JavaScript",
        type: "offer",
        level: "Advanced",
        notes: "Modern JS, async patterns, and debugging.",
      },
      {
        skill: "React",
        type: "offer",
        level: "Advanced",
        notes: "Hooks, state architecture, and Next.js.",
      },
      {
        skill: "System Design",
        type: "offer",
        level: "Intermediate",
        notes: "API scaling, caching, and pragmatic trade-offs.",
      },
      {
        skill: "Music Theory",
        type: "want",
        level: "Beginner",
        notes: "Chord voicings and rhythm structure.",
      },
      {
        skill: "Public Speaking",
        type: "want",
        level: "Intermediate",
        notes: "Tech meetup lightning talks.",
      },
    ],
  },
  {
    name: "Sneha Kulkarni",
    email: "sneha@skillswap.demo",
    bio: "Certified yoga teacher & debate coach in Mumbai. Excited to learn watercolor painting and data storytelling.",
    location: "Mumbai (Online)",
    availability: "Mornings & Tue/Thu",
    avatarColor: "#547A5E",
    skills: [
      {
        skill: "Yoga",
        type: "offer",
        level: "Advanced",
        notes: "Mobility, mindfulness, and desk-worker recovery flows.",
      },
      {
        skill: "Public Speaking",
        type: "offer",
        level: "Advanced",
        notes: "Story structure, pacing, and vocal presence.",
      },
      {
        skill: "Hindi Literature",
        type: "offer",
        level: "Advanced",
        notes: "Poetry appreciation and expressive Hindi writing.",
      },
      {
        skill: "Watercolor Painting",
        type: "want",
        level: "Beginner",
        notes: "Relaxing coastal landscape washes.",
      },
      {
        skill: "Data Visualization",
        type: "want",
        level: "Beginner",
        notes: "Turning survey results into clean charts.",
      },
    ],
  },
  {
    name: "Arjun Verma",
    email: "arjun@skillswap.demo",
    bio: "Financial analyst & FIDE-rated club chess player in Jaipur. Looking to pick up photography and acoustic guitar.",
    location: "Jaipur (or Online)",
    availability: "Weekends & Friday nights",
    avatarColor: "#7A5C43",
    skills: [
      {
        skill: "Chess Strategy",
        type: "offer",
        level: "Advanced",
        notes: "Opening principles, tactics, and endgame calculation.",
      },
      {
        skill: "Excel & Financial Modeling",
        type: "offer",
        level: "Advanced",
        notes: "Formulas, pivot tables, and valuation sheets.",
      },
      {
        skill: "Python",
        type: "offer",
        level: "Intermediate",
        notes: "Automating financial spreadsheets with pandas.",
      },
      {
        skill: "Photography",
        type: "want",
        level: "Beginner",
        notes: "Street photography and camera exposure basics.",
      },
      {
        skill: "Guitar",
        type: "want",
        level: "Beginner",
        notes: "First chords and rhythm strumming.",
      },
    ],
  },
  {
    name: "Ishita Banerjee",
    email: "ishita@skillswap.demo",
    bio: "Brand strategist & home chef in Kolkata. Love teaching Italian cooking and copywriting in exchange for React or Yoga.",
    location: "Kolkata (Online)",
    availability: "Tuesday & Saturday evenings",
    avatarColor: "#9E5A63",
    skills: [
      {
        skill: "Italian Cooking",
        type: "offer",
        level: "Advanced",
        notes: "Fresh handmade pasta, pesto, and classic risotto.",
      },
      {
        skill: "Digital Marketing",
        type: "offer",
        level: "Advanced",
        notes: "Content strategy, positioning, and growth loops.",
      },
      {
        skill: "Creative Writing",
        type: "offer",
        level: "Intermediate",
        notes: "Short stories, brand voice, and editing.",
      },
      {
        skill: "React",
        type: "want",
        level: "Beginner",
        notes: "Building my own interactive portfolio site.",
      },
      {
        skill: "Yoga",
        type: "want",
        level: "Beginner",
        notes: "Morning posture and breathing routine.",
      },
    ],
  },
];

export function seedIfEmpty(db: DatabaseSync): void {
  const row = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
  if (row.count > 0) {
    const hasOldSeed = db
      .prepare("SELECT id FROM users WHERE email = 'alex@skillswap.demo'")
      .get() as { id: number } | undefined;
    const hasIndianSeed = db
      .prepare("SELECT id FROM users WHERE email = 'aarav@skillswap.demo'")
      .get() as { id: number } | undefined;

    if (!hasOldSeed || hasIndianSeed) {
      seedBoardRequestsIfEmpty(db);
      seedAccountabilityIfEmpty(db);
      seedAdminAndSettingsIfMissing(db);
      seedMonetizationIfEmpty(db);
      return;
    }

    // Upgrade legacy seed database to the Indian community seed dataset
    db.exec(`
      DELETE FROM messages;
      DELETE FROM swap_requests;
      DELETE FROM user_skills;
      DELETE FROM users;
      DELETE FROM skills;
    `);
  }

  const insertSkill = db.prepare(
    "INSERT OR IGNORE INTO skills (name, slug, category) VALUES (?, ?, ?)"
  );
  for (const s of SEED_SKILLS) {
    insertSkill.run(s.name, slugifySkill(s.name), s.category);
  }

  const getSkillId = db.prepare("SELECT id FROM skills WHERE slug = ?");
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, bio, location, availability, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertUserSkill = db.prepare(`
    INSERT INTO user_skills (user_id, skill_id, type, level, notes)
    VALUES (?, ?, ?, ?, ?)
  `);

  const demoPasswordHash = hashPassword("demo1234");
  const userIdByEmail = new Map<string, number>();

  for (const u of SEED_USERS) {
    const res = insertUser.run(
      u.name,
      u.email,
      demoPasswordHash,
      u.bio,
      u.location,
      u.availability,
      u.avatarColor
    );
    const userId = Number(res.lastInsertRowid);
    userIdByEmail.set(u.email, userId);

    for (const sk of u.skills) {
      const skillRow = getSkillId.get(slugifySkill(sk.skill)) as { id: number } | undefined;
      if (skillRow) {
        insertUserSkill.run(userId, skillRow.id, sk.type, sk.level, sk.notes);
      }
    }
  }

  // Seed 1 pending incoming request & 1 active swap for Aarav so /swaps feels alive
  // while leaving Ananya Iyer (Python <-> Guitar) fresh for Aarav to propose!
  const aaravId = userIdByEmail.get("aarav@skillswap.demo");
  const rohanId = userIdByEmail.get("rohan@skillswap.demo");
  const vikramId = userIdByEmail.get("vikram@skillswap.demo");

  const guitarId = (getSkillId.get("guitar") as { id: number }).id;
  const spanishId = (getSkillId.get("spanish") as { id: number }).id;
  const musicTheoryId = (getSkillId.get("music-theory") as { id: number }).id;
  const jsId = (getSkillId.get("javascript") as { id: number }).id;

  const insertSwap = db.prepare(`
    INSERT INTO swap_requests (sender_id, receiver_id, offered_skill_id, requested_skill_id, message, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  if (aaravId && rohanId) {
    const r1 = insertSwap.run(
      rohanId,
      aaravId,
      spanishId,
      guitarId,
      "Hey Aarav! Saw you want conversational Spanish. I'd love to trade weekly Spanish chats from Pune for tips on transitioning to barre chords!",
      "pending"
    );
    const swap1Id = Number(r1.lastInsertRowid);
    db.prepare(
      "INSERT INTO messages (swap_request_id, sender_id, body) VALUES (?, ?, ?)"
    ).run(
      swap1Id,
      rohanId,
      "Namaste Aarav—looking forward to swapping Spanish conversation for guitar coaching!"
    );
  }

  if (aaravId && vikramId) {
    const r2 = insertSwap.run(
      vikramId,
      aaravId,
      jsId,
      musicTheoryId,
      "Would love to trade modern JavaScript mentoring for chord voicings & music theory basics!",
      "accepted"
    );
    const swap2Id = Number(r2.lastInsertRowid);
    const insertMsg = db.prepare(
      "INSERT INTO messages (swap_request_id, sender_id, body) VALUES (?, ?, ?)"
    );
    insertMsg.run(
      swap2Id,
      vikramId,
      "Thanks for accepting, Aarav! Does Wednesday at 8 PM IST work for our first 45-min split session?"
    );
    insertMsg.run(
      swap2Id,
      aaravId,
      "Wednesday at 8 PM IST works great! Let's start with 25 mins of music theory and 25 mins of JS."
    );
  }

  seedBoardRequestsIfEmpty(db);
  seedAccountabilityIfEmpty(db);
  seedAdminAndSettingsIfMissing(db);
  seedMonetizationIfEmpty(db);
}

function seedAdminAndSettingsIfMissing(db: DatabaseSync): void {
  const adminEmail = "admin@skillswap.in";
  const existingAdmin = db
    .prepare("SELECT id, role FROM users WHERE email = ?")
    .get(adminEmail) as { id: number; role: string } | undefined;

  if (!existingAdmin) {
    const adminHash = hashPassword("Admin@2026");
    db.prepare(
      `INSERT INTO users (name, email, password_hash, role, bio, location, availability, avatar_color, trust_score, skill_credits, teaching_streak, plan_tier, verified_badge)
       VALUES (?, ?, ?, 'admin', ?, ?, ?, ?, 100, 500, 10, 'pro', 1)`
    ).run(
      "Platform Admin",
      adminEmail,
      adminHash,
      "SkillSwap Platform Administrator & Trust Moderator.",
      "Bengaluru HQ (Online)",
      "24/7 Operations (IST)",
      "#111113"
    );
  } else if (existingAdmin.role !== "admin") {
    db.prepare("UPDATE users SET role = 'admin', plan_tier = 'pro', verified_badge = 1 WHERE id = ?").run(existingAdmin.id);
  }

  const defaults: Array<[string, string]> = [
    ["announcement_banner", ""],
    ["maintenance_mode", "off"],
    ["allow_registrations", "true"],
    ["escrow_stake_credits", "20"],
    ["completion_bonus_credits", "15"],
    ["pro_monthly_inr", "149"],
    ["pro_yearly_inr", "1199"],
    ["workshop_fee_percent", "15"],
    ["workshop_min_trust", "90"],
    ["workshop_min_streak", "3"],
    ["free_board_post_limit", "3"],
  ];
  const insSetting = db.prepare(
    "INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)"
  );
  for (const [k, v] of defaults) {
    insSetting.run(k, v);
  }
}

function seedMonetizationIfEmpty(db: DatabaseSync): void {
  // Give Diya Patel an active Pro showcase account so Pro perks appear realistically in Discover
  db.prepare(
    `UPDATE users
     SET plan_tier = 'pro',
         verified_badge = 1,
         plan_expires_at = datetime('now', '+30 days')
     WHERE email = 'diya@skillswap.demo' AND plan_tier = 'free'`
  ).run();

  const wCount = db.prepare("SELECT COUNT(*) as c FROM workshops").get() as { c: number };
  if (wCount.c === 0) {
    const getUser = db.prepare("SELECT id FROM users WHERE email = ?");
    const ananya = getUser.get("ananya@skillswap.demo") as { id: number } | undefined;
    const diya = getUser.get("diya@skillswap.demo") as { id: number } | undefined;
    const aarav = getUser.get("aarav@skillswap.demo") as { id: number } | undefined;

    const insW = db.prepare(`
      INSERT INTO workshops (host_id, title, skill_name, category, city, scheduled_for, duration_mins, price_inr, max_seats, seats_booked, description, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
    `);

    if (ananya) {
      insW.run(
        ananya.id,
        "Python Automation & Clean Pandas Pipelines in 90 Mins",
        "Python",
        "Programming",
        "Chennai (Online · IST)",
        "Saturday, 5:00 PM IST",
        90,
        299,
        15,
        6,
        "Hands-on weekend sprint converting messy CSVs into automated scripts. Small peer cohort (1-on-1 swaps remain 100% free)."
      );
    }
    if (diya) {
      insW.run(
        diya.id,
        "Minimalist Design Systems & Figma Auto-Layout Clinic",
        "UI/UX Design",
        "Design",
        "Ahmedabad (Online · IST)",
        "Sunday, 11:00 AM IST",
        75,
        349,
        12,
        5,
        "Build scalable spacing tokens, typography scales, and interactive prototypes together in Figma."
      );
    }
    if (aarav) {
      insW.run(
        aarav.id,
        "Acoustic Fingerstyle & Bollywood Chord Voicings",
        "Guitar",
        "Music",
        "Bengaluru (Online · IST)",
        "Sunday, 6:30 PM IST",
        60,
        249,
        10,
        4,
        "Live interactive guitar jam breaking down warm voicings, rhythm pocket, and fingerpicking patterns."
      );
    }
  }

  const cCount = db.prepare("SELECT COUNT(*) as c FROM cohort_inquiries").get() as { c: number };
  if (cCount.c === 0) {
    db.prepare(
      `INSERT INTO cohort_inquiries (org_name, contact_name, contact_email, org_type, seat_count, goals, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "NIT Surathkal Coding & Music Guild",
      "Rohan Deshmukh",
      "rohan.guild@nitk.edu.in",
      "college",
      180,
      "Cross-department peer upskilling: Python, DSA, UI/UX & Public Speaking cohorts.",
      "contacted"
    );
    db.prepare(
      `INSERT INTO cohort_inquiries (org_name, contact_name, contact_email, org_type, seat_count, goals, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "Indiranagar Product Collective",
      "Sneha Iyer",
      "sneha@indiranagarlabs.in",
      "company",
      60,
      "Quarterly Design <-> Engineering internal peer swaps with verified session tracking.",
      "new"
    );
  }
}

function seedAccountabilityIfEmpty(db: DatabaseSync): void {
  const sessCount = db
    .prepare("SELECT COUNT(*) as count FROM swap_sessions")
    .get() as { count: number };
  if (sessCount.count > 0) return;

  const activeSwap = db
    .prepare("SELECT id, sender_id, receiver_id FROM swap_requests WHERE status = 'accepted' LIMIT 1")
    .get() as { id: number; sender_id: number; receiver_id: number } | undefined;

  if (!activeSwap) return;

  // Give seeded Indian profiles initial willingness streaks & trust scores
  db.prepare(
    "UPDATE users SET trust_score = 92, skill_credits = 120, teaching_streak = 2 WHERE email = 'aarav@skillswap.demo'"
  ).run();
  db.prepare(
    "UPDATE users SET trust_score = 95, skill_credits = 135, teaching_streak = 3 WHERE email = 'ananya@skillswap.demo'"
  ).run();
  db.prepare(
    "UPDATE users SET trust_score = 90, skill_credits = 115, teaching_streak = 1 WHERE email = 'vikram@skillswap.demo'"
  ).run();

  db.prepare(
    `INSERT OR IGNORE INTO swap_escrow (swap_request_id, stake_per_user, user_a_id, user_b_id, status)
     VALUES (?, 20, ?, ?, 'locked')`
  ).run(activeSwap.id, activeSwap.sender_id, activeSwap.receiver_id);

  db.prepare(
    `INSERT INTO swap_sessions
      (swap_request_id, teacher_id, learner_id, topic, scheduled_for, duration_mins, teacher_confirmed, learner_confirmed, status, created_by, verified_at)
     VALUES (?, ?, ?, 'Async JS & Promises Foundations', 'Completed Session #1', 45, 1, 1, 'verified', ?, CURRENT_TIMESTAMP)`
  ).run(activeSwap.id, activeSwap.sender_id, activeSwap.receiver_id, activeSwap.sender_id);

  db.prepare(
    `INSERT INTO swap_sessions
      (swap_request_id, teacher_id, learner_id, topic, scheduled_for, duration_mins, teacher_confirmed, learner_confirmed, status, created_by)
     VALUES (?, ?, ?, 'Chord Voicings & Rhythm Theory (Reciprocal Turn)', 'Wednesday 8:00 PM IST', 45, 0, 0, 'scheduled', ?)`
  ).run(activeSwap.id, activeSwap.receiver_id, activeSwap.sender_id, activeSwap.receiver_id);
}

function seedBoardRequestsIfEmpty(db: DatabaseSync): void {
  const boardCount = db
    .prepare("SELECT COUNT(*) as count FROM swap_board_requests")
    .get() as { count: number };
  if (boardCount.count > 0) return;

  const getUser = db.prepare("SELECT id, name FROM users WHERE email = ?");
  const ananya = getUser.get("ananya@skillswap.demo") as { id: number; name: string } | undefined;
  const kabir = getUser.get("kabir@skillswap.demo") as { id: number; name: string } | undefined;
  const diya = getUser.get("diya@skillswap.demo") as { id: number; name: string } | undefined;

  const insBoard = db.prepare(`
    INSERT INTO swap_board_requests
      (creator_id, offer_skill_name, want_skill_name, level, city, availability, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open')
  `);
  const insEvent = db.prepare(`
    INSERT INTO request_track_events (board_request_id, actor_id, actor_name, event_type, detail)
    VALUES (?, ?, ?, 'uploaded', ?)
  `);

  const entries = [
    {
      u: ananya,
      offer: "Python",
      want: "Guitar",
      level: "Advanced",
      city: "Chennai (Online)",
      avail: "Tue/Thu evenings & Sundays (IST)",
      notes: "Happy to teach Python automation & pandas in return for beginner acoustic guitar coaching.",
    },
    {
      u: kabir,
      offer: "Sourdough Baking",
      want: "Photography",
      level: "Advanced",
      city: "New Delhi (or Online)",
      avail: "Afternoons & Weekends (IST)",
      notes: "Will walk you through hydration & fermentation step-by-step in trade for food flat-lay photography.",
    },
    {
      u: diya,
      offer: "UI/UX Design",
      want: "Public Speaking",
      level: "Advanced",
      city: "Ahmedabad (Online)",
      avail: "Weekdays after 7 PM IST",
      notes: "Offering Figma design-system critiques in exchange for presentation confidence coaching.",
    },
  ];

  for (const e of entries) {
    if (!e.u) continue;
    const res = insBoard.run(e.u.id, e.offer, e.want, e.level, e.city, e.avail, e.notes);
    const reqId = Number(res.lastInsertRowid);
    insEvent.run(
      reqId,
      e.u.id,
      e.u.name,
      `Uploaded request to Live Dashboard (${e.offer} ⇄ ${e.want})`
    );
  }
}
