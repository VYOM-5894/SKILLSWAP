"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  UserCheck,
  MessageSquare,
  LogOut,
  Menu,
  X,
  ArrowRight,
  Radio,
  Shield,
  Crown,
  GraduationCap,
} from "lucide-react";
import { useAuth } from "./AuthContext";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, pendingIncomingCount, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [siteBanner, setSiteBanner] = useState("");
  const [maintenance, setMaintenance] = useState(false);

  useEffect(() => {
    fetch("/api/site-config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { announcementBanner?: string; maintenanceMode?: boolean }) => {
        setSiteBanner(d.announcementBanner || "");
        setMaintenance(Boolean(d.maintenanceMode));
      })
      .catch(() => {});
  }, [pathname]);

  const isDarkHeroPage = pathname === "/";

  const navLinks = [
    { href: "/explore", label: "Discover", icon: Compass },
    { href: "/requests", label: "Live Board", icon: Radio },
    { href: "/workshops", label: "Workshops", icon: GraduationCap },
    { href: "/swaps", label: "My Swaps", icon: MessageSquare, badge: pendingIncomingCount },
    { href: "/profile", label: "My Skills", icon: UserCheck },
    { href: "/pricing", label: "Pro", icon: Crown },
  ];

  const docLinks = [
    { href: "/problem", label: "Problem" },
    { href: "/solution", label: "Solution" },
    { href: "/build-brief", label: "Build Brief" },
  ];

  const handleLogout = async () => {
    await logout();
    router.push("/");
    router.refresh();
  };

  return (
    <>
      {(maintenance || siteBanner) && (
        <div className="bg-[#1E6B52] text-white text-center px-4 py-1.5 text-xs font-medium">
          {maintenance ? "Maintenance notice: " : ""}
          {siteBanner || "Scheduled platform maintenance is active."}
        </div>
      )}
      <header
        className={`sticky top-0 z-40 transition-colors border-b ${
          isDarkHeroPage
            ? "bg-[#08080A]/85 border-white/10 text-[#F5F3EE]"
            : "bg-[#FAF8F4]/95 border-[#E5E1D8] text-[#111113]"
        } backdrop-blur-xl`}
      >
        {/* Top Row: Brand Space · Docs & Admin Space · Account Space */}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 sm:px-6">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center transition-transform group-hover:scale-105 ${
                isDarkHeroPage
                  ? "bg-white text-[#08080A]"
                  : "bg-[#111113] text-[#FAF8F4]"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <path
                  d="M6.5 16c2 1.2 4.5.4 5.5-2s-1.5-3.5-.5-6c1-2.5 3.5-3 5.5-1.8"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <path
                  d="M17.5 8c-2-1.2-4.5-.4-5.5 2s1.5 3.5.5 6c-1 2.5-3.5 3-5.5 1.8"
                  stroke="#45B992"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl tracking-tight leading-none whitespace-nowrap">
                SkillSwap
              </span>
              <span
                className={`hidden sm:inline-block text-[10px] font-semibold uppercase tracking-widest whitespace-nowrap ${
                  isDarkHeroPage ? "text-white/50" : "text-[#6D6B65]"
                }`}
              >
                India
              </span>
            </div>
          </Link>

          {/* Right Utility Group: Docs + Admin Portal + User Account */}
          <div className="hidden md:flex items-center gap-5 shrink-0">
            <div
              className={`flex items-center gap-4 pr-5 border-r ${
                isDarkHeroPage ? "border-white/12" : "border-[#E5E1D8]"
              }`}
            >
              {docLinks.map((d) => {
                const active = pathname === d.href;
                return (
                  <Link
                    key={d.href}
                    href={d.href}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? isDarkHeroPage
                          ? "bg-white/15 text-white"
                          : "bg-[#EFECE5] text-[#111113]"
                        : isDarkHeroPage
                        ? "text-white/65 hover:text-white"
                        : "text-[#6D6B65] hover:text-[#111113]"
                    }`}
                  >
                    {d.label}
                  </Link>
                );
              })}

              <Link
                href="/admin"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap border transition-colors ${
                  pathname === "/admin"
                    ? "bg-[#1E6B52] border-[#1E6B52] text-white"
                    : isDarkHeroPage
                    ? "border-white/15 bg-white/[0.06] text-white/85 hover:bg-white/12 hover:text-white"
                    : "border-[#DFD9CE] bg-white text-[#111113] hover:border-[#1E6B52] hover:text-[#1E6B52]"
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Admin Portal</span>
              </Link>
            </div>

            {user ? (
              <div className="flex items-center gap-2.5">
                <Link
                  href="/profile"
                  className={`flex items-center gap-2 rounded-full border pl-1.5 pr-3.5 py-1 transition-colors whitespace-nowrap ${
                    isDarkHeroPage
                      ? "border-white/15 bg-white/[0.06] hover:bg-white/10"
                      : "border-[#E5E1D8] bg-white hover:border-[#111113]/40"
                  }`}
                >
                  <span
                    className="h-6 w-6 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: user.avatarColor }}
                  >
                    {user.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <span className="text-xs font-semibold">
                    {user.name.split(" ")[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className={`rounded-full p-2 transition-colors cursor-pointer ${
                    isDarkHeroPage
                      ? "text-white/60 hover:text-white hover:bg-white/10"
                      : "text-[#6D6B65] hover:text-[#111113] hover:bg-[#EFECE5]"
                  }`}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  href="/login"
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    isDarkHeroPage
                      ? "text-white/75 hover:text-white"
                      : "text-[#5C5B57] hover:text-[#111113]"
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className={`rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                    isDarkHeroPage ? "btn-3d-white" : "btn-3d-primary"
                  }`}
                >
                  <span>Join</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className={`md:hidden rounded-full border p-2 ${
              isDarkHeroPage
                ? "border-white/15 bg-white/10 text-white"
                : "border-[#E5E1D8] bg-white text-[#111113]"
            }`}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Dedicated Equally-Spaced Navigation Strip (Separate Space for Workspace Tabs) */}
        <div
          className={`hidden md:block border-t ${
            isDarkHeroPage ? "border-white/10" : "border-[#E5E1D8]"
          }`}
        >
          <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6">
            <nav
              aria-label="Primary Workspace Navigation"
              className={`mx-auto max-w-4xl grid grid-cols-6 gap-2 rounded-full p-1 border ${
                isDarkHeroPage
                  ? "bg-white/[0.05] border-white/12"
                  : "bg-white border-[#E5E1D8] shadow-sm"
              }`}
            >
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2 lg:px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all ${
                      active
                        ? isDarkHeroPage
                          ? "bg-white text-[#08080A] font-semibold"
                          : "bg-[#111113] text-[#FAF8F4] font-semibold"
                        : isDarkHeroPage
                        ? "text-white/75 hover:text-white hover:bg-white/10"
                        : "text-[#5C5B57] hover:text-[#111113] hover:bg-[#F3EFE8]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {item.badge && item.badge > 0 ? (
                      <span className="ml-0.5 rounded-full bg-[#1E6B52] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div
            className={`md:hidden border-t px-4 py-4 space-y-3 ${
              isDarkHeroPage
                ? "border-white/10 bg-[#0D0D10] text-white"
                : "border-[#E5E1D8] bg-[#FAF8F4] text-[#111113]"
            }`}
          >
            <div className="grid grid-cols-2 gap-2">
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between rounded-2xl border border-current/12 px-3.5 py-2.5 text-xs font-medium hover:bg-current/5"
                >
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="rounded-full bg-[#1E6B52] px-2 py-0.5 text-[10px] text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>

            <div className="pt-2 border-t border-current/10 grid grid-cols-4 gap-2">
              {docLinks.map((d) => (
                <Link
                  key={d.href}
                  href={d.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-current/15 py-2 text-center text-[11px] font-medium"
                >
                  {d.label}
                </Link>
              ))}
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-[#1E6B52] text-white py-2 text-center text-[11px] font-semibold"
              >
                Admin
              </Link>
            </div>

            <div className="pt-2 flex gap-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void handleLogout();
                  }}
                  className="w-full btn-3d-secondary rounded-full py-2.5 text-sm font-semibold"
                >
                  Sign out ({user.name})
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 btn-3d-secondary rounded-full py-2.5 text-center text-sm font-semibold"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 btn-3d-primary rounded-full py-2.5 text-center text-sm font-semibold"
                  >
                    Join &amp; Swap
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
