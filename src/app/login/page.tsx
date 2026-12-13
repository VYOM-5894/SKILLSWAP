"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { Tilt3DCard } from "@/components/Tilt3DCard";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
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
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <Tilt3DCard className="p-7 sm:p-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1E6B52] mb-1.5">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Secure Sign-In</span>
        </div>
        <h1 className="font-display text-4xl text-[#111113]">Welcome back</h1>
        <p className="text-sm text-[#5C5B57] mt-1">
          Sign in with your email and password to view your matches and messages.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full rounded-2xl border border-[#DFD9CE] bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5B57] mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full rounded-2xl border border-[#DFD9CE] bg-white pl-3.5 pr-10 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8780] hover:text-[#111113] cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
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
            className="w-full btn-3d-primary rounded-full py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            {loading ? "Verifying..." : "Sign in"}
          </button>
        </form>

        <p className="text-xs text-[#5C5B57] mt-6 text-center">
          New to SkillSwap?{" "}
          <Link href="/register" className="font-semibold text-[#111113] hover:underline">
            Create an account
          </Link>
        </p>
      </Tilt3DCard>
    </div>
  );
}
