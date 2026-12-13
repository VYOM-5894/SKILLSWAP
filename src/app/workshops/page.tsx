"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Calendar,
  CheckCircle2,
  MapPin,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { INDIAN_CITIES } from "@/lib/india";
import type { PricingCatalog, WorkshopView } from "@/lib/types";

const CATEGORIES = [
  "All",
  "Programming",
  "Design",
  "Music",
  "Languages",
  "Culinary",
  "Wellness",
  "Communication",
  "Other",
];

export default function WorkshopsPage() {
  const { user, refreshUser } = useAuth();
  const [workshops, setWorkshops] = useState<WorkshopView[]>([]);
  const [catalog, setCatalog] = useState<PricingCatalog | null>(null);
  const [hostEligibility, setHostEligibility] = useState<{
    eligible: boolean;
    reason: string;
  } | null>(null);
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [bookingId, setBookingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Host workshop drawer state
  const [showHostForm, setShowHostForm] = useState(false);
  const [title, setTitle] = useState("");
  const [skillName, setSkillName] = useState("");
  const [hostCat, setHostCat] = useState("Programming");
  const [city, setCity] = useState<string>(INDIAN_CITIES[0] || "Online (All India · IST)");
  const [scheduledFor, setScheduledFor] = useState("Saturday, 6:00 PM IST");
  const [durationMins, setDurationMins] = useState(75);
  const [priceInr, setPriceInr] = useState(299);
  const [maxSeats, setMaxSeats] = useState(12);
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const loadWorkshops = useCallback(async () => {
    setLoading(true);
    try {
      const qs = category !== "All" ? `?category=${encodeURIComponent(category)}` : "";
      const res = await fetch(`/api/workshops${qs}`, { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as {
          workshops: WorkshopView[];
          catalog: PricingCatalog;
          hostEligibility: { eligible: boolean; reason: string };
        };
        setWorkshops(d.workshops);
        setCatalog(d.catalog);
        setHostEligibility(d.hostEligibility);
      }
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    void loadWorkshops();
  }, [loadWorkshops]);

  const handleBookSeat = async (w: WorkshopView) => {
    if (!user) {
      setError("Please sign in first to book a workshop seat.");
      return;
    }
    setBookingId(w.id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/monetization/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "workshop_seat",
          itemRefId: w.id,
          paymentMethod: "upi",
        }),
      });
      const d = (await res.json()) as {
        error?: string;
        order?: { orderRef: string; creatorPayoutInr: number; platformFeeInr: number };
      };
      if (!res.ok) {
        setError(d.error || "Could not book seat.");
        return;
      }
      setNotice(
        `Seat confirmed for "${w.title}" (${d.order?.orderRef}). ₹${d.order?.creatorPayoutInr} goes to ${w.hostName} · ₹${d.order?.platformFeeInr} platform fee.`
      );
      await refreshUser();
      await loadWorkshops();
    } finally {
      setBookingId(null);
    }
  };

  const handleCreateWorkshop = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/workshops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          skillName,
          category: hostCat,
          city,
          scheduledFor,
          durationMins,
          priceInr,
          maxSeats,
          description,
        }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(d.error || "Could not publish workshop.");
        return;
      }
      setTitle("");
      setSkillName("");
      setDescription("");
      setShowHostForm(false);
      setNotice("Micro-Workshop published! Learners can now reserve seats directly.");
      await loadWorkshops();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#1E6B52] mb-1">
            <Award className="h-3.5 w-3.5" />
            <span>Peer-Led Micro-Workshops · 85% Goes to Mentors</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            Weekend Group Clinics
          </h1>
          <p className="mt-2 text-sm text-[#5C5B57] leading-relaxed">
            Top-rated peers with verified streaks unlock paid group clinics for free (SkillSwap
            keeps only {catalog?.workshopFeePercent ?? 15}% to run the platform). Regular 1-on-1 swaps remain{" "}
            <strong className="text-[#111113]">100% free</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => setShowHostForm((v) => !v)}
            className="btn-3d-primary rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Host a Workshop</span>
          </button>
          <Link
            href="/pricing"
            className="btn-3d-secondary rounded-full px-4 py-2.5 text-xs font-semibold"
          >
            Pro &amp; Credits
          </Link>
        </div>
      </div>

      {hostEligibility && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            hostEligibility.eligible
              ? "bg-[#EEF6F2] border-[#C6E0D5] text-[#185742]"
              : "bg-[#FAF8F4] border-[#E5E1D8] text-[#5C5B57]"
          }`}
        >
          <span>
            <strong>Host Eligibility:</strong> {hostEligibility.reason}
          </span>
          {!hostEligibility.eligible && (
            <Link
              href="/pricing"
              className="text-xs font-semibold text-[#1E6B52] hover:underline shrink-0"
            >
              Unlock immediately with Pro →
            </Link>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-[#FCECE8] border border-[#E8B8AC] px-4 py-3 text-xs font-medium text-[#9B3B22]">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] px-4 py-3 text-xs font-medium text-[#185742]">
          {notice}
        </div>
      )}

      {showHostForm && (
        <form
          onSubmit={handleCreateWorkshop}
          className="surface-3d rounded-3xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-[#111113]">
              Publish Paid Micro-Workshop
            </h2>
            <span className="text-xs text-[#1E6B52] font-semibold">
              You keep {100 - (catalog?.workshopFeePercent ?? 15)}% · Platform keeps{" "}
              {catalog?.workshopFeePercent ?? 15}%
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Workshop Title (e.g. FastAPI Sprint)"
              className="sm:col-span-2 rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            />
            <input
              type="text"
              required
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Core Skill (e.g. Python)"
              className="rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <select
              value={hostCat}
              onChange={(e) => setHostCat(e.target.value)}
              className="rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            >
              {CATEGORIES.filter((c) => c !== "All").map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City / Online (IST)"
              className="rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            />
            <input
              type="text"
              required
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              placeholder="Sunday, 5:00 PM IST"
              className="rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={99}
                max={2999}
                value={priceInr}
                onChange={(e) => setPriceInr(Number(e.target.value))}
                title="Price per seat in INR"
                className="rounded-2xl border border-[#DFD9CE] bg-white px-3 py-2.5 text-xs"
              />
              <input
                type="number"
                min={3}
                max={100}
                value={maxSeats}
                onChange={(e) => setMaxSeats(Number(e.target.value))}
                title="Max seats"
                className="rounded-2xl border border-[#DFD9CE] bg-white px-3 py-2.5 text-xs"
              />
            </div>
          </div>

          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What will participants build or leave with in this session?"
            className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowHostForm(false)}
              className="btn-3d-secondary rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="btn-3d-sage rounded-full px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {creating ? "Publishing..." : "Publish Workshop"}
            </button>
          </div>
        </form>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-all ${
              category === c
                ? "bg-[#111113] text-[#FAF8F4]"
                : "bg-white border border-[#E5E1D8] text-[#5C5B57] hover:text-[#111113]"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Workshop Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="surface-3d rounded-3xl h-64 animate-pulse" />
          ))}
        </div>
      ) : workshops.length === 0 ? (
        <div className="surface-3d rounded-3xl p-8 text-center text-xs text-[#5C5B57]">
          No open workshops match this category yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {workshops.map((w) => {
            const seatsLeft = Math.max(0, w.maxSeats - w.seatsBooked);
            const isHost = user?.id === w.hostId;
            return (
              <div
                key={w.id}
                className="surface-3d rounded-3xl p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-[#EEF6F2] border border-[#C6E0D5] px-2.5 py-0.5 text-[10px] font-semibold text-[#1E6B52]">
                      {w.category} · {w.skillName}
                    </span>
                    <span className="font-display text-2xl text-[#111113]">₹{w.priceInr}</span>
                  </div>

                  <h3 className="font-semibold text-base text-[#111113] leading-snug">
                    {w.title}
                  </h3>

                  <p className="text-xs text-[#5C5B57] leading-relaxed line-clamp-3">
                    {w.description || "Interactive small-cohort peer session."}
                  </p>

                  <div className="space-y-1 text-[11px] text-[#5C5B57] pt-1">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#1E6B52]" />
                      <span>
                        {w.scheduledFor} ({w.durationMins} mins)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{w.city}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        {seatsLeft} of {w.maxSeats} seats left
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E1D8] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-7 w-7 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: w.hostAvatarColor }}
                    >
                      {w.hostName
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)}
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold text-[#111113] leading-none">
                        {w.hostName}
                      </p>
                      <p className="text-[10px] text-[#1E6B52] mt-0.5">
                        Trust {w.hostTrustScore}/100 {w.hostVerified ? "· Pro" : ""}
                      </p>
                    </div>
                  </div>

                  {w.enrolledByViewer ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF6F2] px-3 py-1.5 text-[11px] font-semibold text-[#1E6B52]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Booked
                    </span>
                  ) : isHost ? (
                    <span className="rounded-full bg-[#F2EFE9] px-3 py-1.5 text-[11px] font-semibold text-[#5C5B57]">
                      Hosting
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={seatsLeft === 0 || bookingId === w.id}
                      onClick={() => void handleBookSeat(w)}
                      className="btn-3d-primary rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {seatsLeft === 0
                        ? "Sold Out"
                        : bookingId === w.id
                        ? "Booking..."
                        : `Reserve ₹${w.priceInr}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
