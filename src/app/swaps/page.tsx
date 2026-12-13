"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarPlus,
  Check,
  CheckCircle2,
  MessageSquare,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { formatIndianDateTime } from "@/lib/india";
import { useAuth } from "@/components/AuthContext";
import { Tilt3DCard } from "@/components/Tilt3DCard";
import type {
  AccountabilityLogView,
  SwapEscrowView,
  SwapMessageView,
  SwapRequestView,
  SwapSessionView,
  SwapStatus,
} from "@/lib/types";

type TabFilter = "all" | "incoming" | "sent" | "active" | "completed";
type RightPane = "chat" | "tracker";

interface AccountabilityState {
  sessions: SwapSessionView[];
  escrow: SwapEscrowView | null;
  myTaughtCount: number;
  partnerTaughtCount: number;
  partnerTrustScore: number;
  partnerTeachingStreak: number;
  logs: AccountabilityLogView[];
}

export default function SwapsPage() {
  const { user, loading, refreshSwapBadge, refreshUser } = useAuth();
  const [swaps, setSwaps] = useState<SwapRequestView[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tab, setTab] = useState<TabFilter>("all");
  const [rightPane, setRightPane] = useState<RightPane>("chat");

  const [messages, setMessages] = useState<SwapMessageView[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const [accData, setAccData] = useState<AccountabilityState | null>(null);
  const [teacherRole, setTeacherRole] = useState<"me" | "partner">("me");
  const [sessionTopic, setSessionTopic] = useState("");
  const [sessionWhen, setSessionWhen] = useState("");
  const [busyAction, setBusyAction] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  const loadSwaps = useCallback(async () => {
    const res = await fetch("/api/swaps", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { swaps: SwapRequestView[] };
      setSwaps(data.swaps);
      if (data.swaps.length > 0) {
        setSelectedId((prev) =>
          prev && data.swaps.some((s) => s.id === prev) ? prev : data.swaps[0].id
        );
      }
    }
  }, []);

  const loadMessages = useCallback(async (swapId: number) => {
    const res = await fetch(`/api/swaps/${swapId}/messages`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { messages: SwapMessageView[] };
      setMessages(data.messages);
    }
  }, []);

  const loadAccountability = useCallback(async (swapId: number) => {
    const res = await fetch(`/api/swaps/${swapId}/accountability`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as AccountabilityState;
      setAccData(data);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadSwaps();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadSwaps();
      }
    }, 12000);
    return () => clearInterval(timer);
  }, [user, loadSwaps]);

  useEffect(() => {
    if (!selectedId) return;
    void loadMessages(selectedId);
    void loadAccountability(selectedId);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadMessages(selectedId);
        void loadAccountability(selectedId);
      }
    }, 12000);
    return () => clearInterval(timer);
  }, [selectedId, loadMessages, loadAccountability]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="surface-3d rounded-3xl h-80 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Tilt3DCard className="p-8">
          <h1 className="font-display text-4xl text-[#111113]">
            Sign in to view your swaps
          </h1>
          <p className="text-sm text-[#5C5B57] mt-2 mb-6">
            Track scheduled sessions, verify learning milestones, and chat 1-on-1.
          </p>
          <Link href="/login" className="btn-3d-primary rounded-full px-6 py-2.5 text-xs font-semibold">
            Sign in
          </Link>
        </Tilt3DCard>
      </div>
    );
  }

  const filteredSwaps = swaps.filter((s) => {
    if (tab === "incoming") return !s.isSender && s.status === "pending";
    if (tab === "sent") return s.isSender && s.status === "pending";
    if (tab === "active") return s.status === "accepted";
    if (tab === "completed") return s.status === "completed";
    return true;
  });

  const activeSwap = swaps.find((s) => s.id === selectedId) || null;

  const handleStatusChange = async (swapId: number, status: SwapStatus) => {
    setStatusError("");
    setStatusNotice("");
    const res = await fetch(`/api/swaps/${swapId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setStatusError(data.error || "Could not update swap status.");
      return;
    }
    if (status === "accepted") {
      setStatusNotice("Swap accepted! 20 Skill Credits staked per user in reciprocal escrow.");
    } else if (status === "completed") {
      setStatusNotice("Swap completed! Escrow released with +15 Willingness Bonus Credits.");
    }
    await loadSwaps();
    await loadAccountability(swapId);
    await refreshSwapBadge();
    await refreshUser();
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSwap || !draft.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/swaps/${activeSwap.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      if (res.ok) {
        setDraft("");
        await loadMessages(activeSwap.id);
        await loadSwaps();
      }
    } finally {
      setSending(false);
    }
  };

  const handleScheduleSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSwap) return;
    setStatusError("");
    setStatusNotice("");
    setBusyAction(true);
    try {
      const res = await fetch(`/api/swaps/${activeSwap.id}/accountability`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "schedule_session",
          teacherRole,
          topic: sessionTopic,
          scheduledFor: sessionWhen,
          durationMins: 45,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        accountability?: AccountabilityState;
      };
      if (!res.ok) {
        setStatusError(data.error || "Failed to schedule session.");
        return;
      }
      setSessionTopic("");
      setSessionWhen("");
      if (data.accountability) setAccData(data.accountability);
      setStatusNotice("Session logged! Both partners must confirm once taught.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmSession = async (sessionId: number) => {
    if (!activeSwap) return;
    setStatusError("");
    setStatusNotice("");
    setBusyAction(true);
    try {
      const res = await fetch(`/api/swaps/${activeSwap.id}/accountability`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_session", sessionId }),
      });
      const data = (await res.json()) as {
        error?: string;
        session?: SwapSessionView;
        accountability?: AccountabilityState;
      };
      if (!res.ok) {
        setStatusError(data.error || "Could not verify session.");
        return;
      }
      if (data.accountability) setAccData(data.accountability);
      if (data.session?.status === "verified") {
        setStatusNotice("Session dual-verified! Teacher awarded +5 Credits & +2 Trust Score.");
        await refreshUser();
      } else {
        setStatusNotice("Your confirmation recorded — waiting for partner sign-off.");
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleReportMissed = async (sessionId?: number) => {
    if (!activeSwap) return;
    setStatusError("");
    setStatusNotice("");
    setBusyAction(true);
    try {
      const res = await fetch(`/api/swaps/${activeSwap.id}/accountability`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report_missed",
          sessionId,
          reason: "Partner did not fulfill their scheduled teaching responsibility",
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        result?: {
          defaulterTrustScore: number;
          escrowForfeited: boolean;
          restrictedUntil: string | null;
        };
        accountability?: AccountabilityState;
      };
      if (!res.ok) {
        setStatusError(data.error || "Could not submit missed responsibility report.");
        return;
      }
      if (data.accountability) setAccData(data.accountability);
      setStatusNotice(
        `Responsibility breach enforced: Partner penalized -20 Trust (now ${data.result?.defaulterTrustScore}/100)${
          data.result?.escrowForfeited ? " and their 20 escrowed credits were transferred to you" : ""
        }${data.result?.restrictedUntil ? " + 7-day swap freeze applied" : ""}.`
      );
      await refreshUser();
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1E6B52] mb-1">
            Reciprocal Tracking · Trust &amp; Escrow
          </p>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            My Skill Swaps
          </h1>
        </div>

        <div className="flex flex-wrap gap-1 rounded-full bg-[#F2EFE9] border border-[#E5E1D8] p-1">
          {(
            [
              ["all", "All"],
              ["incoming", "Incoming"],
              ["sent", "Sent"],
              ["active", "Active"],
              ["completed", "Completed"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
                tab === id
                  ? "bg-[#111113] text-[#FAF8F4]"
                  : "text-[#5C5B57] hover:text-[#111113]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusError && (
        <div className="mb-5 rounded-2xl bg-[#FCECE8] border border-[#E8B8AC] px-4 py-3 text-xs font-medium text-[#9B3B22]">
          {statusError}
        </div>
      )}
      {statusNotice && (
        <div className="mb-5 rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] px-4 py-3 text-xs font-medium text-[#185742]">
          {statusNotice}
        </div>
      )}

      {swaps.length === 0 ? (
        <div className="surface-3d rounded-3xl p-10 text-center">
          <p className="font-display text-3xl text-[#111113]">No swap requests yet</p>
          <p className="text-sm text-[#5C5B57] mt-1 mb-5">
            Discover mutual matches or upload an open swap request on the Live Board.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/explore" className="btn-3d-primary rounded-full px-6 py-2.5 text-xs font-semibold">
              Discover Peers
            </Link>
            <Link href="/requests" className="btn-3d-secondary rounded-full px-6 py-2.5 text-xs font-semibold">
              Live Board
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left list */}
          <div className="lg:col-span-5 space-y-3">
            {filteredSwaps.map((s) => {
              const selected = s.id === selectedId;
              const youTeach = s.isSender ? s.offeredSkill.name : s.requestedSkill.name;
              const youLearn = s.isSender ? s.requestedSkill.name : s.offeredSkill.name;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(s.id);
                    setStatusError("");
                  }}
                  className={`w-full text-left rounded-3xl p-4 transition-all cursor-pointer ${
                    selected
                      ? "surface-3d ring-2 ring-[#111113]"
                      : "surface-3d opacity-85 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-9 w-9 rounded-full text-xs font-bold text-white flex items-center justify-center"
                        style={{ backgroundColor: s.partner.avatarColor }}
                      >
                        {s.partner.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .slice(0, 2)}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[#111113]">
                          {s.partner.name}
                        </p>
                        <p className="text-[11px] text-[#5C5B57]">
                          {s.isSender ? "You proposed" : "Proposed to you"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                        s.status === "accepted"
                          ? "bg-[#1E6B52] text-white"
                          : s.status === "pending"
                          ? "bg-[#F2EFE9] text-[#111113] border border-[#DFD9CE]"
                          : s.status === "completed"
                          ? "bg-[#111113] text-white"
                          : "bg-[#EFECE5] text-[#5C5B57]"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[#111113] bg-[#F7F5F0] border border-[#E5E1D8] rounded-xl px-3 py-2">
                    <span className="font-medium">Teach {youTeach}</span>
                    <ArrowLeftRight className="h-3.5 w-3.5 text-[#1E6B52] shrink-0" />
                    <span className="font-medium">Learn {youLearn}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Workspace: Chat + Learning Accountability Tracker */}
          <div className="lg:col-span-7">
            {activeSwap ? (
              <div className="surface-3d rounded-3xl p-6 flex flex-col min-h-[540px]">
                {/* Header & Status Actions */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E1D8]">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-3xl text-[#111113]">
                        {activeSwap.partner.name}
                      </h2>
                      {accData && (
                        <span className="rounded-full bg-[#EEF6F2] border border-[#C6E0D5] px-2.5 py-0.5 text-[10px] font-semibold text-[#1E6B52]">
                          Trust {accData.partnerTrustScore}/100
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5C5B57]">
                      {activeSwap.partner.location} · {activeSwap.partner.availability}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {activeSwap.status === "pending" && !activeSwap.isSender && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(activeSwap.id, "accepted")}
                          className="btn-3d-sage rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept (Stake 20 Cr)
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(activeSwap.id, "declined")}
                          className="btn-3d-secondary rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer text-[#9B3B22]"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Decline
                        </button>
                      </>
                    )}

                    {activeSwap.status === "pending" && activeSwap.isSender && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(activeSwap.id, "cancelled")}
                        className="btn-3d-secondary rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Cancel Request
                      </button>
                    )}

                    {activeSwap.status === "accepted" && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(activeSwap.id, "completed")}
                        className="btn-3d-primary rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>

                {/* Right Pane Switcher: Chat vs Learning Accountability */}
                <div className="mt-4 flex items-center justify-between gap-2 pb-3 border-b border-[#ECE8DF]">
                  <div className="inline-flex rounded-full bg-[#F2EFE9] border border-[#E5E1D8] p-1">
                    <button
                      type="button"
                      onClick={() => setRightPane("chat")}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                        rightPane === "chat"
                          ? "bg-[#111113] text-white"
                          : "text-[#5C5B57]"
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      1-on-1 Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightPane("tracker")}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                        rightPane === "tracker"
                          ? "bg-[#1E6B52] text-white"
                          : "text-[#5C5B57]"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Learning Tracker &amp; Escrow
                    </button>
                  </div>

                  {accData && (
                    <span className="text-[11px] font-medium text-[#5C5B57]">
                      You taught: <strong>{accData.myTaughtCount}</strong> · Partner taught:{" "}
                      <strong>{accData.partnerTaughtCount}</strong>
                    </span>
                  )}
                </div>

                {rightPane === "chat" ? (
                  <>
                    <div className="flex-1 py-4 space-y-3 max-h-[340px] overflow-y-auto pr-1">
                      {messages.length === 0 ? (
                        <div className="text-center py-10 text-xs text-[#8A8780]">
                          Start coordinating your sessions in IST!
                        </div>
                      ) : (
                        messages.map((m) => {
                          const mine = m.senderId === user.id;
                          return (
                            <div
                              key={m.id}
                              className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                            >
                              <span className="text-[10px] text-[#8A8780] mb-1 px-1">
                                {mine ? "You" : m.senderName} · {formatIndianDateTime(m.createdAt)} IST
                              </span>
                              <div
                                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                                  mine
                                    ? "bg-[#111113] text-[#FAF8F4]"
                                    : "bg-[#F2EFE9] border border-[#E5E1D8] text-[#111113]"
                                }`}
                              >
                                {m.body}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {activeSwap.status !== "declined" && activeSwap.status !== "cancelled" ? (
                      <div className="pt-3 border-t border-[#E5E1D8]">
                        <form onSubmit={handleSendMessage} className="flex gap-2">
                          <input
                            type="text"
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            placeholder="Write a message..."
                            className="flex-1 rounded-full border border-[#DFD9CE] bg-white px-4 py-2.5 text-sm text-[#111113] focus:outline-none focus:border-[#111113]"
                          />
                          <button
                            type="submit"
                            disabled={sending || !draft.trim()}
                            className="btn-3d-primary rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Send
                          </button>
                        </form>
                      </div>
                    ) : (
                      <p className="pt-3 border-t border-[#E5E1D8] text-xs text-[#8A8780] text-center">
                        This swap is {activeSwap.status}.
                      </p>
                    )}
                  </>
                ) : (
                  /* LEARNING TRACKER, ESCROW & PENALTY ENFORCEMENT PANEL */
                  <div className="py-4 space-y-4">
                    {/* Escrow Banner */}
                    {accData?.escrow && (
                      <div className="rounded-2xl bg-[#F7F5F0] border border-[#E5E1D8] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-semibold text-[#111113]">
                            Reciprocal Escrow: {accData.escrow.stakePerUser * 2} Skill Credits (
                            {accData.escrow.status.replace(/_/g, " ")})
                          </p>
                          <p className="text-[11px] text-[#5C5B57] mt-0.5">
                            Both fulfill teaching → +15 Bonus Credits. Failure to fulfill → stake forfeited to honest partner &amp; -20 Trust.
                          </p>
                        </div>
                        {activeSwap.status === "accepted" &&
                          accData.myTaughtCount > accData.partnerTaughtCount && (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => void handleReportMissed()}
                              className="rounded-full border border-[#E8B8AC] bg-[#FCECE8] px-3 py-1.5 text-[11px] font-semibold text-[#9B3B22] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Report Unfulfilled Debt
                            </button>
                          )}
                      </div>
                    )}

                    {/* Schedule / Log New Session */}
                    {activeSwap.status === "accepted" && (
                      <form
                        onSubmit={handleScheduleSession}
                        className="rounded-2xl border border-[#E5E1D8] bg-[#FAF8F4] p-4 space-y-3"
                      >
                        <p className="text-xs font-semibold text-[#111113] flex items-center gap-1.5">
                          <CalendarPlus className="h-3.5 w-3.5 text-[#1E6B52]" />
                          Schedule / Log a Teaching Session
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={teacherRole}
                            onChange={(e) =>
                              setTeacherRole(e.target.value as "me" | "partner")
                            }
                            className="rounded-xl border border-[#DFD9CE] bg-white px-3 py-2 text-xs"
                          >
                            <option value="me">I Teach {activeSwap.isSender ? activeSwap.offeredSkill.name : activeSwap.requestedSkill.name}</option>
                            <option value="partner">{activeSwap.partner.name} Teaches {activeSwap.isSender ? activeSwap.requestedSkill.name : activeSwap.offeredSkill.name}</option>
                          </select>
                          <input
                            type="text"
                            value={sessionTopic}
                            onChange={(e) => setSessionTopic(e.target.value)}
                            placeholder="Session topic..."
                            required
                            className="rounded-xl border border-[#DFD9CE] bg-white px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={sessionWhen}
                            onChange={(e) => setSessionWhen(e.target.value)}
                            placeholder="When (e.g. Sat 10 AM IST)"
                            required
                            className="rounded-xl border border-[#DFD9CE] bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={busyAction}
                          className="btn-3d-primary rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Add Session
                        </button>
                      </form>
                    )}

                    {/* Session Ledger */}
                    <div className="space-y-2.5 max-h-[240px] overflow-y-auto pr-1">
                      {(accData?.sessions || []).length === 0 ? (
                        <p className="text-xs text-[#8A8780] text-center py-6">
                          No sessions logged yet. Schedule your first session above.
                        </p>
                      ) : (
                        (accData?.sessions || []).map((sess) => {
                          const iAmTeacher = sess.teacherId === user.id;
                          const iConfirmed = iAmTeacher
                            ? sess.teacherConfirmed
                            : sess.learnerConfirmed;

                          return (
                            <div
                              key={sess.id}
                              className="rounded-2xl border border-[#E5E1D8] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-[#111113]">
                                    {sess.topic}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                      sess.status === "verified"
                                        ? "bg-[#1E6B52] text-white"
                                        : sess.status === "missed"
                                        ? "bg-[#FCECE8] text-[#9B3B22]"
                                        : "bg-[#F2EFE9] text-[#5C5B57]"
                                    }`}
                                  >
                                    {sess.status}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#5C5B57] mt-0.5">
                                  Teacher: <strong>{sess.teacherName}</strong> → Learner:{" "}
                                  <strong>{sess.learnerName}</strong> · {sess.scheduledFor}
                                </p>
                                <p className="text-[10px] text-[#8A8780] mt-0.5">
                                  Teacher signed: {sess.teacherConfirmed ? "Yes" : "Pending"} · Learner signed:{" "}
                                  {sess.learnerConfirmed ? "Yes" : "Pending"}
                                </p>
                              </div>

                              {sess.status === "scheduled" && (
                                <div className="flex flex-wrap gap-1.5 shrink-0">
                                  {!iConfirmed && (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => void handleConfirmSession(sess.id)}
                                      className="btn-3d-sage rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                                    >
                                      {iAmTeacher ? "Confirm I Taught" : "Verify Partner Taught"}
                                    </button>
                                  )}
                                  {!iAmTeacher && (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => void handleReportMissed(sess.id)}
                                      className="rounded-full border border-[#E8B8AC] bg-[#FCECE8] px-3 py-1.5 text-[11px] font-semibold text-[#9B3B22] cursor-pointer"
                                    >
                                      Report No-Show
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
