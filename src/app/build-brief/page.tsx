import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Code2,
  Database,
  FileText,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BriefTabs } from "@/components/BriefTabs";
import { ArchitectureInspector } from "@/components/InteractiveWidgets";
import { Tilt3DCard } from "@/components/Tilt3DCard";

const STACK_ITEMS = [
  {
    icon: Layers,
    label: "Frontend & Interactive UI",
    value: "Next.js 15 App Router + React 19 + Interactive Canvas + Tailwind CSS v4",
    detail: "Obsidian & Ivory editorial UI with interactive magnetic constellation & simulators.",
  },
  {
    icon: Database,
    label: "Database & Persistence",
    value: "SQLite via built-in Node.js node:sqlite (DatabaseSync)",
    detail: "WAL-mode relational persistence auto-seeded with 10 Indian community profiles.",
  },
  {
    icon: ShieldCheck,
    label: "Production Auth & Hardening",
    value: "scrypt Hashing + Expiring HMAC Cookies + Rate Limiting",
    detail: "Password strength rules, security headers, password rotation, and /api/health.",
  },
  {
    icon: Code2,
    label: "Matching & Swap Engine",
    value: "Two-Way Overlap Scorer + State-Guarded Swap & Live Chat",
    detail: "Ranks mutual matches + Indian city proximity; auto-polling 1-on-1 IST chat.",
  },
];

const SCHEMA_TABLES = [
  {
    name: "users",
    cols: "id, name, email, password_hash, bio, location, availability, avatar_color",
    purpose: "Stores verified member accounts, Indian city, and IST availability.",
  },
  {
    name: "skills",
    cols: "id, name, slug (unique), category",
    purpose: "Normalized skill catalog enabling exact slug matching.",
  },
  {
    name: "user_skills",
    cols: "id, user_id, skill_id, type ('offer'|'want'), level, notes",
    purpose: "Supports unlimited offered & wanted skills per user.",
  },
  {
    name: "swap_requests",
    cols: "id, sender_id, receiver_id, offered_skill_id, requested_skill_id, status",
    purpose: "Tracks formal skill trade proposals and lifecycle transitions.",
  },
  {
    name: "messages",
    cols: "id, swap_request_id, sender_id, body, created_at",
    purpose: "Powers live 1-on-1 IST coordination chat for each swap.",
  },
];

export default function BuildBriefPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <BriefTabs />

      <div className="mb-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2EFE9] border border-[#DFD9CE] px-3 py-1 text-xs font-semibold text-[#111113]">
            <FileText className="h-3.5 w-3.5" />
            STEP 03 · BUILD BRIEF
          </span>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            SkillSwap Product &amp; Engineering Build Brief
          </h1>
          <p className="text-base text-[#5C5B57] leading-relaxed">
            Complete technical specification, user journeys, production security model,
            and 3-tier architecture powering SkillSwap India.
          </p>
        </div>
        <div className="lg:col-span-5">
          <ArchitectureInspector />
        </div>
      </div>

      {/* Executive Summary */}
      <Tilt3DCard className="p-6 sm:p-8 mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-3xl text-[#111113]">
            1. Executive Summary &amp; Goal
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF6F2] border border-[#C6E0D5] px-3 py-1 text-xs font-semibold text-[#1E6B52]">
            <Sparkles className="h-3.5 w-3.5" />
            Production Build · Live
          </span>
        </div>
        <p className="text-sm text-[#5C5B57] leading-relaxed">
          <strong>Objective:</strong> Build a peer-to-peer skill exchange platform for India
          where any person possessing a skill (e.g., <em>Guitar</em>) and seeking another
          (e.g., <em>Python</em>) can immediately discover reciprocal partners, propose a
          skill trade, and connect 1-on-1 in IST without fees.
        </p>
      </Tilt3DCard>

      {/* Core User Flow */}
      <div className="surface-3d rounded-3xl p-6 sm:p-7 mb-8">
        <h2 className="font-display text-3xl text-[#111113] mb-4">
          2. Core End-to-End User Flow
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {[
            {
              step: "01 · Quick Match",
              desc: "Try the hero matcher (Guitar ⇄ Python) or register with unlimited Offers & Wants.",
            },
            {
              step: "02 · Ranked Discovery",
              desc: "Filter /explore by Indian city, category, and 2-Way Mutual Match status.",
            },
            {
              step: "03 · Propose Swap",
              desc: "Send a pre-filled trade request directly from any peer's card.",
            },
            {
              step: "04 · Connect & Chat",
              desc: "Accept/decline in /swaps, coordinate IST slots in live chat, and complete.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl bg-[#F7F5F0] border border-[#E5E1D8] p-4"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E6B52] mb-1.5">
                {item.step}
              </p>
              <p className="text-xs text-[#5C5B57] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tech Stack */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-8">
        {STACK_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Tilt3DCard key={item.label} className="p-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-9 w-9 rounded-xl bg-[#F2EFE9] text-[#111113] flex items-center justify-center">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                  {item.label}
                </p>
              </div>
              <p className="font-semibold text-sm text-[#111113] mb-1.5">
                {item.value}
              </p>
              <p className="text-xs text-[#5C5B57] leading-relaxed">{item.detail}</p>
            </Tilt3DCard>
          );
        })}
      </div>

      {/* Data Model */}
      <div className="surface-3d rounded-3xl p-6 sm:p-7 mb-10">
        <h2 className="font-display text-3xl text-[#111113] mb-4">
          3. Relational Data Model (SQLite)
        </h2>
        <div className="space-y-2.5">
          {SCHEMA_TABLES.map((t) => (
            <div
              key={t.name}
              className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <span className="font-mono text-xs font-bold text-[#1E6B52] bg-[#EEF6F2] px-2 py-0.5 rounded">
                  {t.name}
                </span>
                <p className="font-mono text-[11px] text-[#5C5B57] mt-1.5">{t.cols}</p>
              </div>
              <p className="text-xs text-[#111113] sm:text-right max-w-xs">
                {t.purpose}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/solution"
          className="btn-3d-secondary rounded-full px-5 py-2.5 text-xs font-semibold"
        >
          Back to Solution
        </Link>
        <Link
          href="/explore"
          className="btn-3d-sage rounded-full px-6 py-3 text-xs font-semibold inline-flex items-center gap-2"
        >
          <span>Try the Live SkillSwap App</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
