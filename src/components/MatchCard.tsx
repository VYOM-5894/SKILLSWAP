"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  Clock,
  MapPin,
  Sparkles,
  CheckCircle2,
  Crown,
} from "lucide-react";
import type { MatchResult } from "@/lib/types";
import { Tilt3DCard } from "./Tilt3DCard";

interface MatchCardProps {
  match: MatchResult;
  onPropose: (match: MatchResult) => void;
  isSignedIn: boolean;
}

export function MatchCard({ match, onPropose, isSignedIn }: MatchCardProps) {
  const { user, matchType, theyTeachMe, iTeachThem, existingSwapStatus } = match;

  const theyTeachSlugs = new Set(theyTeachMe.map((s) => s.slug));
  const iTeachSlugs = new Set(iTeachThem.map((s) => s.slug));

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2);

  return (
    <Tilt3DCard
      highlight={matchType === "mutual"}
      className="p-6 flex flex-col justify-between h-full"
    >
      <div>
        {/* Top Row: Avatar + Match Pill */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div
              className="h-11 w-11 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-sm shrink-0"
              style={{ backgroundColor: user.avatarColor }}
            >
              {initials}
            </div>
            <div>
              <h3 className="font-semibold text-[#111113] text-base leading-tight">
                {user.name}
              </h3>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[11px] text-[#5C5B57]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {user.location}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {user.availability}
                </span>
              </div>
            </div>
          </div>

          {matchType === "mutual" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#1E6B52] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white shrink-0">
              <Sparkles className="h-3 w-3" />
              2-Way Match
            </span>
          ) : matchType === "partial" ? (
            <span className="inline-flex items-center rounded-full bg-[#F2EFE9] border border-[#DFD9CE] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] shrink-0">
              1-Way Match
            </span>
          ) : null}
        </div>

        {/* Bio */}
        <p className="text-xs text-[#5C5B57] leading-relaxed mb-3 line-clamp-2">
          {user.bio || "Ready to trade skills and learn together."}
        </p>

        {/* Trust & Willingness Standing */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span
            className={`rounded-full px-2.5 py-0.5 border ${
              user.trustScore >= 85
                ? "bg-[#EEF6F2] border-[#C6E0D5] text-[#1E6B52]"
                : user.trustScore >= 70
                ? "bg-[#F7F5F0] border-[#E5E1D8] text-[#111113]"
                : "bg-[#FCECE8] border-[#E8B8AC] text-[#9B3B22]"
            }`}
          >
            {user.trustScore < 70 ? `Probation · Trust ${user.trustScore}` : `Trust ${user.trustScore}/100`}
          </span>
          {user.teachingStreak > 0 && (
            <span className="rounded-full bg-[#F7F5F0] border border-[#E5E1D8] px-2.5 py-0.5 text-[#5C5B57]">
              {user.teachingStreak} verified taught
            </span>
          )}
          {(user.planTier === "pro" || user.verifiedBadge) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#111113] px-2.5 py-0.5 text-[#FAF8F4]">
              <Crown className="h-2.5 w-2.5 text-[#6CD4B0]" />
              Pro Verified
            </span>
          )}
        </div>

        {/* Clear Mutual Overlap Strip */}
        {matchType === "mutual" && theyTeachMe.length > 0 && iTeachThem.length > 0 && (
          <div className="mb-4 rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#185742]">
              You teach <strong>{iTeachThem[0].name}</strong>
            </span>
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#1E6B52] shrink-0" />
            <span className="font-medium text-[#185742] text-right">
              They teach <strong>{theyTeachMe[0].name}</strong>
            </span>
          </div>
        )}

        {/* Skills Offered & Wanted */}
        <div className="space-y-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#8A8780] mb-1.5">
              Can Teach
            </p>
            <div className="flex flex-wrap gap-1.5">
              {user.offers.map((sk) => {
                const isHighlight = theyTeachSlugs.has(sk.slug);
                return (
                  <span
                    key={sk.id}
                    title={sk.notes || `${sk.level} level`}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
                      isHighlight
                        ? "bg-[#1E6B52] text-white border-[#185742]"
                        : "bg-[#F7F5F0] text-[#111113] border-[#E5E1D8]"
                    }`}
                  >
                    <span>{sk.name}</span>
                    <span
                      className={`text-[10px] ${
                        isHighlight ? "text-white/75" : "text-[#8A8780]"
                      }`}
                    >
                      {sk.level}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#8A8780] mb-1.5">
              Wants to Learn
            </p>
            <div className="flex flex-wrap gap-1.5">
              {user.wants.map((sk) => {
                const isHighlight = iTeachSlugs.has(sk.slug);
                return (
                  <span
                    key={sk.id}
                    title={sk.notes || `${sk.level} goal`}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
                      isHighlight
                        ? "bg-[#111113] text-white border-[#111113]"
                        : "bg-white text-[#5C5B57] border-[#E5E1D8]"
                    }`}
                  >
                    <span>{sk.name}</span>
                    <span
                      className={`text-[10px] ${
                        isHighlight ? "text-white/70" : "text-[#8A8780]"
                      }`}
                    >
                      {sk.level}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-5 pt-4 border-t border-[#ECE8DF]">
        {existingSwapStatus ? (
          <Link
            href="/swaps"
            className="w-full btn-3d-secondary rounded-full py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2 text-[#1E6B52]"
          >
            <CheckCircle2 className="h-4 w-4" />
            Swap {existingSwapStatus} · Open Chat
          </Link>
        ) : isSignedIn ? (
          <button
            type="button"
            onClick={() => onPropose(match)}
            className={`w-full rounded-full py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
              matchType === "mutual" ? "btn-3d-sage" : "btn-3d-primary"
            }`}
          >
            <span>Propose Skill Swap</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <Link
            href="/login"
            className="w-full btn-3d-primary rounded-full py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <span>Sign in to Connect</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </Tilt3DCard>
  );
}
