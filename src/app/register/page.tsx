"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Plus, Sparkles, X } from "lucide-react";
import { INDIAN_CITIES, IST_AVAILABILITY_PRESETS } from "@/lib/india";
import { useAuth } from "@/components/AuthContext";
import { Tilt3DCard } from "@/components/Tilt3DCard";

const SUGGESTED_SKILLS = [
  "Guitar",
  "Python",
  "UI/UX Design",
  "Spanish",
  "Yoga",
  "Photography",
  "React",
  "Tabla",
  "Sourdough Baking",
  "Public Speaking",
];

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [location, setLocation] = useState<string>(INDIAN_CITIES[0]);
  const [availability, setAvailability] = useState<string>(IST_AVAILABILITY_PRESETS[0]);

  const [offerInput, setOfferInput] = useState("");
  const [offerSkills, setOfferSkills] = useState<string[]>([]);
  const [wantInput, setWantInput] = useState("");
  const [wantSkills, setWantSkills] = useState<string[]>([]);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const addSkillChip = (
    raw: string,
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput?: () => void
  ) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setList((prev) => {
      const existing = new Set(prev.map((x) => x.toLowerCase()));
      const next = [...prev];
      for (const p of parts) {
        if (!existing.has(p.toLowerCase())) {
          existing.add(p.toLowerCase());
          next.push(p);
        }
      }
      return next;
    });
    clearInput?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    const finalOffers = [...offerSkills];
    for (const p of offerInput.split(",").map((s) => s.trim()).filter(Boolean)) {
      if (!finalOffers.some((x) => x.toLowerCase() === p.toLowerCase())) {
        finalOffers.push(p);
      }
    }
    const finalWants = [...wantSkills];
    for (const p of wantInput.split(",").map((s) => s.trim()).filter(Boolean)) {
      if (!finalWants.some((x) => x.toLowerCase() === p.toLowerCase())) {
        finalWants.push(p);
      }
    }

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          location: `${location} (or Online)`,
          availability,
          offerSkills: finalOffers,
          wantSkills: finalWants,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      await refreshUser();
      router.push("/explore");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <Tilt3DCard className="p-7 sm:p-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2E6F5E] mb-1">
          <Sparkles className="h-3.5 w-3.5" />
          <span>India Peer Exchange · Unlimited Skills</span>
        </div>
        <h1 className="font-display text-3xl text-[#1C1917]">
          Create your SkillSwap account
        </h1>
        <p className="text-sm text-[#6B6257] mt-1">
          Pick your Indian city, IST availability, and add as many skills as you want to teach or learn.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kavya Nair"
                required
                className="w-full rounded-2xl border border-[#DFD3BC] bg-[#FFFDF9] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full rounded-2xl border border-[#DFD3BC] bg-[#FFFDF9] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                City (India)
              </label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-2xl border border-[#DFD3BC] bg-[#FFFDF9] px-3.5 py-2.5 text-sm"
              >
                {INDIAN_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                Preferred Time (IST)
              </label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="w-full rounded-2xl border border-[#DFD3BC] bg-[#FFFDF9] px-3.5 py-2.5 text-sm"
              >
                {IST_AVAILABILITY_PRESETS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                Password (8+ chars, letter & number)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-[#DFD3BC] bg-[#FFFDF9] pl-3.5 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7E70] hover:text-[#1C1917] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                Confirm Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#DFD3BC] bg-[#FFFDF9] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Multi-Skill Offers Builder */}
          <div className="rounded-2xl bg-[#FAF4EB] border border-[#E8DBC5] p-4 space-y-2.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#A55237]">
              Skills I Can Teach ({offerSkills.length} added)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={offerInput}
                onChange={(e) => setOfferInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkillChip(offerInput, setOfferSkills, () => setOfferInput(""));
                  }
                }}
                placeholder="Type one or comma-separated (e.g. Guitar, Tabla)..."
                className="flex-1 rounded-xl border border-[#DFD3BC] bg-[#FFFDF9] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => addSkillChip(offerInput, setOfferSkills, () => setOfferInput(""))}
                className="btn-3d-secondary rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            {offerSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {offerSkills.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1 rounded-full bg-[#C66B4E] text-[#FFFDF9] px-3 py-1 text-xs font-medium"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() => setOfferSkills((prev) => prev.filter((x) => x !== s))}
                      className="hover:opacity-75 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1 pt-1">
              {SUGGESTED_SKILLS.slice(0, 6).map((s) => (
                <button
                  key={`o-${s}`}
                  type="button"
                  onClick={() => addSkillChip(s, setOfferSkills)}
                  className="rounded-full border border-[#E2D3BC] bg-[#FFFDF9] px-2.5 py-0.5 text-[11px] text-[#6B6257] hover:border-[#C66B4E] hover:text-[#1C1917] cursor-pointer"
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>

          {/* Multi-Skill Wants Builder */}
          <div className="rounded-2xl bg-[#EEF5F2] border border-[#CDE2DA] p-4 space-y-2.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#2E6F5E]">
              Skills I Want to Learn ({wantSkills.length} added)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={wantInput}
                onChange={(e) => setWantInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkillChip(wantInput, setWantSkills, () => setWantInput(""));
                  }
                }}
                placeholder="Type one or comma-separated (e.g. Python, Yoga)..."
                className="flex-1 rounded-xl border border-[#C6DDD3] bg-[#FFFDF9] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => addSkillChip(wantInput, setWantSkills, () => setWantInput(""))}
                className="btn-3d-secondary rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            {wantSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {wantSkills.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1 rounded-full bg-[#2E6F5E] text-[#FFFDF9] px-3 py-1 text-xs font-medium"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() => setWantSkills((prev) => prev.filter((x) => x !== s))}
                      className="hover:opacity-75 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1 pt-1">
              {SUGGESTED_SKILLS.slice(1, 7).map((s) => (
                <button
                  key={`w-${s}`}
                  type="button"
                  onClick={() => addSkillChip(s, setWantSkills)}
                  className="rounded-full border border-[#C6DDD3] bg-[#FFFDF9] px-2.5 py-0.5 text-[11px] text-[#2E6F5E] hover:bg-[#E1EFEA] cursor-pointer"
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-[#FCECE8] border border-[#E8B8AC] px-3 py-2 text-xs font-medium text-[#9B3B22]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-3d-primary rounded-2xl py-2.5 text-sm font-semibold cursor-pointer"
          >
            {loading ? "Creating account..." : "Create Account & Find Matches"}
          </button>
        </form>

        <p className="text-xs text-[#6B6257] mt-5 text-center">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#C66B4E] hover:underline">
            Sign in
          </Link>
        </p>
      </Tilt3DCard>
    </div>
  );
}
