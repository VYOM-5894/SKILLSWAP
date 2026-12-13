"use client";

import React, { useState } from "react";
import { ArrowLeftRight, X, Send, Sparkles } from "lucide-react";
import type { MatchResult, UserProfile } from "@/lib/types";

interface ProposeSwapModalProps {
  match: MatchResult;
  currentUser: UserProfile;
  onClose: () => void;
  onCreated: () => void;
}

export function ProposeSwapModal({
  match,
  currentUser,
  onClose,
  onCreated,
}: ProposeSwapModalProps) {
  const defaultOffered =
    match.iTeachThem[0]?.skillId ?? currentUser.offers[0]?.skillId ?? 0;
  const defaultRequested =
    match.theyTeachMe[0]?.skillId ?? match.user.offers[0]?.skillId ?? 0;

  const [offeredSkillId, setOfferedSkillId] = useState<number>(defaultOffered);
  const [requestedSkillId, setRequestedSkillId] = useState<number>(defaultRequested);

  const offeredName =
    currentUser.offers.find((s) => s.skillId === offeredSkillId)?.name || "my skill";
  const requestedName =
    match.user.offers.find((s) => s.skillId === requestedSkillId)?.name || "your skill";

  const [message, setMessage] = useState(
    `Hi ${match.user.name.split(" ")[0]}! I'd love to trade ${offeredName} coaching for ${requestedName} lessons. Would you be open to a weekly 45-min split session in IST?`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!offeredSkillId || !requestedSkillId) {
      setError("Please add at least one skill you offer in My Skills first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/swaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: match.user.id,
          offeredSkillId,
          requestedSkillId,
          message,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not send swap proposal.");
        return;
      }
      onCreated();
    } catch {
      setError("Network error while sending swap proposal.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08080A]/65 backdrop-blur-sm p-4">
      <div className="surface-3d w-full max-w-lg rounded-3xl p-6 sm:p-7 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full p-1.5 text-[#5C5B57] hover:bg-[#F2EFE9] hover:text-[#111113] cursor-pointer"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#1E6B52] mb-2">
          <Sparkles className="h-3.5 w-3.5" />
          <span>PROPOSE A SKILL TRADE</span>
        </div>

        <h2 className="font-display text-3xl text-[#111113]">
          Connect with {match.user.name}
        </h2>
        <p className="text-sm text-[#5C5B57] mt-1">
          Confirm the skill pair you want to exchange and send a quick intro.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1.5">
                You Teach
              </label>
              <select
                value={offeredSkillId}
                onChange={(e) => setOfferedSkillId(Number(e.target.value))}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm text-[#111113]"
              >
                {currentUser.offers.length === 0 ? (
                  <option value={0}>No skills offered yet</option>
                ) : (
                  currentUser.offers.map((sk) => (
                    <option key={sk.id} value={sk.skillId}>
                      {sk.name} ({sk.level})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full bg-[#F2EFE9] border border-[#E5E1D8] text-[#111113]">
              <ArrowLeftRight className="h-4 w-4" />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1.5">
                You Learn
              </label>
              <select
                value={requestedSkillId}
                onChange={(e) => setRequestedSkillId(Number(e.target.value))}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm text-[#111113]"
              >
                {match.user.offers.map((sk) => (
                  <option key={sk.id} value={sk.skillId}>
                    {sk.name} ({sk.level})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1.5">
              Intro Message
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share your experience level and preferred IST schedule..."
              className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-4 py-3 text-sm text-[#111113]"
              required
            />
          </div>

          {error && (
            <p className="rounded-xl bg-[#FCECE8] border border-[#E8B8AC] px-3.5 py-2 text-xs font-medium text-[#9B3B22]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-3d-secondary rounded-full px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-3d-primary rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Sending..." : "Send Proposal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
