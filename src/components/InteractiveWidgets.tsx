"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const PULSE_PAIRS = [
  { a: "Music", b: "Programming", desc: "Real-time chord feedback ↔ hands-on code review" },
  { a: "Design", b: "Public Speaking", desc: "Figma critique ↔ confident storytelling" },
  { a: "Languages", b: "Culinary", desc: "Natural conversation ↔ regional cooking craft" },
  { a: "Wellness", b: "Photography", desc: "Guided mobility ↔ lighting & framing coaching" },
];

export function LiveExchangePulse() {
  const [selected, setSelected] = useState(0);
  const current = PULSE_PAIRS[selected];

  return (
    <div className="surface-3d-dark rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#7DE2C3]">
          <Activity className="h-3.5 w-3.5" />
          Interactive Exchange Matrix
        </span>
        <span className="text-[11px] text-white/55">Click a pair</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {PULSE_PAIRS.map((pair, idx) => {
          const active = idx === selected;
          return (
            <button
              key={pair.a}
              type="button"
              onClick={() => setSelected(idx)}
              className={`rounded-2xl px-3 py-2.5 text-left text-xs transition-all cursor-pointer border ${
                active
                  ? "bg-white text-[#08080A] border-white font-semibold"
                  : "bg-white/[0.04] text-white/75 border-white/10 hover:bg-white/10"
              }`}
            >
              {pair.a} ⇄ {pair.b}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-white">
            {current.a} ⇄ {current.b}
          </p>
          <p className="text-[11px] text-white/65 mt-0.5">{current.desc}</p>
        </div>
        <Link
          href={`/explore?category=${encodeURIComponent(current.a)}`}
          className="rounded-full bg-[#1E6B52] p-2 text-white hover:bg-[#268566] shrink-0"
          aria-label={`Explore ${current.a}`}
        >
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

const MODELS = [
  {
    id: "paid",
    label: "Paid Tutors",
    cost: "₹1,500–₹4,000 / hr",
    feedback: "Live 1-on-1, but financially gated",
    reciprocity: "None — pure cash transaction",
    completion: "Depends on budget",
  },
  {
    id: "videos",
    label: "Pre-Recorded Courses",
    cost: "₹500–₹15,000",
    feedback: "Zero live correction or habit coaching",
    reciprocity: "Passive watching only",
    completion: "Low (<12% finish)",
  },
  {
    id: "skillswap",
    label: "SkillSwap Exchange",
    cost: "₹0 (20 Skill Credit Escrow)",
    feedback: "Live 1-on-1 peer coaching in IST",
    reciprocity: "2-Way Mutual Match + Trust Score",
    completion: "Enforced by dual-verified sessions",
  },
] as const;

export function FrictionComparator() {
  const [activeId, setActiveId] = useState<(typeof MODELS)[number]["id"]>("skillswap");
  const current = MODELS.find((m) => m.id === activeId) || MODELS[2];

  return (
    <div className="surface-3d rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#1E6B52]">
          Interactive Learning Model Comparison
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 rounded-full bg-[#F2EFE9] border border-[#E5E1D8] p-1">
        {MODELS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setActiveId(m.id)}
            className={`rounded-full py-1.5 px-2 text-[11px] font-semibold cursor-pointer transition-all ${
              activeId === m.id
                ? "bg-[#111113] text-white"
                : "text-[#5C5B57] hover:text-[#111113]"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3">
          <span className="text-[10px] uppercase tracking-wider text-[#8A8780]">Cost</span>
          <p className="font-semibold text-[#111113] mt-0.5">{current.cost}</p>
        </div>
        <div className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3">
          <span className="text-[10px] uppercase tracking-wider text-[#8A8780]">Feedback</span>
          <p className="font-semibold text-[#111113] mt-0.5">{current.feedback}</p>
        </div>
        <div className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3">
          <span className="text-[10px] uppercase tracking-wider text-[#8A8780]">Reciprocity</span>
          <p className="font-semibold text-[#111113] mt-0.5">{current.reciprocity}</p>
        </div>
        <div className="rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] p-3">
          <span className="text-[10px] uppercase tracking-wider text-[#1E6B52]">Completion</span>
          <p className="font-semibold text-[#111113] mt-0.5">{current.completion}</p>
        </div>
      </div>
    </div>
  );
}

export function EscrowSimulator() {
  const [step, setStep] = useState<"locked" | "fulfilled" | "defaulted">("locked");

  const userACredits = step === "locked" ? 80 : step === "fulfilled" ? 115 : 120;
  const userBCredits = step === "locked" ? 80 : step === "fulfilled" ? 115 : 80;
  const userBTrust = step === "defaulted" ? 65 : step === "fulfilled" ? 91 : 85;

  return (
    <div className="surface-3d rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#1E6B52] flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" />
          Interactive Escrow &amp; Penalty Sandbox
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setStep("locked")}
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
            step === "locked" ? "btn-3d-primary" : "btn-3d-secondary"
          }`}
        >
          1. Accept (Stake 20 Cr)
        </button>
        <button
          type="button"
          onClick={() => setStep("fulfilled")}
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
            step === "fulfilled" ? "btn-3d-sage" : "btn-3d-secondary"
          }`}
        >
          2. Both Teach (+15 Bonus)
        </button>
        <button
          type="button"
          onClick={() => setStep("defaulted")}
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer border ${
            step === "defaulted"
              ? "bg-[#9B3B22] text-white border-[#9B3B22]"
              : "bg-[#FCECE8] text-[#9B3B22] border-[#E8B8AC]"
          }`}
        >
          3. Simulate No-Show Penalty
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] p-3">
          <p className="font-semibold text-[#111113]">Learner A (Honest)</p>
          <p className="text-[#1E6B52] font-mono mt-1">{userACredits} Credits</p>
          <p className="text-[10px] text-[#5C5B57] mt-0.5">
            {step === "defaulted" ? "Received partner's 20 Cr forfeit" : step === "fulfilled" ? "+15 Willingness Bonus" : "20 Cr in escrow"}
          </p>
        </div>
        <div
          className={`rounded-2xl border p-3 ${
            step === "defaulted"
              ? "bg-[#FCECE8] border-[#E8B8AC]"
              : "bg-[#FAF8F4] border-[#E5E1D8]"
          }`}
        >
          <p className="font-semibold text-[#111113]">Learner B</p>
          <p className="font-mono mt-1 text-[#111113]">
            {userBCredits} Cr · Trust {userBTrust}/100
          </p>
          <p className="text-[10px] text-[#5C5B57] mt-0.5 flex items-center gap-1">
            {step === "defaulted" ? (
              <>
                <AlertTriangle className="h-3 w-3 text-[#9B3B22]" />
                <span>-20 Trust &amp; stake forfeited</span>
              </>
            ) : step === "fulfilled" ? (
              <>
                <CheckCircle2 className="h-3 w-3 text-[#1E6B52]" />
                <span>+15 Bonus &amp; +6 Trust</span>
              </>
            ) : (
              <>
                <ArrowLeftRight className="h-3 w-3" />
                <span>20 Cr staked</span>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

const ARCH_LAYERS = [
  {
    id: "ui",
    title: "Next.js 15 App Router UI",
    icon: Layers,
    summary: "Scroll-driven Obsidian & Ivory interface with 2D interactive SkillConstellation & Live Board.",
    details: "Routes: /, /explore, /requests, /swaps, /profile, /problem, /solution, /build-brief",
  },
  {
    id: "engine",
    title: "SQL Matching, Escrow & AI",
    icon: Sparkles,
    summary: "Indexed SQL pagination (50k-ready), dual-verified session tracking, and SkillSwap AI.",
    details: "APIs: /api/matches, /api/board, /api/swaps/[id]/accountability, /api/ai/chat",
  },
  {
    id: "db",
    title: "SQLite WAL Database",
    icon: Database,
    summary: "Atomic BEGIN IMMEDIATE transactions with 5000ms busy_timeout and composite indexes.",
    details: "Tables: users, skills, user_skills, swap_board_requests, swap_requests, swap_sessions, swap_escrow",
  },
] as const;

export function ArchitectureInspector() {
  const [selectedId, setSelectedId] = useState<(typeof ARCH_LAYERS)[number]["id"]>("ui");
  const current = ARCH_LAYERS.find((l) => l.id === selectedId) || ARCH_LAYERS[0];

  return (
    <div className="surface-3d rounded-3xl p-5 sm:p-6 space-y-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#1E6B52]">
        Interactive System Layer Inspector
      </p>
      <div className="space-y-2">
        {ARCH_LAYERS.map((layer) => {
          const Icon = layer.icon;
          const active = layer.id === selectedId;
          return (
            <button
              key={layer.id}
              type="button"
              onClick={() => setSelectedId(layer.id)}
              className={`w-full text-left rounded-2xl p-3 border transition-all flex items-center gap-3 cursor-pointer ${
                active
                  ? "bg-[#111113] text-white border-[#111113]"
                  : "bg-[#FAF8F4] text-[#111113] border-[#E5E1D8] hover:border-[#111113]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-xs font-semibold">{layer.title}</span>
            </button>
          );
        })}
      </div>
      <div className="rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] p-3.5 text-xs">
        <p className="text-[#111113] font-medium">{current.summary}</p>
        <p className="font-mono text-[10px] text-[#185742] mt-1.5">{current.details}</p>
      </div>
    </div>
  );
}
