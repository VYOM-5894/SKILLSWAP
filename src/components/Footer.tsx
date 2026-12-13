import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LiveExchangePulse } from "./InteractiveWidgets";

export function Footer() {
  return (
    <footer className="canvas-obsidian border-t border-white/10">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Editorial CTA */}
          <div className="lg:col-span-7 space-y-5">
            <p className="text-sm font-medium tracking-tight text-white/80">
              SkillSwap<sup className="text-[10px]">®</sup> · India
            </p>
            <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-tight leading-[0.98] text-[#F5F3EE]">
              Ready to trade your first skill?
            </h2>
            <p className="text-sm text-white/60 max-w-md leading-relaxed">
              Match 2-way with verified peers across Bengaluru, Mumbai, Chennai, Delhi NCR,
              Pune &amp; beyond—learn live in IST without coaching fees.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/explore"
                className="btn-3d-white rounded-full px-6 py-3 text-xs font-semibold inline-flex items-center gap-2"
              >
                <span>Explore Matches</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/register"
                className="rounded-full border border-white/20 px-5 py-3 text-xs font-semibold text-white/85 hover:border-white hover:text-white transition-colors"
              >
                Create Free Account
              </Link>
            </div>
          </div>

          {/* Right Interactive Exchange Matrix */}
          <div className="lg:col-span-5">
            <LiveExchangePulse />
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/55">
          <div className="flex flex-wrap gap-x-7 gap-y-2">
            <Link href="/explore" className="hover:text-white transition-colors">
              Discover
            </Link>
            <Link href="/requests" className="hover:text-white transition-colors">
              Live Board
            </Link>
            <Link href="/workshops" className="hover:text-white transition-colors">
              Workshops
            </Link>
            <Link href="/swaps" className="hover:text-white transition-colors">
              My Swaps
            </Link>
            <Link href="/pricing" className="hover:text-white transition-colors">
              Pricing &amp; Pro
            </Link>
            <Link href="/problem" className="hover:text-white transition-colors">
              Define Problem
            </Link>
            <Link href="/solution" className="hover:text-white transition-colors">
              Decide Solution
            </Link>
            <Link href="/build-brief" className="hover:text-white transition-colors">
              Build Brief
            </Link>
            <Link href="/admin" className="text-[#6CD4B0] hover:text-white transition-colors">
              Admin Portal
            </Link>
          </div>

          <div className="inline-flex items-center overflow-hidden rounded-full border border-white/20 text-[11px] font-semibold">
            <span className="bg-[#111113] text-white px-3 py-1">Teach</span>
            <span className="bg-white text-[#08080A] px-3 py-1">Learn</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
