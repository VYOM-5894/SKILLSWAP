"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Sparkles, SlidersHorizontal, MapPin, RotateCcw } from "lucide-react";
import type { MatchResult } from "@/lib/types";
import { EXPLORE_CITY_FILTERS } from "@/lib/india";
import { useAuth } from "@/components/AuthContext";
import { MatchCard } from "@/components/MatchCard";
import { ProposeSwapModal } from "@/components/ProposeSwapModal";

const CATEGORIES = [
  "All",
  "Music",
  "Programming",
  "Design",
  "Languages",
  "Creative",
  "Culinary",
  "Wellness",
  "Communication",
];

const MODES = [
  { id: "all", label: "All Peers" },
  { id: "mutual", label: "2-Way Mutual" },
  { id: "can_teach_me", label: "Can Teach Me" },
  { id: "wants_my_skill", label: "Wants My Skill" },
] as const;

const PAGE_SIZE = 18;

export default function ExplorePage() {
  const router = useRouter();
  const { user, refreshSwapBadge } = useAuth();

  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [city, setCity] = useState("All India");
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("all");
  const [initializedUrl, setInitializedUrl] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const catParam = sp.get("category");
    const qParam = sp.get("q");
    if (catParam && CATEGORIES.includes(catParam)) {
      setCategory(catParam);
    }
    if (qParam) {
      setQ(qParam);
    }
    setInitializedUrl(true);
  }, []);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<MatchResult | null>(null);

  const hasActiveFilters =
    Boolean(q.trim()) || category !== "All" || city !== "All India" || mode !== "all";

  const resetFilters = () => {
    setQ("");
    setCategory("All");
    setCity("All India");
    setMode("all");
  };

  const fetchMatches = useCallback(
    async (offset: number, append: boolean, signal?: AbortSignal) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (category !== "All") params.set("category", category);
        if (city !== "All India") params.set("city", city);
        if (user) params.set("mode", mode);
        params.set("limit", String(PAGE_SIZE));
        params.set("offset", String(offset));

        const res = await fetch(`/api/matches?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        if (res.ok) {
          const data = (await res.json()) as {
            matches: MatchResult[];
            total: number;
            hasMore: boolean;
          };
          setMatches((prev) => (append ? [...prev, ...data.matches] : data.matches));
          setTotal(data.total);
          setHasMore(data.hasMore);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          // ignore abort errors
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [q, category, city, mode, user]
  );

  useEffect(() => {
    if (!initializedUrl) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void fetchMatches(0, false, controller.signal);
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchMatches, initializedUrl]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#1E6B52] mb-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            <span>India Skill Exchange · IST</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#111113]">
            Discover Peers
          </h1>
          <p className="text-sm text-[#5C5B57] mt-1">
            {user
              ? `Ranked automatically for ${user.name} (${user.location}) — 2-way mutual matches appear first.`
              : "Browse peers across Bengaluru, Mumbai, Delhi, Chennai, Pune & more. Sign in for personalized 2-way rankings."}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#5C5B57]">
          <span>
            Showing <strong className="text-[#111113]">{matches.length}</strong> of{" "}
            <strong className="text-[#111113]">{total}</strong>{" "}
            {total === 1 ? "peer" : "peers"}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="btn-3d-secondary rounded-full px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Clean Filter Bar */}
      <div className="surface-3d rounded-3xl p-4 sm:p-5 mb-8 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8A8780]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search skills or names (e.g. Python, Guitar, Tabla, Yoga)..."
              className="w-full rounded-full border border-[#DFD9CE] bg-white pl-11 pr-4 py-2.5 text-sm text-[#111113] focus:outline-none focus:border-[#111113]"
            />
          </div>

          <div className="relative sm:w-52">
            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E6B52] pointer-events-none" />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="Filter by Indian city"
              className="w-full rounded-full border border-[#DFD9CE] bg-white pl-10 pr-4 py-2.5 text-sm text-[#111113] focus:outline-none focus:border-[#111113]"
            >
              {EXPLORE_CITY_FILTERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#F2EFE9] border border-[#E5E1D8] p-1">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#5C5B57] ml-2 mr-1 hidden sm:block" />
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
                    mode === m.id
                      ? "bg-[#111113] text-[#FAF8F4]"
                      : "text-[#5C5B57] hover:text-[#111113]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category Chips */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                category === cat
                  ? "btn-3d-primary"
                  : "bg-white border border-[#E5E1D8] text-[#5C5B57] hover:border-[#111113] hover:text-[#111113]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="surface-3d rounded-3xl h-72 animate-pulse" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="surface-3d rounded-3xl p-10 text-center space-y-3">
          <p className="font-display text-3xl text-[#111113]">No matching peers found</p>
          <p className="text-sm text-[#5C5B57]">
            Try clearing your filters or switching back to All India.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="btn-3d-primary rounded-full px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              Clear All Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {matches.map((match) => (
              <MatchCard
                key={match.user.id}
                match={match}
                isSignedIn={Boolean(user)}
                onPropose={(m) => setSelectedMatch(m)}
              />
            ))}
          </div>

          {hasMore && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void fetchMatches(matches.length, true)}
                className="btn-3d-secondary rounded-full px-6 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? "Loading more..." : "Load More Peers"}
              </button>
            </div>
          )}
        </>
      )}

      {selectedMatch && user && (
        <ProposeSwapModal
          match={selectedMatch}
          currentUser={user}
          onClose={() => setSelectedMatch(null)}
          onCreated={() => {
            setSelectedMatch(null);
            void refreshSwapBadge();
            router.push("/swaps");
          }}
        />
      )}
    </div>
  );
}
