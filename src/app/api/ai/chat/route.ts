import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import {
  listLiveDashboardRequests,
  listTrackRecord,
  uploadBoardRequest,
} from "@/lib/board";
import { getDb } from "@/lib/db";
import { EXPLORE_CITY_FILTERS } from "@/lib/india";
import {
  findMatchesForUser,
  findQuickMatches,
  getUserProfileById,
} from "@/lib/matching";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

interface ChatActionLink {
  label: string;
  href: string;
}

interface ChatPeerSuggestion {
  name: string;
  location: string;
  availability: string;
  matchType: string;
  offers: string[];
  wants: string[];
}

interface HistoryTurn {
  role: "user" | "assistant";
  text: string;
}

// Safe arithmetic & unit conversion evaluator (no eval)
function tryEvaluateMathOrUnits(text: string): string | null {
  const pctMatch = text.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of)\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const ans = (pct / 100) * base;
    return `${pct}% of ${base} is ${Number.isInteger(ans) ? ans : ans.toFixed(4).replace(/\.?0+$/, "")}.`;
  }

  const cToF = text.match(/(-?\d+(?:\.\d+)?)\s*°?\s*c(?:elsius)?\s+(?:to|in)\s+f(?:ahrenheit)?/i);
  if (cToF) {
    const c = Number(cToF[1]);
    return `${c}°C = ${((c * 9) / 5 + 32).toFixed(1)}°F.`;
  }

  const fToC = text.match(/(-?\d+(?:\.\d+)?)\s*°?\s*f(?:ahrenheit)?\s+(?:to|in)\s+c(?:elsius)?/i);
  if (fToC) {
    const f = Number(fToC[1]);
    return `${f}°F = ${(((f - 32) * 5) / 9).toFixed(1)}°C.`;
  }

  const kmToMi = text.match(/(\d+(?:\.\d+)?)\s*km\s+(?:to|in)\s+miles?/i);
  if (kmToMi) {
    const km = Number(kmToMi[1]);
    return `${km} km ≈ ${(km * 0.621371).toFixed(2)} miles.`;
  }

  const exprMatch = text.match(
    /(?:what\s+is|calculate|solve|eval|=)?\s*([0-9+\-*/().\s]{3,60})\s*\??$/i
  );
  if (!exprMatch) return null;
  const raw = exprMatch[1].replace(/\s+/g, "");
  if (!/^[0-9+\-*/().]+$/.test(raw) || !/[+\-*/]/.test(raw)) return null;

  try {
    let idx = 0;
    const parseExpr = (): number => {
      let val = parseTerm();
      while (idx < raw.length && (raw[idx] === "+" || raw[idx] === "-")) {
        const op = raw[idx++];
        const rhs = parseTerm();
        val = op === "+" ? val + rhs : val - rhs;
      }
      return val;
    };
    const parseTerm = (): number => {
      let val = parseFactor();
      while (idx < raw.length && (raw[idx] === "*" || raw[idx] === "/")) {
        const op = raw[idx++];
        const rhs = parseFactor();
        if (op === "/" && rhs === 0) throw new Error("div0");
        val = op === "*" ? val * rhs : val / rhs;
      }
      return val;
    };
    const parseFactor = (): number => {
      if (raw[idx] === "(") {
        idx++;
        const v = parseExpr();
        if (raw[idx] !== ")") throw new Error("paren");
        idx++;
        return v;
      }
      const start = idx;
      if (raw[idx] === "-") idx++;
      while (idx < raw.length && /[0-9.]/.test(raw[idx])) idx++;
      const num = Number(raw.slice(start, idx));
      if (!Number.isFinite(num)) throw new Error("nan");
      return num;
    };

    const result = parseExpr();
    if (idx !== raw.length || !Number.isFinite(result)) return null;
    const formatted = Number.isInteger(result)
      ? String(result)
      : result.toFixed(6).replace(/\.?0+$/, "");
    return `${raw} = ${formatted}`;
  } catch {
    return null;
  }
}

async function tryCallConfiguredLLM(
  message: string,
  history: HistoryTurn[],
  systemContext: string
): Promise<string | null> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const contents = [
        ...history.slice(-8).map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: h.text }],
        })),
        { role: "user", parts: [{ text: message }] },
      ];
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemContext }] },
            contents,
          }),
          signal: AbortSignal.timeout(6000),
        }
      );
      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const txt = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (txt) return txt;
      }
    } catch {
      // fall through
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemContext },
            ...history.slice(-8).map((h) => ({ role: h.role, content: h.text })),
            { role: "user", content: message },
          ],
          max_tokens: 400,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const txt = json.choices?.[0]?.message?.content?.trim();
        if (txt) return txt;
      }
    } catch {
      // fall through
    }
  }

  return null;
}

async function tryKnowledgeLookup(query: string): Promise<string | null> {
  const cleaned = query
    .replace(
      /^(what\s+is|who\s+is|who\s+was|what\s+are|explain|define|tell\s+me\s+about|where\s+is|when\s+was|how\s+does)\s+/i,
      ""
    )
    .replace(/[?!.]+$/g, "")
    .trim();
  if (!cleaned || cleaned.length < 2) return null;

  // 1. Try Wikipedia OpenSearch + Summary
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      cleaned
    )}&limit=1&namespace=0&format=json`;
    const searchRes = await fetch(searchUrl, {
      headers: { "User-Agent": "SkillSwapAI/1.0" },
      signal: AbortSignal.timeout(2500),
    });
    if (searchRes.ok) {
      const data = (await searchRes.json()) as [string, string[], string[], string[]];
      const title = data[1]?.[0];
      if (title) {
        const summaryRes = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
            title.replace(/\s+/g, "_")
          )}`,
          {
            headers: { "User-Agent": "SkillSwapAI/1.0" },
            signal: AbortSignal.timeout(2500),
          }
        );
        if (summaryRes.ok) {
          const summary = (await summaryRes.json()) as {
            title?: string;
            extract?: string;
          };
          if (summary.extract) {
            const clipped =
              summary.extract.length > 440
                ? `${summary.extract.slice(0, 437).trim()}...`
                : summary.extract;
            return `${summary.title || title}: ${clipped}`;
          }
        }
      }
    }
  } catch {
    // try DDG next
  }

  // 2. Try DuckDuckGo Instant Answer API
  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      cleaned
    )}&format=json&no_html=1&skip_disambig=1`;
    const ddgRes = await fetch(ddgUrl, { signal: AbortSignal.timeout(2500) });
    if (ddgRes.ok) {
      const ddg = (await ddgRes.json()) as { AbstractText?: string; Heading?: string };
      if (ddg.AbstractText) {
        return ddg.Heading
          ? `${ddg.Heading}: ${ddg.AbstractText}`
          : ddg.AbstractText;
      }
    }
  } catch {
    // ignore
  }

  return null;
}

function buildLearningOrTeachingPlan(
  topic: string,
  isTeaching: boolean,
  isProOrVeteran = false
): string {
  const clean = topic.replace(/[?!.]+$/g, "").trim() || "this skill";
  if (isTeaching) {
    return (
      `Structured 1-on-1 Coaching Plan for teaching ${clean}:\n` +
      `1. Baseline check (5 mins): Ask what your partner already knows and pick one clear 4-week milestone.\n` +
      `2. Core mechanics (15 mins): Focus on the essential 20% that unlocks 80% of fluency—give live corrections.\n` +
      `3. Guided drill (10 mins): End with a small practical task they can complete before your next session.`
    );
  }
  const basePlan =
    `4-Week SkillSwap Learning Roadmap for ${clean}:\n` +
    `• Week 1: Build core fundamentals, setup, and posture/syntax with live feedback.\n` +
    `• Week 2: Create or perform a mini real-world exercise while your partner corrects habits early.\n` +
    `• Week 3: Practice common variations and troubleshoot edge cases together.\n` +
    `• Week 4: Finish a concrete showcase piece and map out intermediate next steps.`;

  if (isProOrVeteran) {
    return (
      `${basePlan}\n\nPro Mentor Session Checklist:\n` +
      `• Split 45 mins cleanly (20 min teach / 20 min learn / 5 min dual confirmation).\n` +
      `• Log each session in My Swaps so both partners unlock Verified Skill Credits & Certificates.`
    );
  }
  return basePlan;
}

function extractOfferWantFromText(text: string): { offer?: string; want?: string } {
  const m1 = text.match(
    /(?:i\s+(?:can\s+)?(?:teach|offer|know)|offer(?:ing)?)\s+([a-zA-Z0-9+#/&\s-]{2,35}?)\s+(?:and|for|to)\s+(?:want\s+(?:to\s+learn)?|learn)\s+([a-zA-Z0-9+#/&\s-]{2,35})/i
  );
  if (m1) {
    return { offer: m1[1].trim(), want: m1[2].trim() };
  }
  return {};
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`ai-chat:${ip}`, 35, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many messages. Please try again in ${limit.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      message?: string;
      history?: HistoryTurn[];
    };
    const message = (body.message || "").trim();
    const history = Array.isArray(body.history) ? body.history : [];

    if (!message || message.length > 500) {
      return NextResponse.json(
        { error: "Please enter a question between 1 and 500 characters." },
        { status: 400 }
      );
    }

    const db = getDb();
    const userId = await getSessionUserId();
    const currentUser = userId ? getUserProfileById(db, userId) : null;
    const lower = message.toLowerCase();

    // Multi-turn context: remember last user query skills/cities for short follow-ups
    const recentUserText = history
      .filter((h) => h.role === "user")
      .slice(-2)
      .map((h) => h.text)
      .join(" ");

    const detectedCity =
      EXPLORE_CITY_FILTERS.find(
        (c) => c !== "All India" && lower.includes(c.toLowerCase())
      ) || "";

    const catalogSkills = db
      .prepare("SELECT name, slug FROM skills LIMIT 200")
      .all() as unknown as { name: string; slug: string }[];

    const mentionedSkills = catalogSkills
      .filter((s) => {
        const n = s.name.toLowerCase();
        return lower.includes(n) || lower.includes(s.slug.replace(/-/g, " "));
      })
      .map((s) => s.name);

    const actions: ChatActionLink[] = [];
    let peers: ChatPeerSuggestion[] = [];

    // Action A: User wants to upload/publish a request to the Live Board via AI
    const wantsToUploadBoard =
      /\b(upload|post|publish|create)\b/i.test(lower) &&
      /\b(request|board|swap)\b/i.test(lower);

    if (wantsToUploadBoard) {
      const parsed = extractOfferWantFromText(message);
      const offer = parsed.offer || mentionedSkills[0];
      const want = parsed.want || mentionedSkills[1];

      if (currentUser && offer && want) {
        const created = uploadBoardRequest(db, currentUser.id, {
          offerSkillName: offer,
          wantSkillName: want,
          city: detectedCity ? `${detectedCity} (or Online)` : currentUser.location,
          availability: currentUser.availability,
          notes: `Uploaded via SkillSwap AI (${offer} ⇄ ${want})`,
        });
        actions.push({ label: "View on Live Board", href: "/requests" });
        return NextResponse.json(
          {
            reply: `Done! I uploaded your Skill Swap Request (#${created.id}: ${created.offerSkillName} ⇄ ${created.wantSkillName}) to the Live Dashboard and logged it in your Live Track Record. Once a partner accepts and you confirm on your end, it will automatically be removed from the Live Dashboard.`,
            peers,
            actions,
          },
          { headers: { "Cache-Control": "no-store" } }
        );
      } else if (offer && want) {
        actions.push({
          label: "Open Pre-filled Upload Form",
          href: `/requests?offer=${encodeURIComponent(offer)}&want=${encodeURIComponent(want)}`,
        });
        return NextResponse.json(
          {
            reply: `I prepared your ${offer} ⇄ ${want} request! Sign in and click below to publish it to the Live Dashboard.`,
            peers,
            actions,
          },
          { headers: { "Cache-Control": "no-store" } }
        );
      } else {
        actions.push({ label: "Open Upload Request Form", href: "/requests" });
        return NextResponse.json(
          {
            reply: `To upload a request right here, tell me both skills—for example: "Upload a request: I teach Guitar and want Python"—or use the Live Board form directly.`,
            peers,
            actions,
          },
          { headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    // Action B: User asks about Live Board requests or Track Record
    const asksLiveBoard =
      lower.includes("live board") ||
      lower.includes("live dashboard") ||
      lower.includes("open request") ||
      lower.includes("track record");

    if (asksLiveBoard) {
      const live = listLiveDashboardRequests(db, { city: detectedCity, limit: 4 });
      const track = listTrackRecord(db, userId);
      actions.push({ label: "Open Live Board", href: "/requests" });
      if (lower.includes("track record")) {
        const matchedCount = track.filter((t) => t.status === "matched").length;
        const awaitingCount = track.filter((t) => t.status === "awaiting_creator").length;
        return NextResponse.json(
          {
            reply: `Live Track Record summary: ${track.length} tracked requests total — ${live.total} currently live on the dashboard (${awaitingCount} awaiting creator confirmation) and ${matchedCount} accepted on both ends & removed from the live dashboard.`,
            peers,
            actions,
          },
          { headers: { "Cache-Control": "no-store" } }
        );
      }
      const listTxt =
        live.requests.length > 0
          ? live.requests
              .map(
                (r) =>
                  `• ${r.creatorName} (${r.city}): Offers ${r.offerSkillName} ⇄ Wants ${r.wantSkillName} [${r.status === "awaiting_creator" ? "1/2 Accepted" : "Open"}]`
              )
              .join("\n")
          : "There are no open requests matching that filter right now.";
      return NextResponse.json(
        {
          reply: `Currently live on the Swap Dashboard (${live.total} active):\n${listTxt}`,
          peers,
          actions,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Collect relevant DB peers when user asks about matching/people/swapping/cities
    const isFollowUpCity = Boolean(detectedCity) && mentionedSkills.length === 0 && recentUserText.length > 0;
    const effectiveSkills =
      mentionedSkills.length > 0
        ? mentionedSkills
        : isFollowUpCity
        ? catalogSkills
            .filter((s) => recentUserText.toLowerCase().includes(s.name.toLowerCase()))
            .map((s) => s.name)
        : [];

    const isMatchQuery =
      lower.includes("match") ||
      lower.includes("who ") ||
      lower.includes("find") ||
      lower.includes("peer") ||
      lower.includes("partner") ||
      lower.includes("swap") ||
      Boolean(detectedCity) ||
      (effectiveSkills.length >= 2 &&
        (lower.includes("know") || lower.includes("teach") || lower.includes("want")));

    if (isMatchQuery) {
      if (
        currentUser &&
        (lower.includes("my match") ||
          lower.includes("for me") ||
          (effectiveSkills.length === 0 && !detectedCity))
      ) {
        const page = findMatchesForUser(db, currentUser.id, {
          mode: "all",
          city: detectedCity,
          limit: 3,
        });
        peers = page.matches.map((m) => ({
          name: m.user.name,
          location: m.user.location,
          availability: m.user.availability,
          matchType: m.matchType,
          offers: m.user.offers.map((o) => o.name),
          wants: m.user.wants.map((w) => w.name),
        }));
        actions.push({ label: "Explore Matches", href: "/explore" });
      } else if (effectiveSkills.length > 0 || detectedCity) {
        let offerQ = "";
        let wantQ = "";
        if (effectiveSkills.length >= 2) {
          offerQ = effectiveSkills[0];
          wantQ = effectiveSkills[1];
        } else if (effectiveSkills.length === 1) {
          if (lower.includes("i know") || lower.includes("i teach") || lower.includes("offer")) {
            offerQ = effectiveSkills[0];
          } else {
            wantQ = effectiveSkills[0];
          }
        }
        const page = findQuickMatches(db, offerQ, wantQ, "", "", detectedCity, 3, 0);
        peers = page.matches
          .filter((m) => m.matchType !== "explore" || Boolean(detectedCity))
          .slice(0, 3)
          .map((m) => ({
            name: m.user.name,
            location: m.user.location,
            availability: m.user.availability,
            matchType: m.matchType,
            offers: m.user.offers.map((o) => o.name),
            wants: m.user.wants.map((w) => w.name),
          }));
        const qParam = effectiveSkills[0] ? `?q=${encodeURIComponent(effectiveSkills[0])}` : "";
        actions.push({ label: "Open Discover", href: `/explore${qParam}` });
      }
    }

    // 1. Optional Real LLM (Gemini / OpenAI) with full live DB & board context
    const liveBoardSnap = listLiveDashboardRequests(db, { limit: 5 });
    const systemPrompt =
      `You are SkillSwap AI, a fully functional, intelligent assistant inside SkillSwap (peer-to-peer skill exchange platform). ` +
      `Answer any question clearly, accurately, and concisely—general knowledge, coding, music, math, learning plans, or SkillSwap features. ` +
      `Live Dashboard open requests: ${liveBoardSnap.total}. ` +
      (currentUser
        ? `Signed-in user: ${currentUser.name} (${currentUser.location}, offers: ${currentUser.offers
            .map((o) => o.name)
            .join(", ")}, wants: ${currentUser.wants.map((w) => w.name).join(", ")}). `
        : "") +
      (peers.length > 0
        ? `Matched peers: ${peers.map((p) => `${p.name} (${p.location})`).join("; ")}.`
        : "");

    const llmReply = await tryCallConfiguredLLM(message, history, systemPrompt);
    if (llmReply) {
      return NextResponse.json(
        { reply: llmReply, peers, actions },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // 2. Universal Local Engine
    let reply = "";
    const mathAnswer = tryEvaluateMathOrUnits(message);

    if (mathAnswer) {
      reply = mathAnswer;
    } else if (
      /\b(time|date|today|day is it)\b/i.test(lower) &&
      lower.length < 48
    ) {
      const nowIst = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "full",
        timeStyle: "short",
      }).format(new Date());
      reply = `Current date & time in India (IST): ${nowIst}.`;
    } else if (/^(hi|hello|hey|namaste|good\s+(morning|afternoon|evening))\b[!. ]*$/i.test(lower)) {
      reply = currentUser
        ? `Namaste ${currentUser.name.split(" ")[0]}! I can search live peers, upload requests to the Live Board, check your Track Record, draft swap intros, or answer any general question.`
        : `Namaste! Ask me anything—find skill partners, inspect the Live Board, build a study roadmap, calculate math/units, or ask general questions.`;
    } else if (/^(thanks|thank you|thx|cool|awesome)\b[!. ]*$/i.test(lower)) {
      reply = "You're welcome! Let me know whenever you need help.";
    } else if (
      (lower.includes("write") || lower.includes("draft") || lower.includes("pitch")) &&
      (lower.includes("swap") || lower.includes("intro") || lower.includes("message"))
    ) {
      const offer = currentUser?.offers[0]?.name || effectiveSkills[0] || "your skill";
      const want = currentUser?.wants[0]?.name || effectiveSkills[1] || "a new skill";
      reply =
        `Here is a ready-to-send intro message:\n\n` +
        `"Hi! I saw we complement each other well—I can help you with ${offer} and would love to learn ${want} from you. Would a 45-minute split session this week work?"`;
      actions.push({ label: "Explore Peers", href: "/explore" });
    } else if (
      lower.includes("skillswap") ||
      lower.includes("how does matching") ||
      lower.includes("how do swaps work") ||
      lower.includes("is it free") ||
      lower.includes("pricing") ||
      lower.includes("pro plan") ||
      lower.includes("fee")
    ) {
      reply =
        "All 1-on-1 SkillSwaps, matching, escrow tracking, and AI guidance are 100% free forever—you earn Skill Credits naturally by teaching peers. Optional upgrades include SkillSwap Pro (₹149/mo for Verified Badge, priority discovery & board boost, lower escrow stakes, and certificates), ₹49–₹199 micro credit packs, and peer-led Micro-Workshops (/workshops).";
      actions.push(
        { label: "Pricing & Pro", href: "/pricing" },
        { label: "Workshops", href: "/workshops" },
        { label: "Live Board", href: "/requests" }
      );
    } else if (peers.length > 0) {
      reply = `Found ${peers.length} matching ${peers.length === 1 ? "peer" : "peers"} from the live community:`;
    } else if (
      /\b(how\s+(do|can|to)\s+(i\s+)?(learn|master|start|practice|teach)|study\s+plan|lesson\s+plan|syllabus|roadmap\s+for)\b/i.test(
        lower
      )
    ) {
      const topicMatch = message.match(
        /(?:learn|master|start|practice|teach|roadmap\s+for|syllabus\s+for|plan\s+for)\s+(.+)/i
      );
      const topic = topicMatch?.[1] || effectiveSkills[0] || "a new skill";
      const isTeaching = /\bteach\b/i.test(lower);
      const isProOrVet = Boolean(
        currentUser && (currentUser.planTier === "pro" || currentUser.teachingStreak >= 3)
      );
      reply = buildLearningOrTeachingPlan(topic, isTeaching, isProOrVet);
      actions.push(
        { label: "Find a Peer in Discover", href: "/explore" },
        ...(isProOrVet ? [] : [{ label: "Pro Study Perks", href: "/pricing" }])
      );
    } else {
      const knowledge = await tryKnowledgeLookup(message);
      if (knowledge) {
        reply = knowledge;
      } else {
        const cleanTopic = message.replace(/[?!.]+$/g, "").trim();
        reply =
          `"${cleanTopic}" — here's a clear way to approach it:\n` +
          `• Break the concept into its core principles and test one concrete example.\n` +
          `• Want hands-on 1-on-1 help? You can upload a request for "${cleanTopic}" on the Live Board to match with someone experienced.`;
        actions.push({ label: "Upload Swap Request", href: "/requests" });
      }
    }

    return NextResponse.json(
      { reply, peers, actions },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Assistant could not process that request." },
      { status: 400 }
    );
  }
}
