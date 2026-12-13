"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2, Check, Sparkles, ArrowRight, ShieldCheck, Crown } from "lucide-react";
import { INDIAN_CITIES, IST_AVAILABILITY_PRESETS } from "@/lib/india";
import { useAuth } from "@/components/AuthContext";
import { Tilt3DCard } from "@/components/Tilt3DCard";
import type { AccountabilityLogView, SkillLevel, SkillRelationType } from "@/lib/types";

interface CatalogSkill {
  id: number;
  name: string;
  slug: string;
  category: string;
}

const CATEGORIES = [
  "Music",
  "Programming",
  "Design",
  "Languages",
  "Creative",
  "Culinary",
  "Wellness",
  "Communication",
  "Other",
];

export default function ProfilePage() {
  const { user, loading, refreshUser } = useAuth();

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [availability, setAvailability] = useState("");
  const [bio, setBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [catalog, setCatalog] = useState<CatalogSkill[]>([]);
  const [skillName, setSkillName] = useState("");
  const [skillType, setSkillType] = useState<SkillRelationType>("offer");
  const [skillLevel, setSkillLevel] = useState<SkillLevel>("Intermediate");
  const [skillCategory, setSkillCategory] = useState("Programming");
  const [skillNotes, setSkillNotes] = useState("");
  const [addingSkill, setAddingSkill] = useState(false);
  const [skillToast, setSkillToast] = useState("");
  const [error, setError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMessage, setPwMessage] = useState("");
  const [pwError, setPwError] = useState("");
  const [updatingPw, setUpdatingPw] = useState(false);
  const [accountabilityLogs, setAccountabilityLogs] = useState<AccountabilityLogView[]>([]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setLocation(user.location);
      setAvailability(user.availability);
      setBio(user.bio);
    }
  }, [user]);

  useEffect(() => {
    fetch("/api/skills")
      .then((r) => r.json())
      .then((d: { skills?: CatalogSkill[] }) => {
        if (d.skills) setCatalog(d.skills);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    fetch("/api/profile/accountability", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { logs?: AccountabilityLogView[] }) => {
        if (d.logs) setAccountabilityLogs(d.logs);
      })
      .catch(() => {});
  }, [user]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="surface-3d rounded-3xl h-64 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Tilt3DCard className="p-8">
          <h1 className="font-display text-4xl text-[#111113]">
            Sign in to manage your skills
          </h1>
          <p className="text-sm text-[#5C5B57] mt-2 mb-6">
            Add what you can teach and what you want to learn so SkillSwap can
            surface 2-way mutual matches across India.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/login" className="btn-3d-primary rounded-full px-6 py-2.5 text-xs font-semibold">
              Sign in
            </Link>
            <Link href="/register" className="btn-3d-secondary rounded-full px-6 py-2.5 text-xs font-semibold">
              Create Account
            </Link>
          </div>
        </Tilt3DCard>
      </div>
    );
  }

  const readinessSteps =
    (user.offers.length > 0 ? 1 : 0) + (user.wants.length > 0 ? 1 : 0);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, location, availability, bio }),
      });
      if (res.ok) {
        await refreshUser();
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSkillToast("");
    if (!skillName.trim()) {
      setError("Enter a skill name first.");
      return;
    }
    setAddingSkill(true);
    try {
      const res = await fetch("/api/profile/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: skillName,
          type: skillType,
          level: skillLevel,
          category: skillCategory,
          notes: skillNotes,
        }),
      });
      const data = (await res.json()) as { error?: string; addedCount?: number };
      if (!res.ok) {
        setError(data.error || "Failed to add skill.");
        return;
      }
      setSkillName("");
      setSkillNotes("");
      setSkillToast(`Added ${data.addedCount || 1} skill(s) to your profile.`);
      setTimeout(() => setSkillToast(""), 2600);
      await refreshUser();
    } finally {
      setAddingSkill(false);
    }
  };

  const handleQuickAddSkill = async (item: CatalogSkill) => {
    setError("");
    setSkillToast("");
    setAddingSkill(true);
    try {
      const res = await fetch("/api/profile/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: item.name,
          type: skillType,
          level: skillLevel,
          category: item.category,
          notes: "",
        }),
      });
      if (res.ok) {
        setSkillToast(`Added "${item.name}".`);
        setTimeout(() => setSkillToast(""), 2000);
        await refreshUser();
      }
    } finally {
      setAddingSkill(false);
    }
  };

  const handleRemoveSkill = async (userSkillId: number) => {
    await fetch(`/api/profile/skills?id=${userSkillId}`, { method: "DELETE" });
    await refreshUser();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    setPwMessage("");
    setUpdatingPw(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPwError(data.error || "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setPwMessage("Password updated securely.");
    } finally {
      setUpdatingPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#1E6B52] mb-1">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Your Swap Profile</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            Skills &amp; Settings
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href="/pricing"
            className="btn-3d-secondary rounded-full px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Crown className="h-3.5 w-3.5 text-[#1E6B52]" />
            <span>{user.planTier === "pro" ? "Pro Member · Billing" : "Upgrade / Buy Credits"}</span>
          </Link>
          <Link
            href="/explore"
            className="btn-3d-sage rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <span>View Mutual Matches</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Match Readiness Indicator for effortless onboarding */}
      <div className="surface-3d rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#111113]">
            {readinessSteps === 2
              ? "Match Readiness: Complete — 2-way mutual matching is active"
              : "Match Readiness: Add at least 1 skill you teach and 1 skill you want to unlock 2-way matches"}
          </p>
          <p className="text-[11px] text-[#5C5B57] mt-0.5">
            Teaching {user.offers.length} skill(s) · Wanting {user.wants.length} skill(s)
          </p>
        </div>
        <div className="w-full sm:w-44 h-2 rounded-full bg-[#EFECE5] overflow-hidden">
          <div
            className="h-full bg-[#1E6B52] transition-all duration-300"
            style={{ width: `${(readinessSteps / 2) * 100}%` }}
          />
        </div>
      </div>

      {/* Trust, Credits & Accountability Standing */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="surface-3d rounded-2xl p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
            Trust Score
          </p>
          <p className="font-display text-3xl text-[#111113] mt-1">
            {user.trustScore}/100
          </p>
          <p className="text-[11px] text-[#1E6B52] mt-0.5">
            {user.trustScore >= 85 ? "Reliable Mentor" : user.trustScore >= 70 ? "Good Standing" : "Probation (<70)"}
          </p>
        </div>

        <div className="surface-3d rounded-2xl p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
            Skill Credits
          </p>
          <p className="font-display text-3xl text-[#111113] mt-1">
            {user.skillCredits}
          </p>
          <p className="text-[11px] text-[#5C5B57] mt-0.5">
            {user.planTier === "pro" ? "10 staked/swap (Pro -50%)" : "20 staked per active swap"} ·{" "}
            <Link href="/pricing" className="text-[#1E6B52] font-semibold hover:underline">
              Top up
            </Link>
          </p>
        </div>

        <div className="surface-3d rounded-2xl p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
            Teaching Streak
          </p>
          <p className="font-display text-3xl text-[#1E6B52] mt-1">
            {user.teachingStreak}
          </p>
          <p className="text-[11px] text-[#5C5B57] mt-0.5">
            Dual-verified sessions
          </p>
        </div>

        <div className="surface-3d rounded-2xl p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57]">
            Plan &amp; Standing
          </p>
          <p className="font-display text-3xl text-[#111113] mt-1">
            {user.planTier === "pro" ? "PRO" : "FREE"}
          </p>
          <p className="text-[11px] text-[#5C5B57] mt-0.5">
            {user.defaultsCount} defaults ·{" "}
            {user.restrictedUntil ? "Cooldown active" : user.verifiedBadge ? "Verified Mentor" : "₹0 Core Swaps"}
          </p>
        </div>
      </div>

      {(user.planTier === "pro" || user.teachingStreak >= 3) && (
        <div className="rounded-3xl bg-[#111113] text-[#FAF8F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/10">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#6CD4B0]">
              Verified SkillSwap Teaching Credential
            </p>
            <p className="text-sm font-semibold mt-1">
              {user.name} · Trust {user.trustScore}/100 · {user.teachingStreak} Verified Sessions · Offers:{" "}
              {user.offers.map((o) => o.name).join(", ") || "Multi-Skill Mentor"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-3d-white rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Print Certificate
            </button>
            <Link
              href="/workshops"
              className="rounded-full bg-[#1E6B52] text-white px-4 py-2 text-xs font-semibold"
            >
              Host Workshop
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Profile Details + Security */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSaveProfile}
            className="surface-3d rounded-3xl p-6 space-y-4 h-fit"
          >
            <h2 className="font-semibold text-base text-[#111113]">
              About You (India · IST)
            </h2>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Indian City / Format
              </label>
              <input
                type="text"
                list="indian-cities"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Bengaluru (or Online)"
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              />
              <datalist id="indian-cities">
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={`${c} (or Online)`} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Availability (IST)
              </label>
              <input
                type="text"
                list="ist-slots"
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                placeholder="e.g. Weekday Evenings (7–9 PM IST)"
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              />
              <datalist id="ist-slots">
                {IST_AVAILABILITY_PRESETS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Short Bio
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full btn-3d-primary rounded-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <Check className="h-4 w-4" />
                  Saved!
                </>
              ) : savingProfile ? (
                "Saving..."
              ) : (
                "Save Profile Details"
              )}
            </button>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="surface-3d rounded-3xl p-6 space-y-3.5"
          >
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#1E6B52]">
              <ShieldCheck className="h-4 w-4" />
              <span>Account Security</span>
            </div>
            <h3 className="font-semibold text-base text-[#111113]">Change Password</h3>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              required
              className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2 text-sm"
            />
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ chars, letter & number)"
              required
              className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2 text-sm"
            />
            {pwError && <p className="text-xs font-medium text-[#9B3B22]">{pwError}</p>}
            {pwMessage && <p className="text-xs font-medium text-[#1E6B52]">{pwMessage}</p>}
            <button
              type="submit"
              disabled={updatingPw}
              className="w-full btn-3d-secondary rounded-full py-2.5 text-xs font-semibold cursor-pointer"
            >
              {updatingPw ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>

        {/* Right: Unlimited Skills Builder */}
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={handleAddSkill} className="surface-3d rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-base text-[#111113]">
                Add Unlimited Skills
              </h2>
              <span className="rounded-full bg-[#F2EFE9] px-3 py-1 text-[11px] font-medium text-[#5C5B57]">
                Separate multiple with commas
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 surface-3d-inset p-1.5 rounded-full">
              <button
                type="button"
                onClick={() => setSkillType("offer")}
                className={`rounded-full py-2 text-xs font-semibold cursor-pointer transition-all ${
                  skillType === "offer"
                    ? "bg-[#111113] text-white"
                    : "text-[#5C5B57]"
                }`}
              >
                I Can Teach (Offer)
              </button>
              <button
                type="button"
                onClick={() => setSkillType("want")}
                className={`rounded-full py-2 text-xs font-semibold cursor-pointer transition-all ${
                  skillType === "want"
                    ? "bg-[#1E6B52] text-white"
                    : "text-[#5C5B57]"
                }`}
              >
                I Want to Learn (Want)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                  Skill Name(s)
                </label>
                <input
                  type="text"
                  list="skill-catalog"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="e.g. Guitar, Tabla"
                  className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3 py-2 text-sm"
                />
                <datalist id="skill-catalog">
                  {catalog.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                  Category
                </label>
                <select
                  value={skillCategory}
                  onChange={(e) => setSkillCategory(e.target.value)}
                  className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                  Level
                </label>
                <select
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                  className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3 py-2 text-sm"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
                Topic Notes (Optional)
              </label>
              <input
                type="text"
                value={skillNotes}
                onChange={(e) => setSkillNotes(e.target.value)}
                placeholder="e.g. Fingerstyle acoustics or Python pandas basics"
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2 text-sm"
              />
            </div>

            {error && <p className="text-xs font-medium text-[#9B3B22]">{error}</p>}
            {skillToast && <p className="text-xs font-medium text-[#1E6B52]">{skillToast}</p>}

            <button
              type="submit"
              disabled={addingSkill}
              className="btn-3d-primary rounded-full px-5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {addingSkill ? "Adding..." : "Add to My Profile"}
            </button>

            {catalog.length > 0 && (
              <div className="pt-2 border-t border-[#ECE8DF]">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8780] mb-2">
                  Quick-add to {skillType === "offer" ? "Skills I Teach" : "Skills I Want"}:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {catalog.slice(0, 12).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={addingSkill}
                      onClick={() => void handleQuickAddSkill(item)}
                      className="rounded-full border border-[#DFD9CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5C5B57] hover:border-[#111113] hover:text-[#111113] cursor-pointer"
                    >
                      + {item.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>

          {/* Offers & Wants Lists */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="surface-3d rounded-3xl p-5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#111113] mb-3">
                Skills I Teach ({user.offers.length})
              </h3>
              <div className="space-y-2">
                {user.offers.length === 0 ? (
                  <p className="text-xs text-[#8A8780]">No offered skills added yet.</p>
                ) : (
                  user.offers.map((sk) => (
                    <div
                      key={sk.id}
                      className="rounded-2xl bg-[#F7F5F0] border border-[#E5E1D8] p-3 flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#111113]">{sk.name}</p>
                        <p className="text-[11px] text-[#5C5B57]">
                          {sk.level} · {sk.category}
                        </p>
                        {sk.notes && (
                          <p className="text-xs text-[#5C5B57] mt-1">{sk.notes}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveSkill(sk.id)}
                        className="text-[#8A8780] hover:text-[#9B3B22] p-1 cursor-pointer"
                        title="Remove skill"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="surface-3d rounded-3xl p-5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#1E6B52] mb-3">
                Skills I Want ({user.wants.length})
              </h3>
              <div className="space-y-2">
                {user.wants.length === 0 ? (
                  <p className="text-xs text-[#8A8780]">No wanted skills added yet.</p>
                ) : (
                  user.wants.map((sk) => (
                    <div
                      key={sk.id}
                      className="rounded-2xl bg-[#EEF6F2] border border-[#C6E0D5] p-3 flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#111113]">{sk.name}</p>
                        <p className="text-[11px] text-[#1E6B52]">
                          Goal: {sk.level} · {sk.category}
                        </p>
                        {sk.notes && (
                          <p className="text-xs text-[#5C5B57] mt-1">{sk.notes}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveSkill(sk.id)}
                        className="text-[#8A8780] hover:text-[#9B3B22] p-1 cursor-pointer"
                        title="Remove skill"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Recent Accountability Ledger */}
          <div className="surface-3d rounded-3xl p-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-3">
              Accountability &amp; Credit Ledger
            </h3>
            {accountabilityLogs.length === 0 ? (
              <p className="text-xs text-[#8A8780]">
                No escrow or session verification events yet. Accept a swap to start tracking.
              </p>
            ) : (
              <div className="space-y-2">
                {accountabilityLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl bg-[#FAF8F4] border border-[#ECE8DF] px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-[#111113]">{log.detail}</span>
                    <span
                      className={`font-mono font-semibold shrink-0 ${
                        log.creditDelta >= 0 && log.trustDelta >= 0
                          ? "text-[#1E6B52]"
                          : "text-[#9B3B22]"
                      }`}
                    >
                      {log.creditDelta !== 0
                        ? `${log.creditDelta > 0 ? "+" : ""}${log.creditDelta} Cr`
                        : ""}
                      {log.trustDelta !== 0
                        ? ` ${log.trustDelta > 0 ? "+" : ""}${log.trustDelta} Trust`
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
