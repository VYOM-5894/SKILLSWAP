"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Building2,
  Check,
  Coins,
  Crown,
  Lock,
  Receipt,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import type { OrderItemType, PaymentOrderView, PricingCatalog } from "@/lib/types";

interface CheckoutDraft {
  itemType: OrderItemType;
  itemRefId: number | null;
  title: string;
  priceInr: number;
  subtitle: string;
}

export default function PricingPage() {
  const { user, refreshUser } = useAuth();
  const [catalog, setCatalog] = useState<PricingCatalog | null>(null);
  const [orders, setOrders] = useState<PaymentOrderView[]>([]);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  const [payMethod, setPayMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<PaymentOrderView | null>(null);
  const [error, setError] = useState("");

  // B2B Campus & Corporate Cohort inquiry form
  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [orgType, setOrgType] = useState<"college" | "company" | "bootcamp">("college");
  const [seatCount, setSeatCount] = useState(60);
  const [goals, setGoals] = useState("");
  const [submittingCohort, setSubmittingCohort] = useState(false);
  const [cohortNotice, setCohortNotice] = useState("");

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/monetization/catalog", { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as {
          catalog: PricingCatalog;
          orders?: PaymentOrderView[];
        };
        setCatalog(d.catalog);
        setOrders(d.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const handleConfirmCheckout = async () => {
    if (!draft) return;
    setProcessing(true);
    setError("");
    try {
      const res = await fetch("/api/monetization/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: draft.itemType,
          itemRefId: draft.itemRefId,
          paymentMethod: payMethod,
        }),
      });
      const d = (await res.json()) as {
        error?: string;
        order?: PaymentOrderView;
      };
      if (!res.ok) {
        setError(d.error || "Checkout failed.");
        return;
      }
      if (d.order) {
        setReceipt(d.order);
      }
      setDraft(null);
      await refreshUser();
      await loadCatalog();
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmitCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCohort(true);
    setCohortNotice("");
    setError("");
    try {
      const res = await fetch("/api/cohorts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgName,
          contactName,
          contactEmail,
          orgType,
          seatCount,
          goals,
        }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(d.error || "Could not submit cohort inquiry.");
        return;
      }
      setOrgName("");
      setContactName("");
      setContactEmail("");
      setGoals("");
      setCohortNotice(
        "Cohort proposal submitted! Our partnerships team can review it live inside Admin Command."
      );
    } finally {
      setSubmittingCohort(false);
    }
  };

  if (loading || !catalog) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="surface-3d rounded-3xl h-72 animate-pulse" />
      </div>
    );
  }

  const proPrice =
    billingCycle === "monthly" ? catalog.proMonthlyInr : catalog.proYearlyInr;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#1E6B52] mb-1">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Zero-Paywall Core · Sustainable Creator Economy</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            Free Forever to Swap. Pro When You Scale.
          </h1>
          <p className="mt-2 text-sm text-[#5C5B57] leading-relaxed">
            Every core 1-on-1 skill swap, mutual matching, and escrow teaching streak stays{" "}
            <strong className="text-[#111113]">₹0 forever</strong>. Pay only if you want priority
            visibility, instant escrow top-ups without teaching first, group workshops, or campus cohorts.
          </p>
        </div>

        <div className="inline-flex rounded-full border border-[#DFD9CE] bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setBillingCycle("monthly")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
              billingCycle === "monthly"
                ? "bg-[#111113] text-[#FAF8F4]"
                : "text-[#5C5B57] hover:text-[#111113]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("yearly")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
              billingCycle === "yearly"
                ? "bg-[#1E6B52] text-white"
                : "text-[#5C5B57] hover:text-[#111113]"
            }`}
          >
            Yearly (Save 33%)
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-[#FCECE8] border border-[#E8B8AC] px-4 py-3 text-xs font-medium text-[#9B3B22]">
          {error}
        </div>
      )}

      {receipt && (
        <div className="rounded-3xl bg-[#EEF6F2] border border-[#C6E0D5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Receipt className="h-5 w-5 text-[#1E6B52] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#111113]">
                Payment Confirmed · {receipt.itemLabel}
              </p>
              <p className="text-xs text-[#5C5B57] mt-0.5">
                Order <span className="font-mono">{receipt.orderRef}</span> · ₹{receipt.amountInr} via{" "}
                {receipt.paymentMethod.toUpperCase()}
                {receipt.creditsGranted > 0 ? ` (+${receipt.creditsGranted} credits added)` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReceipt(null)}
            className="btn-3d-secondary rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer self-start"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tier Comparison Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Free Core Card */}
        <div className="lg:col-span-6 surface-3d rounded-3xl p-7 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#F2EFE9] border border-[#DFD9CE] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                Standard Peer Tier
              </span>
              {user?.planTier === "free" && (
                <span className="text-[11px] font-semibold text-[#1E6B52]">Current Plan</span>
              )}
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-5xl text-[#111113]">₹0</span>
              <span className="text-xs text-[#5C5B57]">/ forever · earn credits by teaching</span>
            </div>
            <p className="mt-2 text-xs text-[#5C5B57] leading-relaxed">
              Built so any student, hobbyist, or professional across India can learn and teach
              without credit cards or commissions.
            </p>

            <ul className="mt-5 space-y-2.5 text-xs text-[#111113]">
              {[
                "Unlimited skills you can offer and want on your profile",
                "Unlimited 1-on-1 mutual swaps & built-in private chat",
                `Up to ${catalog.freeBoardPostLimit} active requests on the Live Swap Board`,
                "Dual-verified session tracking + Skill Credit Escrow (+15 bonus)",
                "SkillSwap AI assistant for general Q&A and peer search",
                `Unlock Paid Workshops free once Trust ≥ ${catalog.workshopMinTrust} & Streak ≥ ${catalog.workshopMinStreak}`,
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[#1E6B52] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href={user ? "/explore" : "/register"}
            className="btn-3d-secondary rounded-full py-3 text-center text-xs font-semibold block"
          >
            {user ? "Keep Swapping for ₹0" : "Join Free & Start Swapping"}
          </Link>
        </div>

        {/* Pro Card */}
        <div className="lg:col-span-6 rounded-3xl bg-[#111113] text-[#FAF8F4] p-7 border border-white/10 shadow-xl flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1E6B52] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                <Crown className="h-3 w-3" />
                SkillSwap Pro
              </span>
              {user?.planTier === "pro" && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#6CD4B0]">
                  Active Pro Member
                </span>
              )}
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-5xl">₹{proPrice}</span>
              <span className="text-xs text-white/60">
                / {billingCycle === "monthly" ? "month" : "year (₹100/mo eq.)"}
              </span>
            </div>
            <p className="mt-2 text-xs text-white/70 leading-relaxed">
              Light, affordable productivity boosts for mentors & fast-track learners who want
              priority visibility and verified credentials.
            </p>

            <ul className="mt-5 space-y-2.5 text-xs text-white/90">
              {[
                "Everything in Free Forever + Verified Pro Badge on Discover & Board",
                "Priority ranking boost in Discover & pinned placement on Live Board",
                "Unlimited simultaneous Live Board requests",
                "50% lower reciprocal escrow stake (10 Credits vs 20 Credits)",
                "Immediate access to host paid group Micro-Workshops (keep 85%)",
                "Downloadable Verified Teaching Certificate + AI 4-week Mentor Checklists",
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[#45B992] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!user) {
                setError("Please sign in first to upgrade to SkillSwap Pro.");
                return;
              }
              setDraft({
                itemType: billingCycle === "monthly" ? "pro_monthly" : "pro_yearly",
                itemRefId: null,
                title:
                  billingCycle === "monthly"
                    ? "SkillSwap Pro (30 Days)"
                    : "SkillSwap Pro Annual (365 Days)",
                priceInr: proPrice,
                subtitle: "Verified Badge · Priority Boost · Reduced 10 Cr Escrow Stake",
              });
            }}
            className="btn-3d-white rounded-full py-3 text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <Zap className="h-4 w-4" />
            <span>
              {user?.planTier === "pro"
                ? `Extend Pro (+₹${proPrice})`
                : `Upgrade to Pro · ₹${proPrice}`}
            </span>
          </button>
        </div>
      </div>

      {/* Micro Credit Packs */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1E6B52]">
              Optional Convenience Top-Ups
            </p>
            <h2 className="font-display text-3xl uppercase text-[#111113]">
              Micro Escrow Credit Packs
            </h2>
          </div>
          <p className="text-xs text-[#5C5B57]">
            Busy this week? Top up escrow credits instead of waiting to teach first. Current balance:{" "}
            <strong className="text-[#111113]">{user ? `${user.skillCredits} Cr` : "Sign in"}</strong>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {catalog.creditPacks.map((pack) => (
            <div
              key={pack.id}
              className="surface-3d rounded-3xl p-5 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF6F2] px-2.5 py-0.5 text-[10px] font-semibold text-[#1E6B52]">
                    <Coins className="h-3 w-3" />+{pack.credits} Credits
                  </span>
                  <span className="font-display text-2xl text-[#111113]">₹{pack.priceInr}</span>
                </div>
                <h3 className="mt-3 font-semibold text-sm text-[#111113]">{pack.label}</h3>
                <p className="mt-1 text-xs text-[#5C5B57]">{pack.tagline}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setError("Please sign in first to buy a Skill Credit pack.");
                    return;
                  }
                  setDraft({
                    itemType: "credit_pack",
                    itemRefId: pack.id,
                    title: pack.label,
                    priceInr: pack.priceInr,
                    subtitle: `Credits +${pack.credits} Skill Credits immediately to your account.`,
                  });
                }}
                className="btn-3d-secondary rounded-full py-2 text-xs font-semibold cursor-pointer"
              >
                Top Up ₹{pack.priceInr}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Campus & Corporate B2B Cohorts + Order Receipts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmitCohort}
          className="lg:col-span-7 surface-3d rounded-3xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-[#1E6B52]">
            <Building2 className="h-4 w-4" />
            <span className="text-[11px] font-semibold uppercase tracking-widest">
              Campus &amp; Corporate L&amp;D Cohorts
            </span>
          </div>
          <h2 className="font-display text-2xl text-[#111113]">
            Private Skill-Swap Spaces for Colleges &amp; Teams
          </h2>
          <p className="text-xs text-[#5C5B57]">
            Keep individual students free while funding growth via institutional peer-learning
            cohorts with verified session logs and Admin analytics.
          </p>

          {cohortNotice && (
            <div className="rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] px-3.5 py-2.5 text-xs text-[#185742]">
              {cohortNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="College / Company Name *"
              className="rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            />
            <select
              value={orgType}
              onChange={(e) => setOrgType(e.target.value as "college" | "company" | "bootcamp")}
              className="rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            >
              <option value="college">College / Student Club</option>
              <option value="company">Company L&amp;D Team</option>
              <option value="bootcamp">Bootcamp / Community</option>
            </select>
            <input
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Your Full Name *"
              className="rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            />
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Official Email *"
              className="rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Estimated Seats
              </label>
              <input
                type="number"
                min={10}
                max={5000}
                value={seatCount}
                onChange={(e) => setSeatCount(Number(e.target.value))}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Skills / Cohort Goal
              </label>
              <input
                type="text"
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                placeholder="e.g. Final-year Design <-> Full-Stack peer mentorship"
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submittingCohort}
            className="btn-3d-primary rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {submittingCohort ? "Submitting..." : "Request Cohort Setup"}
          </button>
        </form>

        {/* Recent Receipts */}
        <div className="lg:col-span-5 surface-3d rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-[#111113]">Your Billing History</h2>
            <Link
              href="/workshops"
              className="text-xs font-semibold text-[#1E6B52] hover:underline"
            >
              Browse Workshops →
            </Link>
          </div>
          {!user ? (
            <p className="text-xs text-[#5C5B57]">
              Sign in to view your Pro subscription status and payment receipts.
            </p>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-4 text-xs text-[#5C5B57]">
              <p className="font-semibold text-[#111113]">₹0 spent so far</p>
              <p className="mt-1">
                You are enjoying free core swaps! Any Pro upgrades, credit top-ups, or workshop
                tickets appear here with GST-ready receipts.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3 text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-[#111113]">{ord.itemLabel}</p>
                    <p className="text-[10px] font-mono text-[#5C5B57]">
                      {ord.orderRef} · {ord.paymentMethod.toUpperCase()}
                    </p>
                  </div>
                  <span className="font-display text-lg text-[#1E6B52] shrink-0">
                    ₹{ord.amountInr}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Checkout Modal */}
      {draft && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-3d rounded-3xl max-w-md w-full p-6 space-y-4 bg-[#FAF8F4]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#1E6B52]">
                  Instant Checkout (Sandbox UPI / Card)
                </p>
                <h3 className="font-display text-2xl text-[#111113] mt-0.5">{draft.title}</h3>
              </div>
              <span className="font-display text-3xl text-[#111113]">₹{draft.priceInr}</span>
            </div>

            <p className="text-xs text-[#5C5B57]">{draft.subtitle}</p>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1.5">
                Select Payment Method
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["upi", "UPI (GPay/PhonePe)"],
                    ["card", "Debit / Credit Card"],
                    ["netbanking", "NetBanking"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPayMethod(id)}
                    className={`rounded-2xl border px-2 py-2.5 text-[11px] font-semibold cursor-pointer ${
                      payMethod === id
                        ? "border-[#1E6B52] bg-[#EEF6F2] text-[#1E6B52]"
                        : "border-[#DFD9CE] bg-white text-[#5C5B57]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E5E1D8] p-3 text-[11px] text-[#5C5B57] flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1E6B52] shrink-0 mt-0.5" />
              <span>
                Zero hidden auto-debits. Live deployment connects cleanly to Razorpay / Stripe India
                webhooks via the same idempotent order ledger.
              </span>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="flex-1 btn-3d-secondary rounded-full py-2.5 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={() => void handleConfirmCheckout()}
                className="flex-1 btn-3d-primary rounded-full py-2.5 text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{processing ? "Processing..." : `Pay ₹${draft.priceInr}`}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
