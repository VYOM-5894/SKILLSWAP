# SkillSwap — Peer-to-Peer Skill Exchange Platform (India)

SkillSwap connects learners who want to trade skills reciprocally (for example, **Guitar ⇄ Python**) using 2-way mutual matching, a live swap board with dual-acceptance tracking, reciprocal credit escrow, an integrated assistant, and full admin governance.

## Key Features
- **2-Way Mutual Matching & Discovery (`/explore`)**: Prioritizes complementary skill pairs across Indian cities (IST) with unlimited user skills, category filters, and paginated SQL queries.
- **Live Swap Board & Track Record (`/requests`)**: Open request marketplace with attachment notes, persistent audit logs, and automatic removal from the live feed once accepted on both ends.
- **Reciprocal Credit Escrow & Accountability (`/swaps`)**: 20-credit reciprocal escrow locking (`10` credits for Pro), dual-verified session tracking, teaching streaks, penalty forfeiture, and probation cooldowns.
- **Freemium Revenue Model (`/pricing`, `/workshops`)**:
  - **Free Forever Core (`₹0`)**: 1-on-1 mutual swaps, unlimited skills, chat, escrow rewards, and merit-unlocked group workshops (`Trust >= 90` & `Streak >= 3`).
  - **SkillSwap Pro & Micro Credit Packs**: Verified Pro badge, discovery & board boost, lower escrow stakes, printable certificates, and institutional cohort lead capture.
- **SkillSwap AI Assistant**: Built-in floating chatbot answering general queries, suggesting live matches, uploading board requests, and generating study roadmaps.
- **Admin Command Portal (`/admin`)**: Performance matrix (`p95` latency, memory, SQLite size, GMV & revenue metrics), user/trust moderation, global site toggles, live board controls, and an interactive SQL console + JSON DB export.

## Tech Stack
- **Next.js 15** (App Router, TypeScript)
- **Tailwind CSS v4**
- **SQLite** via Node.js built-in `node:sqlite` (`DatabaseSync` in WAL mode)

## Getting Started

```bash
npm install
npm test
npm run build
npm run start
```

Or run in development mode:

```bash
npm run dev
```

On first boot, `data/skill-swap.db` is initialized and seeded automatically with Indian demo profiles and an administrator account (`admin@skillswap.in` / `Admin@2026`).
