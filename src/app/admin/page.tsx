"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Database,
  Download,
  Lock,
  Play,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import type {
  BoardRequestView,
  CohortInquiryView,
  PaymentOrderView,
} from "@/lib/types";

type AdminTab = "matrix" | "users" | "control" | "database";

interface OverviewData {
  runtime: {
    uptimeSeconds: number;
    totalTrackedRequests: number;
    serverErrors: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    heapUsedMb: number;
    rssMb: number;
    dbSizeKb: number;
    recentSamples: Array<{
      route: string;
      durationMs: number;
      status: number;
      ts: number;
    }>;
  };
  kpis: {
    totalUsers: number;
    adminCount: number;
    probationUsers: number;
    restrictedUsers: number;
    avgTrustScore: number;
    totalCreditsCirculating: number;
    totalSwaps: number;
    pendingSwaps: number;
    activeSwaps: number;
    completedSwaps: number;
    totalBoardRequests: number;
    liveBoardActive: number;
    boardBothAccepted: number;
    totalSessions: number;
    verifiedSessions: number;
    scheduledSessions: number;
    missedSessions: number;
    lockedEscrowCredits: number;
  };
  topSkills: Array<{
    name: string;
    category: string;
    offers: number;
    wants: number;
  }>;
  revenue: {
    grossGmvInr: number;
    netPlatformRevenueInr: number;
    proRevenueInr: number;
    creditPackRevenueInr: number;
    workshopCommissionInr: number;
    creatorPayoutsInr: number;
    paidOrdersCount: number;
    activeProUsers: number;
    proConversionRatePct: number;
    openWorkshopsCount: number;
    cohortLeadsCount: number;
  };
  recentOrders: PaymentOrderView[];
  cohortInquiries: CohortInquiryView[];
  recentAudit: Array<{
    id: number;
    userId: number;
    userName: string;
    eventType: string;
    creditDelta: number;
    trustDelta: number;
    detail: string;
    createdAt: string;
  }>;
  settings: Record<string, string>;
  tables: Array<{
    name: string;
    rowCount: number;
    columns: string[];
  }>;
}

interface AdminUserRow {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
  location: string;
  trustScore: number;
  skillCredits: number;
  teachingStreak: number;
  defaultsCount: number;
  restrictedUntil: string | null;
}

export default function AdminPortalPage() {
  const { user, loading, refreshUser } = useAuth();
  const [adminEmail, setAdminEmail] = useState("admin@skillswap.in");
  const [adminPassword, setAdminPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState("");
  const [tab, setTab] = useState<AdminTab>("matrix");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userQuery, setUserQuery] = useState("");
  const [liveBoard, setLiveBoard] = useState<BoardRequestView[]>([]);

  // Website Control state
  const [bannerText, setBannerText] = useState("");
  const [maintenanceMode, setMaintenanceMode] = useState("off");
  const [allowReg, setAllowReg] = useState("true");
  const [proMonthlyInput, setProMonthlyInput] = useState("149");
  const [workshopFeeInput, setWorkshopFeeInput] = useState("15");
  const [freeBoardLimitInput, setFreeBoardLimitInput] = useState("3");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Database Explorer & SQL Console state
  const [selectedTable, setSelectedTable] = useState("users");
  const [tableRows, setTableRows] = useState<Array<Record<string, unknown>>>([]);
  const [tableTotal, setTableTotal] = useState(0);
  const [sqlInput, setSqlInput] = useState(
    "SELECT id, name, email, role, trust_score, skill_credits FROM users ORDER BY id DESC LIMIT 20"
  );
  const [allowWriteSql, setAllowWriteSql] = useState(false);
  const [sqlResult, setSqlResult] = useState<{
    columns: string[];
    rows: Array<Record<string, unknown>>;
    durationMs: number;
  } | null>(null);

  const loadOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as OverviewData;
      setOverview(data);
      setBannerText(data.settings.announcement_banner || "");
      setMaintenanceMode(data.settings.maintenance_mode || "off");
      setAllowReg(data.settings.allow_registrations || "true");
      setProMonthlyInput(data.settings.pro_monthly_inr || "149");
      setWorkshopFeeInput(data.settings.workshop_fee_percent || "15");
      setFreeBoardLimitInput(data.settings.free_board_post_limit || "3");
    }
  }, []);

  const loadUsers = useCallback(async () => {
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(userQuery)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { users: AdminUserRow[] };
      setUsers(data.users);
    }
  }, [userQuery]);

  const loadTableRows = useCallback(async (tbl: string) => {
    const res = await fetch(`/api/admin/sql?table=${encodeURIComponent(tbl)}&limit=25`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        rows: Array<Record<string, unknown>>;
        total: number;
      };
      setTableRows(data.rows);
      setTableTotal(data.total);
    }
  }, []);

  const loadBoard = useCallback(async () => {
    const res = await fetch("/api/board", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { requests: BoardRequestView[] };
      setLiveBoard(data.requests);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "admin") {
      void loadOverview();
      void loadUsers();
      void loadBoard();
      void loadTableRows(selectedTable);
    }
  }, [user, loadOverview, loadUsers, loadBoard, loadTableRows, selectedTable]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="surface-3d rounded-3xl h-72 animate-pulse" />
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    const handleAdminSignIn = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError("");
      setSigningIn(true);
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: adminEmail, password: adminPassword }),
        });
        const data = (await res.json()) as { error?: string; user?: { role?: string } };
        if (!res.ok) {
          setAuthError(data.error || "Invalid administrator credentials.");
          return;
        }
        if (data.user?.role !== "admin") {
          setAuthError("That account does not have administrator privileges.");
          return;
        }
        await refreshUser();
      } finally {
        setSigningIn(false);
      }
    };

    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="surface-3d rounded-3xl p-8 space-y-5">
          <div className="text-center space-y-2">
            <ShieldAlert className="h-10 w-10 text-[#1E6B52] mx-auto" />
            <h1 className="font-display text-4xl text-[#111113]">
              Admin Portal Sign-In
            </h1>
            <p className="text-xs text-[#5C5B57] leading-relaxed">
              {user
                ? `Signed in as ${user.name} (${user.role}). Sign in with administrator credentials to access database, revenue & site controls.`
                : "Enter administrator credentials to open SkillSwap Platform Governance."}
            </p>
          </div>

          <form onSubmit={handleAdminSignIn} className="space-y-3">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Admin Password
              </label>
              <input
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            {authError && (
              <p className="rounded-xl bg-[#FCECE8] border border-[#E8B8AC] px-3 py-2 text-xs text-[#9B3B22]">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={signingIn}
              className="w-full btn-3d-primary rounded-full py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {signingIn ? "Verifying..." : "Open Admin Command Portal"}
            </button>
          </form>

          <div className="pt-2 border-t border-[#E5E1D8] flex items-center justify-between text-xs text-[#5C5B57]">
            <span>Default admin: admin@skillswap.in</span>
            <Link href="/" className="font-semibold text-[#1E6B52] hover:underline">
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveSetting = async (key: string, value: string) => {
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    if (res.ok) {
      setNotice(`Updated site setting "${key}".`);
      await loadOverview();
    } else {
      const d = (await res.json()) as { error?: string };
      setError(d.error || "Failed to update setting.");
    }
  };

  const handleUserAction = async (
    targetUserId: number,
    payload: Record<string, unknown>
  ) => {
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId, ...payload }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(d.error || "User action failed.");
      return;
    }
    setNotice("User governance action applied.");
    await loadUsers();
    await loadOverview();
  };

  const handleRunSql = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/sql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sql: sqlInput, allowWrite: allowWriteSql }),
    });
    const d = (await res.json()) as {
      error?: string;
      columns?: string[];
      rows?: Array<Record<string, unknown>>;
      durationMs?: number;
    };
    if (!res.ok) {
      setError(d.error || "SQL failed.");
      return;
    }
    setSqlResult({
      columns: d.columns || [],
      rows: d.rows || [],
      durationMs: d.durationMs || 0,
    });
    await loadTableRows(selectedTable);
    await loadOverview();
  };

  const handleForceWithdrawBoard = async (boardWithdrawId: number) => {
    await fetch("/api/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ boardWithdrawId }),
    });
    setNotice(`Removed live request #${boardWithdrawId} from Live Dashboard.`);
    await loadBoard();
    await loadOverview();
  };

  const handleCohortStatus = async (
    cohortId: number,
    cohortStatus: "new" | "contacted" | "active"
  ) => {
    await fetch("/api/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cohortId, cohortStatus }),
    });
    setNotice(`Updated cohort inquiry #${cohortId} to ${cohortStatus}.`);
    await loadOverview();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1E6B52] mb-1">
            Root Operations · Platform Governance
          </p>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            Admin Command Portal
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadOverview();
              void loadUsers();
              void loadBoard();
              void loadTableRows(selectedTable);
            }}
            className="btn-3d-secondary rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Telemetry
          </button>
          <a
            href="/api/admin/export"
            className="btn-3d-primary rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Export DB JSON
          </a>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-full bg-[#F2EFE9] border border-[#E5E1D8] p-1 w-fit">
        {(
          [
            ["matrix", "Performance Matrix", BarChart3],
            ["users", "Users & Trust Control", Users],
            ["control", "Website & Board Control", Settings],
            ["database", "Database & SQL Console", Database],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              tab === id
                ? "bg-[#111113] text-[#FAF8F4]"
                : "text-[#5C5B57] hover:text-[#111113]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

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

      {/* TAB 1: PERFORMANCE MATRIX */}
      {tab === "matrix" && overview && (
        <div className="space-y-6">
          {/* Runtime & Latency Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="surface-3d rounded-2xl p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                API Avg / P95 Latency
              </p>
              <p className="font-display text-3xl text-[#111113] mt-1">
                {overview.runtime.avgLatencyMs}ms / {overview.runtime.p95LatencyMs}ms
              </p>
              <p className="text-[11px] text-[#1E6B52] mt-0.5">
                {overview.runtime.totalTrackedRequests} requests · {overview.runtime.serverErrors} errors
              </p>
            </div>

            <div className="surface-3d rounded-2xl p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                Node Memory &amp; DB Size
              </p>
              <p className="font-display text-3xl text-[#111113] mt-1">
                {overview.runtime.heapUsedMb} MB
              </p>
              <p className="text-[11px] text-[#5C5B57] mt-0.5">
                RSS {overview.runtime.rssMb} MB · SQLite {overview.runtime.dbSizeKb} KB
              </p>
            </div>

            <div className="surface-3d rounded-2xl p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                Community &amp; Trust
              </p>
              <p className="font-display text-3xl text-[#111113] mt-1">
                {overview.kpis.totalUsers} Users
              </p>
              <p className="text-[11px] text-[#1E6B52] mt-0.5">
                Avg Trust {overview.kpis.avgTrustScore}/100 · {overview.kpis.restrictedUsers} restricted
              </p>
            </div>

            <div className="surface-3d rounded-2xl p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                Swaps &amp; Escrow
              </p>
              <p className="font-display text-3xl text-[#1E6B52] mt-1">
                {overview.kpis.lockedEscrowCredits} Cr
              </p>
              <p className="text-[11px] text-[#5C5B57] mt-0.5">
                {overview.kpis.activeSwaps} active · {overview.kpis.verifiedSessions} verified lessons
              </p>
            </div>
          </div>

          {/* Revenue & Monetization Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#111113] text-[#FAF8F4] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                Net Platform Revenue
              </p>
              <p className="font-display text-3xl mt-1 text-[#6CD4B0]">
                ₹{overview.revenue.netPlatformRevenueInr}
              </p>
              <p className="text-[11px] text-white/70 mt-0.5">
                GMV ₹{overview.revenue.grossGmvInr} · {overview.revenue.paidOrdersCount} orders
              </p>
            </div>

            <div className="surface-3d rounded-2xl p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                Active Pro Members
              </p>
              <p className="font-display text-3xl text-[#111113] mt-1">
                {overview.revenue.activeProUsers} ({overview.revenue.proConversionRatePct}%)
              </p>
              <p className="text-[11px] text-[#1E6B52] mt-0.5">
                Pro rev ₹{overview.revenue.proRevenueInr} · Packs ₹{overview.revenue.creditPackRevenueInr}
              </p>
            </div>

            <div className="surface-3d rounded-2xl p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                Workshops &amp; Mentor Payouts
              </p>
              <p className="font-display text-3xl text-[#111113] mt-1">
                ₹{overview.revenue.creatorPayoutsInr}
              </p>
              <p className="text-[11px] text-[#5C5B57] mt-0.5">
                {overview.revenue.openWorkshopsCount} live clinics · Fee rev ₹{overview.revenue.workshopCommissionInr}
              </p>
            </div>

            <div className="surface-3d rounded-2xl p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
                B2B Cohort Leads
              </p>
              <p className="font-display text-3xl text-[#1E6B52] mt-1">
                {overview.revenue.cohortLeadsCount}
              </p>
              <p className="text-[11px] text-[#5C5B57] mt-0.5">
                Colleges, companies &amp; bootcamps
              </p>
            </div>
          </div>

          {/* Revenue Orders & Cohort Leads */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 surface-3d rounded-3xl p-6 space-y-3">
              <h2 className="font-display text-2xl text-[#111113]">Recent Payment Orders</h2>
              {overview.recentOrders.length === 0 ? (
                <p className="text-xs text-[#8A8780]">
                  No orders settled yet. Test upgrades &amp; top-ups in /pricing or /workshops.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {overview.recentOrders.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-xl bg-[#FAF8F4] border border-[#E5E1D8] px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-semibold text-[#111113]">
                          {o.userName} · {o.itemLabel}
                        </p>
                        <p className="text-[10px] font-mono text-[#5C5B57]">
                          {o.orderRef} · Platform ₹{o.platformFeeInr} / Mentor ₹{o.creatorPayoutInr}
                        </p>
                      </div>
                      <span className="font-display text-lg text-[#1E6B52]">₹{o.amountInr}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 surface-3d rounded-3xl p-6 space-y-3">
              <h2 className="font-display text-2xl text-[#111113]">Campus &amp; Corporate Leads</h2>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {overview.cohortInquiries.map((ci) => (
                  <div
                    key={ci.id}
                    className="rounded-xl bg-[#FAF8F4] border border-[#E5E1D8] px-3 py-2 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-[#111113]">
                        {ci.orgName} ({ci.seatCount} seats)
                      </p>
                      <p className="text-[11px] text-[#5C5B57]">
                        {ci.contactName} · {ci.contactEmail}
                      </p>
                    </div>
                    <select
                      value={ci.status}
                      onChange={(e) =>
                        void handleCohortStatus(
                          ci.id,
                          e.target.value as "new" | "contacted" | "active"
                        )
                      }
                      className="rounded-full border border-[#DFD9CE] bg-white px-2.5 py-1 text-[10px] font-semibold"
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="active">Active Cohort</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Secondary Matrix + Top Skills */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 surface-3d rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-2xl text-[#111113]">
                Skill Supply vs. Demand Matrix
              </h2>
              <div className="space-y-3">
                {overview.topSkills.map((sk) => {
                  const maxVal = Math.max(
                    1,
                    ...overview.topSkills.map((x) => Math.max(x.offers, x.wants))
                  );
                  return (
                    <div key={sk.name} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-[#111113]">
                          {sk.name} <span className="text-[#8A8780]">({sk.category})</span>
                        </span>
                        <span className="text-[#5C5B57]">
                          {sk.offers} teach · {sk.wants} want
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 h-2">
                        <div className="rounded-full bg-[#F2EFE9] overflow-hidden">
                          <div
                            className="h-full bg-[#111113]"
                            style={{ width: `${(sk.offers / maxVal) * 100}%` }}
                          />
                        </div>
                        <div className="rounded-full bg-[#EEF6F2] overflow-hidden">
                          <div
                            className="h-full bg-[#1E6B52]"
                            style={{ width: `${(sk.wants / maxVal) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 surface-3d rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl text-[#111113]">
                  Live Telemetry &amp; Audit Stream
                </h2>
                <span className="text-[11px] font-mono text-[#1E6B52] flex items-center gap-1">
                  <Activity className="h-3.5 w-3.5" />
                  Uptime {overview.runtime.uptimeSeconds}s
                </span>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {overview.recentAudit.length === 0 ? (
                  <p className="text-xs text-[#8A8780]">No audit events yet.</p>
                ) : (
                  overview.recentAudit.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl bg-[#FAF8F4] border border-[#ECE8DF] px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <span>
                        <strong>{ev.userName}</strong>: {ev.detail}
                      </span>
                      <span className="font-mono text-[10px] text-[#5C5B57] shrink-0">
                        {ev.eventType}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USERS & TRUST GOVERNANCE */}
      {tab === "users" && (
        <div className="surface-3d rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-[#111113]">
              User Governance &amp; Moderation
            </h2>
            <div className="relative sm:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8A8780]" />
              <input
                type="text"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Search users by name, email, city..."
                className="w-full rounded-full border border-[#DFD9CE] bg-white pl-9 pr-4 py-2 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-[10px] uppercase tracking-wider text-[#5C5B57]">
                  <th className="py-3 pr-3">User</th>
                  <th className="py-3 px-3">City</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Trust / Credits</th>
                  <th className="py-3 px-3">Defaults</th>
                  <th className="py-3 pl-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#111113]">{u.name}</p>
                      <p className="text-[11px] text-[#5C5B57]">{u.email}</p>
                    </td>
                    <td className="py-3 px-3 text-[#5C5B57]">{u.location}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          u.role === "admin"
                            ? "bg-[#111113] text-white"
                            : "bg-[#F2EFE9] text-[#5C5B57]"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <span className="font-semibold text-[#111113]">{u.trustScore}/100</span>{" "}
                      · <span className="text-[#1E6B52]">{u.skillCredits} Cr</span>
                    </td>
                    <td className="py-3 px-3">
                      {u.defaultsCount}
                      {u.restrictedUntil ? (
                        <span className="ml-1.5 rounded-full bg-[#FCECE8] px-2 py-0.5 text-[10px] text-[#9B3B22]">
                          Restricted
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 pl-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void handleUserAction(u.id, {
                            type: "adjust",
                            trustScore: Math.min(100, u.trustScore + 10),
                            skillCredits: u.skillCredits + 20,
                          })
                        }
                        className="rounded-full border border-[#C6E0D5] bg-[#EEF6F2] px-2.5 py-1 text-[10px] font-semibold text-[#1E6B52] cursor-pointer"
                      >
                        +10 Trust / +20 Cr
                      </button>
                      {u.restrictedUntil ? (
                        <button
                          type="button"
                          onClick={() =>
                            void handleUserAction(u.id, { type: "unrestrict" })
                          }
                          className="rounded-full border border-[#DFD9CE] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#111113] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Unlock className="h-3 w-3" />
                          Unrestrict
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void handleUserAction(u.id, { type: "restrict_7d" })
                          }
                          className="rounded-full border border-[#E8B8AC] bg-[#FCECE8] px-2.5 py-1 text-[10px] font-semibold text-[#9B3B22] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Lock className="h-3 w-3" />
                          Freeze 7d
                        </button>
                      )}
                      {u.id !== user.id && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete user ${u.email}?`)) {
                              void handleUserAction(u.id, { type: "delete" });
                            }
                          }}
                          className="rounded-full p-1 text-[#8A8780] hover:text-[#9B3B22] cursor-pointer"
                          title="Delete user"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: WEBSITE & LIVE BOARD CONTROL */}
      {tab === "control" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 surface-3d rounded-3xl p-6 space-y-4 h-fit">
            <h2 className="font-display text-2xl text-[#111113]">
              Global Website Controls
            </h2>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Site-Wide Announcement Banner
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                  placeholder="Leave empty to hide banner..."
                  className="flex-1 rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveSetting("announcement_banner", bannerText)}
                  className="btn-3d-primary rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3.5">
              <div>
                <p className="text-xs font-semibold text-[#111113]">Allow New Registrations</p>
                <p className="text-[11px] text-[#5C5B57]">
                  Toggle whether new users can create accounts.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleSaveSetting(
                    "allow_registrations",
                    allowReg === "true" ? "false" : "true"
                  )
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  allowReg === "true" ? "btn-3d-sage" : "btn-3d-secondary text-[#9B3B22]"
                }`}
              >
                {allowReg === "true" ? "Enabled" : "Paused"}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3.5">
              <div>
                <p className="text-xs font-semibold text-[#111113]">Maintenance Notice Mode</p>
                <p className="text-[11px] text-[#5C5B57]">
                  Displays a maintenance warning bar across the site.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleSaveSetting(
                    "maintenance_mode",
                    maintenanceMode === "on" ? "off" : "on"
                  )
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  maintenanceMode === "on"
                    ? "bg-[#9B3B22] text-white"
                    : "btn-3d-secondary"
                }`}
              >
                {maintenanceMode === "on" ? "ON" : "OFF"}
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-[#111113]">
                Monetization Rates &amp; Free Limits
              </p>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <label className="block text-[10px] text-[#5C5B57] mb-0.5">Pro (₹/mo)</label>
                  <input
                    type="number"
                    value={proMonthlyInput}
                    onChange={(e) => setProMonthlyInput(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD9CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#5C5B57] mb-0.5">Clinic Fee %</label>
                  <input
                    type="number"
                    value={workshopFeeInput}
                    onChange={(e) => setWorkshopFeeInput(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD9CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#5C5B57] mb-0.5">Free Board Cap</label>
                  <input
                    type="number"
                    value={freeBoardLimitInput}
                    onChange={(e) => setFreeBoardLimitInput(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD9CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await handleSaveSetting("pro_monthly_inr", proMonthlyInput);
                  await handleSaveSetting("workshop_fee_percent", workshopFeeInput);
                  await handleSaveSetting("free_board_post_limit", freeBoardLimitInput);
                }}
                className="btn-3d-primary rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Update Revenue Rules
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 surface-3d rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#111113]">
              Live Swap Board Moderation ({liveBoard.length})
            </h2>
            {liveBoard.length === 0 ? (
              <p className="text-xs text-[#8A8780]">No open requests on the live board.</p>
            ) : (
              <div className="space-y-2.5">
                {liveBoard.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl bg-[#FAF8F4] border border-[#E5E1D8] p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#111113]">
                        #{r.id} · {r.creatorName}: {r.offerSkillName} ⇄ {r.wantSkillName}
                      </p>
                      <p className="text-[11px] text-[#5C5B57]">
                        {r.city} · Status: {r.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleForceWithdrawBoard(r.id)}
                      className="rounded-full border border-[#E8B8AC] bg-[#FCECE8] px-3 py-1.5 text-[11px] font-semibold text-[#9B3B22] cursor-pointer shrink-0"
                    >
                      Force Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DATABASE EXPLORER & SQL CONSOLE */}
      {tab === "database" && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Table Sidebar */}
            <div className="lg:col-span-4 surface-3d rounded-3xl p-5 space-y-2 h-fit">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-2">
                SQLite Tables ({overview.tables.length})
              </p>
              {overview.tables.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setSelectedTable(t.name)}
                  className={`w-full text-left rounded-2xl px-3.5 py-2.5 text-xs flex items-center justify-between cursor-pointer transition-all ${
                    selectedTable === t.name
                      ? "bg-[#111113] text-white"
                      : "bg-[#FAF8F4] text-[#111113] hover:bg-[#EFECE5]"
                  }`}
                >
                  <span className="font-mono font-semibold">{t.name}</span>
                  <span className="text-[11px] opacity-75">{t.rowCount} rows</span>
                </button>
              ))}
            </div>

            {/* Table Rows & SQL Runner */}
            <div className="lg:col-span-8 space-y-6">
              <form onSubmit={handleRunSql} className="surface-3d rounded-3xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#111113]">
                    Direct SQLite Query Console
                  </p>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#5C5B57] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowWriteSql}
                      onChange={(e) => setAllowWriteSql(e.target.checked)}
                    />
                    Allow Write SQL (INSERT/UPDATE/DELETE)
                  </label>
                </div>
                <textarea
                  rows={3}
                  value={sqlInput}
                  onChange={(e) => setSqlInput(e.target.value)}
                  className="w-full rounded-2xl border border-[#DFD9CE] bg-[#0B0B0D] text-[#F5F3EE] font-mono text-xs p-3.5"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="submit"
                    className="btn-3d-sage rounded-full px-5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Execute SQL
                  </button>
                  {sqlResult && (
                    <span className="text-[11px] font-mono text-[#1E6B52]">
                      Returned {sqlResult.rows.length} row(s) in {sqlResult.durationMs}ms
                    </span>
                  )}
                </div>

                {sqlResult && sqlResult.rows.length > 0 && (
                  <div className="overflow-x-auto border border-[#E5E1D8] rounded-2xl">
                    <table className="w-full text-left text-[11px] font-mono">
                      <thead className="bg-[#F2EFE9]">
                        <tr>
                          {sqlResult.columns.map((c) => (
                            <th key={c} className="px-3 py-2 text-[#111113]">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE5] bg-white">
                        {sqlResult.rows.map((r, i) => (
                          <tr key={i}>
                            {sqlResult.columns.map((c) => (
                              <td key={c} className="px-3 py-2 max-w-[220px] truncate">
                                {String(r[c] ?? "")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </form>

              {/* Selected Table Browser */}
              <div className="surface-3d rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#111113]">
                    Table Browser: <span className="font-mono text-[#1E6B52]">{selectedTable}</span> ({tableTotal} rows)
                  </p>
                </div>
                <div className="overflow-x-auto border border-[#E5E1D8] rounded-2xl">
                  {tableRows.length === 0 ? (
                    <p className="p-4 text-xs text-[#8A8780]">Table is empty.</p>
                  ) : (
                    <table className="w-full text-left text-[11px] font-mono">
                      <thead className="bg-[#F2EFE9]">
                        <tr>
                          {Object.keys(tableRows[0]).map((col) => (
                            <th key={col} className="px-3 py-2 text-[#111113]">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE5] bg-white">
                        {tableRows.map((row, idx) => (
                          <tr key={idx}>
                            {Object.keys(tableRows[0]).map((col) => (
                              <td key={col} className="px-3 py-2 max-w-[200px] truncate">
                                {String(row[col] ?? "")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
