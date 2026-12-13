import React from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { BriefTabs } from "@/components/BriefTabs";
import { EscrowSimulator } from "@/components/InteractiveWidgets";
import { Tilt3DCard } from "@/components/Tilt3DCard";

const DECISIONS = [
  {
    icon: ArrowLeftRight,
    badge: "CORE ENGINE",
    title: "Two-Way Mutual Matching First",
    decision:
      "Rank every candidate by double-coincidence overlap: Candidate.Offers ∩ User.Wants AND User.Offers ∩ Candidate.Wants, plus Indian city proximity.",
    why: "Surfaces immediate win-win pairs (Guitar ⇄ Python) at the top while still supporting one-way partial matches.",
  },
  {
    icon: Sparkles,
    badge: "VALUE MODEL",
    title: "Pure Skill Barter (Zero Monetary Pricing)",
    decision:
      "Skills are exchanged directly 1-for-1 in time and expertise rather than attaching hourly rates or platform fees.",
    why: "Removes financial friction, builds peer reciprocity, and encourages equal mutual commitment.",
  },
  {
    icon: MessageSquare,
    badge: "CONNECTION FLOW",
    title: "Structured Swap Proposals + Built-in Chat",
    decision:
      "Pre-fill the overlapping skill pair in a Swap Proposal modal, then unlock a live-polling 1-on-1 chat thread with IST scheduling replies.",
    why: "Prevents vague cold DMs and keeps every swap organized from proposal to completion.",
  },
];

const COMPARISON_ROWS = [
  {
    dimension: "Cost to Learner",
    courses: "₹3,000–₹40,000+ / course",
    classifieds: "Unstructured / ad-hoc",
    skillswap: "₹0 — trade your own skill",
  },
  {
    dimension: "Feedback Quality",
    courses: "One-way recorded video",
    classifieds: "Depends on lucky replies",
    skillswap: "Live 1-on-1 peer coaching (IST)",
  },
  {
    dimension: "Matching Accuracy",
    courses: "None (catalog browse)",
    classifieds: "Manual keyword searching",
    skillswap: "Automated 2-Way Mutual Rank",
  },
  {
    dimension: "Connection Workflow",
    courses: "None",
    classifieds: "Scattered DMs",
    skillswap: "Proposal + Status + Live Chat",
  },
];

export default function SolutionPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <BriefTabs />

      <div className="mb-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF6F2] border border-[#C6E0D5] px-3 py-1 text-xs font-semibold text-[#1E6B52]">
            <Lightbulb className="h-3.5 w-3.5" />
            STEP 02 · DECIDE THE SOLUTION
          </span>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            A reciprocal matching engine paired with direct connection tools.
          </h1>
          <p className="text-base text-[#5C5B57] leading-relaxed">
            SkillSwap combines an automated two-way matching algorithm with structured
            swap proposals and live 1-on-1 messaging tailored for Indian cities &amp; IST schedules.
          </p>
        </div>
        <div className="lg:col-span-5">
          <EscrowSimulator />
        </div>
      </div>

      {/* Three Key Product Decisions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
        {DECISIONS.map((d) => {
          const Icon = d.icon;
          return (
            <Tilt3DCard key={d.title} highlight className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="h-10 w-10 rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] text-[#1E6B52] flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-bold tracking-wider text-[#1E6B52] bg-[#EEF6F2] px-2.5 py-1 rounded-full">
                    {d.badge}
                  </span>
                </div>
                <h2 className="font-semibold text-base text-[#111113] mb-2">
                  {d.title}
                </h2>
                <p className="text-sm text-[#5C5B57] leading-relaxed mb-3">
                  {d.decision}
                </p>
              </div>
              <p className="text-xs text-[#185742] bg-[#EEF6F2] rounded-xl p-3 border border-[#C6E0D5]">
                <strong>Why:</strong> {d.why}
              </p>
            </Tilt3DCard>
          );
        })}
      </div>

      {/* Solution Comparison Matrix */}
      <div className="surface-3d rounded-3xl p-6 sm:p-7 mb-10 overflow-x-auto">
        <h2 className="font-display text-3xl text-[#111113] mb-4">
          Why This Approach Wins Over Alternatives
        </h2>
        <table className="w-full text-left text-sm border-collapse min-w-[600px]">
          <thead>
            <tr className="border-b border-[#E5E1D8] text-xs uppercase tracking-wider text-[#5C5B57]">
              <th className="py-3 pr-4">Dimension</th>
              <th className="py-3 px-4">Paid Video Courses</th>
              <th className="py-3 px-4">Generic Forums</th>
              <th className="py-3 pl-4 text-[#1E6B52]">SkillSwap Solution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE5]">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.dimension}>
                <td className="py-3.5 pr-4 font-semibold text-[#111113]">
                  {row.dimension}
                </td>
                <td className="py-3.5 px-4 text-[#5C5B57]">{row.courses}</td>
                <td className="py-3.5 px-4 text-[#5C5B57]">{row.classifieds}</td>
                <td className="py-3.5 pl-4 font-semibold text-[#1E6B52]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {row.skillswap}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/problem"
          className="btn-3d-secondary rounded-full px-5 py-2.5 text-xs font-semibold"
        >
          Back to Problem
        </Link>
        <Link
          href="/build-brief"
          className="btn-3d-primary rounded-full px-6 py-3 text-xs font-semibold inline-flex items-center gap-2"
        >
          <span>Next: Read the Build Brief</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
