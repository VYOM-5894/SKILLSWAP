"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileUp,
  MapPin,
  Plus,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { EXPLORE_CITY_FILTERS, formatIndianDateTime, INDIAN_CITIES, IST_AVAILABILITY_PRESETS } from "@/lib/india";
import { useAuth } from "@/components/AuthContext";
import { Tilt3DCard } from "@/components/Tilt3DCard";
import type { BoardRequestView } from "@/lib/types";

export default function LiveRequestsPage() {
  const { user, refreshSwapBadge } = useAuth();

  const [activeTab, setActiveTab] = useState<"live" | "track">("live");
  const [liveRequests, setLiveRequests] = useState<BoardRequestView[]>([]);
  const [trackRecord, setTrackRecord] = useState<BoardRequestView[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [cityFilter, setCityFilter] = useState("All India");

  // Upload Request Form
  const [showUpload, setShowUpload] = useState(false);
  const [offerSkillName, setOfferSkillName] = useState("");
  const [wantSkillName, setWantSkillName] = useState("");
  const [level, setLevel] = useState("Intermediate");
  const [city, setCity] = useState(`${INDIAN_CITIES[0]} (or Online)`);
  const [availability, setAvailability] = useState<string>(IST_AVAILABILITY_PRESETS[0]);
  const [notes, setNotes] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentNote, setAttachmentNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [banner, setBanner] = useState("");

  // Responder note per card
  const [replyNotes, setReplyNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const o = sp.get("offer");
    const w = sp.get("want");
    if (o || w) {
      if (o) setOfferSkillName(o);
      if (w) setWantSkillName(w);
      setShowUpload(true);
    }
  }, []);

  const loadBoard = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (cityFilter !== "All India") params.set("city", cityFilter);

      const res = await fetch(`/api/board?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          requests: BoardRequestView[];
          trackRecord: BoardRequestView[];
        };
        setLiveRequests(data.requests);
        setTrackRecord(data.trackRecord);
      }
    } finally {
      setLoading(false);
    }
  }, [q, cityFilter]);

  useEffect(() => {
    void loadBoard();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadBoard();
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [loadBoard]);

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);
    if (file.type.startsWith("text/") || file.name.endsWith(".md") || file.name.endsWith(".txt")) {
      const text = await file.text();
      setAttachmentNote(text.slice(0, 1200));
    } else {
      setAttachmentNote(`Attached file: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setBanner("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offerSkillName,
          wantSkillName,
          level,
          city,
          availability,
          notes,
          attachmentName,
          attachmentNote,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || "Could not upload request.");
        return;
      }
      setOfferSkillName("");
      setWantSkillName("");
      setNotes("");
      setAttachmentName("");
      setAttachmentNote("");
      setShowUpload(false);
      setBanner("Your skill swap request is now live on the dashboard!");
      await loadBoard();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCardAction = async (
    requestId: number,
    action: "respond_accept" | "creator_confirm" | "creator_decline" | "withdraw"
  ) => {
    setBusyId(requestId);
    setBanner("");
    try {
      const res = await fetch(`/api/board/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          note: replyNotes[requestId] || "",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner(data.error || "Action failed.");
        return;
      }
      if (action === "creator_confirm") {
        setBanner(
          "Accepted on both ends! Removed from the Live Dashboard and added to your Live Track Record & My Swaps."
        );
        await refreshSwapBadge();
      } else if (action === "respond_accept") {
        setBanner("You accepted on your end — waiting for the creator's final confirmation.");
      } else if (action === "creator_decline") {
        setBanner("Reopened request on the Live Dashboard.");
      } else if (action === "withdraw") {
        setBanner("Request withdrawn from the Live Dashboard.");
      }
      await loadBoard();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#1E6B52] mb-1.5">
            <Activity className="h-3.5 w-3.5" />
            <span>Dual-Acceptance Live Board</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            Live Swap Requests
          </h1>
          <p className="text-sm text-[#5C5B57] mt-1 max-w-2xl">
            Upload an open swap request. When both you and your partner accept, the
            request is automatically removed from the live dashboard and logged in the
            Live Track Record.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user ? (
            <button
              type="button"
              onClick={() => setShowUpload((v) => !v)}
              className="btn-3d-primary rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showUpload ? "Hide Upload Form" : "Upload My Request"}</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="btn-3d-primary rounded-full px-5 py-2.5 text-xs font-semibold"
            >
              Sign in to Upload Request
            </Link>
          )}
        </div>
      </div>

      {banner && (
        <div className="mb-6 rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] px-4 py-3 text-xs font-medium text-[#185742] flex items-center justify-between gap-3">
          <span>{banner}</span>
          <Link href="/swaps" className="font-semibold underline shrink-0">
            Open My Swaps →
          </Link>
        </div>
      )}

      {/* Upload Request Form */}
      {showUpload && user && (
        <form
          onSubmit={handleUploadSubmit}
          className="surface-3d rounded-3xl p-6 mb-8 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-3xl text-[#111113]">
              Upload a Skill Swap Request
            </h2>
            <span className="text-[11px] font-medium text-[#5C5B57]">
              Posting as {user.name}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Skill I Can Teach
              </label>
              <input
                type="text"
                value={offerSkillName}
                onChange={(e) => setOfferSkillName(e.target.value)}
                placeholder="e.g. Guitar, Excel..."
                required
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#1E6B52] mb-1">
                Skill I Want to Learn
              </label>
              <input
                type="text"
                value={wantSkillName}
                onChange={(e) => setWantSkillName(e.target.value)}
                placeholder="e.g. Python, Spanish..."
                required
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Your Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                City / Format
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              >
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={`${c} (or Online)`}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Preferred Schedule (IST)
              </label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              >
                {IST_AVAILABILITY_PRESETS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Attach Syllabus / Sample File (Optional)
              </label>
              <label className="flex items-center gap-2 rounded-2xl border border-dashed border-[#CFC8BB] bg-[#FAF8F4] px-4 py-2 text-xs text-[#5C5B57] cursor-pointer hover:border-[#111113]">
                <FileUp className="h-4 w-4 text-[#111113]" />
                <span className="truncate">
                  {attachmentName || "Choose .txt, .md, .pdf, or image"}
                </span>
                <input
                  type="file"
                  accept=".txt,.md,.pdf,.png,.jpg,.jpeg"
                  onChange={(e) => void handleFileAttach(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
              Details / Learning Goals
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe what you'll teach and what you hope to achieve..."
              className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          {formError && <p className="text-xs font-medium text-[#9B3B22]">{formError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="btn-3d-secondary rounded-full px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-3d-sage rounded-full px-6 py-2 text-xs font-semibold cursor-pointer"
            >
              {submitting ? "Uploading..." : "Publish to Live Dashboard"}
            </button>
          </div>
        </form>
      )}

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="inline-flex rounded-full bg-[#F2EFE9] border border-[#E5E1D8] p-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTab("live")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
              activeTab === "live"
                ? "bg-[#111113] text-[#FAF8F4]"
                : "text-[#5C5B57] hover:text-[#111113]"
            }`}
          >
            Live Dashboard ({liveRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("track")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
              activeTab === "track"
                ? "bg-[#111113] text-[#FAF8F4]"
                : "text-[#5C5B57] hover:text-[#111113]"
            }`}
          >
            Live Track Record ({trackRecord.length})
          </button>
        </div>

        {activeTab === "live" && (
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8A8780]" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filter live requests..."
                className="rounded-full border border-[#DFD9CE] bg-white pl-9 pr-4 py-2 text-xs"
              />
            </div>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="rounded-full border border-[#DFD9CE] bg-white px-3.5 py-2 text-xs"
            >
              {EXPLORE_CITY_FILTERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: LIVE DASHBOARD */}
      {activeTab === "live" ? (
        loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="surface-3d rounded-3xl h-64 animate-pulse" />
            ))}
          </div>
        ) : liveRequests.length === 0 ? (
          <div className="surface-3d rounded-3xl p-10 text-center space-y-2">
            <p className="font-display text-3xl text-[#111113]">
              No active requests on the live dashboard
            </p>
            <p className="text-sm text-[#5C5B57]">
              Upload your own swap request or check the Live Track Record tab for completed matches.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {liveRequests.map((req) => {
              const isCreator = user?.id === req.creatorId;
              const isResponder = user?.id === req.responderId;

              return (
                <Tilt3DCard
                  key={req.id}
                  highlight={req.status === "awaiting_creator"}
                  className="p-6 flex flex-col justify-between h-full"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-10 w-10 rounded-full text-xs font-bold text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: req.creatorAvatarColor }}
                        >
                          {req.creatorName
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .slice(0, 2)}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-[#111113]">
                            {req.creatorName}
                          </p>
                          <p className="text-[11px] text-[#5C5B57] flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {req.city}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                          req.status === "awaiting_creator"
                            ? "bg-[#1E6B52] text-white"
                            : "bg-[#F2EFE9] border border-[#DFD9CE] text-[#111113]"
                        }`}
                      >
                        {req.status === "awaiting_creator" ? "1/2 Accepted" : "Open"}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#F7F5F0] border border-[#E5E1D8] p-3 mb-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-[#8A8780] block">
                          Offers
                        </span>
                        <strong className="text-[#111113]">{req.offerSkillName}</strong>
                      </div>
                      <ArrowLeftRight className="h-4 w-4 text-[#1E6B52] shrink-0" />
                      <div className="text-right">
                        <span className="text-[10px] uppercase tracking-wider text-[#1E6B52] block">
                          Wants
                        </span>
                        <strong className="text-[#1E6B52]">{req.wantSkillName}</strong>
                      </div>
                    </div>

                    <p className="text-xs text-[#5C5B57] leading-relaxed mb-3">
                      {req.notes || `${req.level} level · ${req.availability}`}
                    </p>

                    <p className="text-[11px] text-[#8A8780] flex items-center gap-1 mb-2">
                      <Clock className="h-3 w-3" />
                      {req.availability}
                    </p>

                    {req.attachmentName && (
                      <div className="rounded-xl bg-[#FAF8F4] border border-[#E5E1D8] px-3 py-1.5 text-[11px] text-[#5C5B57] mb-3">
                        Attachment: <strong className="text-[#111113]">{req.attachmentName}</strong>
                      </div>
                    )}

                    {req.status === "awaiting_creator" && req.responderName && (
                      <div className="rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] p-3 text-xs text-[#185742] mb-3">
                        <p>
                          <strong>{req.responderName}</strong> accepted on their end.
                        </p>
                        {req.responderNote && (
                          <p className="mt-1 opacity-90">&ldquo;{req.responderNote}&rdquo;</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Dual Acceptance Controls */}
                  <div className="pt-3 border-t border-[#ECE8DF] space-y-2">
                    {!user ? (
                      <Link
                        href="/login"
                        className="w-full btn-3d-primary rounded-full py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        Sign in to Accept
                      </Link>
                    ) : req.status === "open" && !isCreator ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={replyNotes[req.id] || ""}
                          onChange={(e) =>
                            setReplyNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Optional note (e.g. your experience)..."
                          className="w-full rounded-full border border-[#DFD9CE] bg-white px-3.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => void handleCardAction(req.id, "respond_accept")}
                          className="w-full btn-3d-sage rounded-full py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Accept Swap on My End</span>
                        </button>
                      </div>
                    ) : req.status === "awaiting_creator" && isCreator ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => void handleCardAction(req.id, "creator_confirm")}
                          className="flex-1 btn-3d-sage rounded-full py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Confirm (2/2)</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => void handleCardAction(req.id, "creator_decline")}
                          className="btn-3d-secondary rounded-full px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
                          title="Reopen to other peers"
                        >
                          <XCircle className="h-4 w-4 text-[#9B3B22]" />
                        </button>
                      </div>
                    ) : isCreator ? (
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5C5B57]">
                        <span>Waiting for partner acceptance</span>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => void handleCardAction(req.id, "withdraw")}
                          className="text-[#9B3B22] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Withdraw
                        </button>
                      </div>
                    ) : isResponder ? (
                      <p className="text-xs font-medium text-[#1E6B52] text-center">
                        You accepted — waiting for {req.creatorName} to confirm
                      </p>
                    ) : (
                      <p className="text-xs text-[#8A8780] text-center">
                        Partner pending creator confirmation
                      </p>
                    )}
                  </div>
                </Tilt3DCard>
              );
            })}
          </div>
        )
      ) : (
        /* TAB 2: LIVE TRACK RECORD */
        <div className="space-y-4">
          {trackRecord.length === 0 ? (
            <div className="surface-3d rounded-3xl p-10 text-center text-sm text-[#5C5B57]">
              No track record events yet.
            </div>
          ) : (
            trackRecord.map((item) => (
              <div key={item.id} className="surface-3d rounded-3xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E1D8]">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-base text-[#111113]">
                        {item.offerSkillName} ⇄ {item.wantSkillName}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          item.status === "matched"
                            ? "bg-[#1E6B52] text-white"
                            : item.status === "awaiting_creator"
                            ? "bg-[#111113] text-white"
                            : item.status === "withdrawn"
                            ? "bg-[#EFECE5] text-[#5C5B57]"
                            : "bg-[#F2EFE9] text-[#111113]"
                        }`}
                      >
                        {item.status === "matched"
                          ? "Both Accepted · Removed from Live Dashboard"
                          : item.status === "awaiting_creator"
                          ? "1/2 Accepted · Live"
                          : item.status === "withdrawn"
                          ? "Withdrawn"
                          : "Live on Dashboard"}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C5B57] mt-1">
                      Creator: <strong>{item.creatorName}</strong>
                      {item.responderName ? (
                        <>
                          {" "}
                          · Partner: <strong>{item.responderName}</strong>
                        </>
                      ) : null}{" "}
                      · {item.city}
                    </p>
                  </div>

                  {item.linkedSwapId && user && (user.id === item.creatorId || user.id === item.responderId) && (
                    <Link
                      href="/swaps"
                      className="btn-3d-primary rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>Open Swap Chat</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {/* Chronological Live Audit Trail */}
                <div className="mt-4 space-y-2">
                  {(item.events || []).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs bg-[#FAF8F4] border border-[#ECE8DF] rounded-xl px-3.5 py-2"
                    >
                      <span className="text-[#111113]">
                        <strong className="uppercase text-[10px] tracking-wider text-[#1E6B52] mr-2">
                          {ev.eventType.replace(/_/g, " ")}
                        </strong>
                        {ev.detail}
                      </span>
                      <span className="text-[11px] text-[#8A8780] shrink-0">
                        {formatIndianDateTime(ev.createdAt)} IST
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
