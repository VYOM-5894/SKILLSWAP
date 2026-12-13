import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  IndianRupee,
  UserX,
  VideoOff,
} from "lucide-react";
import { BriefTabs } from "@/components/BriefTabs";
import { FrictionComparator } from "@/components/InteractiveWidgets";
import { Tilt3DCard } from "@/components/Tilt3DCard";

const PAIN_POINTS = [
  {
    icon: IndianRupee,
    title: "1. High Cost of 1-on-1 Coaching",
    summary:
      "Private music lessons or coding mentorship often cost ₹1,500–₹4,000/hour, pricing out learners who already hold valuable skills of their own.",
    impact: "Financial gatekeeping blocks skill mobility.",
  },
  {
    icon: VideoOff,
    title: "2. Passive Tutorials Lack Feedback",
    summary:
      "Pre-recorded videos cannot correct a guitarist's fretting hand or debug a Python beginner's mental model in real time.",
    impact: "High drop-off after week two.",
  },
  {
    icon: UserX,
    title: "3. One-Way Directories Don't Align",
    summary:
      "Posting in generic groups rarely surfaces someone who teaches Python AND happens to want Guitar—leaving requests unanswered.",
    impact: "Broken matching & dead-end DMs.",
  },
  {
    icon: Clock,
    title: "4. Friction Between Discovery & Session",
    summary:
      "Even when two learners connect, negotiating what to trade and scheduling across scattered apps causes abandonment.",
    impact: "Matches fail to turn into real lessons.",
  },
];

export default function ProblemPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <BriefTabs />

      <div className="mb-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2EFE9] border border-[#DFD9CE] px-3 py-1 text-xs font-semibold text-[#111113]">
            <AlertTriangle className="h-3.5 w-3.5" />
            STEP 01 · DEFINE THE PROBLEM
          </span>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            Why peer-to-peer skill learning rarely happens today.
          </h1>
          <p className="text-base text-[#5C5B57] leading-relaxed">
            Millions of learners across India hold teachable mastery in one craft while
            wanting to learn another—yet no mainstream medium connects two complementary
            learners around reciprocal value instead of fees.
          </p>
        </div>
        <div className="lg:col-span-5">
          <FrictionComparator />
        </div>
      </div>

      {/* Concrete Persona Story */}
      <Tilt3DCard className="p-6 sm:p-8 mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5C5B57] mb-3">
          REAL-WORLD SCENARIO (INDIA)
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-[#F7F5F0] border border-[#E5E1D8] p-5">
            <h2 className="font-semibold text-[#111113] mb-1">
              Aarav · Bengaluru (Knows Guitar · Wants Python)
            </h2>
            <p className="text-sm text-[#5C5B57] leading-relaxed">
              Aarav has played acoustic guitar for 9 years and wants to learn Python for
              work automation. Paid bootcamps feel impersonal, and private tutors cost
              more than he wants to spend—while his guitar teaching ability sits unused.
            </p>
          </div>
          <div className="rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] p-5">
            <h2 className="font-semibold text-[#111113] mb-1">
              Ananya · Chennai (Knows Python · Wants Guitar)
            </h2>
            <p className="text-sm text-[#5C5B57] leading-relaxed">
              Ananya writes Python daily as a data engineer and wants live feedback on
              her first guitar chords. She watches recorded videos alone and gets stuck
              without someone correcting her rhythm in real time.
            </p>
          </div>
        </div>
        <div className="mt-4 rounded-2xl bg-[#111113] text-[#FAF8F4] px-5 py-3.5 text-sm">
          <strong>Core Problem Statement:</strong> Aarav and Ananya are a 100% reciprocal
          match, yet they have no dedicated medium to discover each other&apos;s complementary
          offers/wants and turn that match into a structured swap.
        </div>
      </Tilt3DCard>

      {/* Four Problem Pillars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-10">
        {PAIN_POINTS.map((p) => {
          const Icon = p.icon;
          return (
            <Tilt3DCard key={p.title} className="p-6">
              <div className="h-10 w-10 rounded-2xl bg-[#F2EFE9] border border-[#E5E1D8] text-[#111113] flex items-center justify-center mb-4">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-base text-[#111113] mb-2">{p.title}</h3>
              <p className="text-sm text-[#5C5B57] leading-relaxed mb-3">{p.summary}</p>
              <p className="text-xs font-semibold text-[#1E6B52]">Impact: {p.impact}</p>
            </Tilt3DCard>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Link
          href="/solution"
          className="btn-3d-primary rounded-full px-6 py-3 text-xs font-semibold inline-flex items-center gap-2"
        >
          <span>Next: Decide the Solution</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
