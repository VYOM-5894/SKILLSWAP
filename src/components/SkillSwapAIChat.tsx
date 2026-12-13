"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, Send, Sparkles, X, ArrowRight, RotateCcw } from "lucide-react";

interface PeerCard {
  name: string;
  location: string;
  availability: string;
  matchType: string;
  offers: string[];
  wants: string[];
}

interface ActionLink {
  label: string;
  href: string;
}

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  peers?: PeerCard[];
  actions?: ActionLink[];
}

export function SkillSwapAIChat() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! Ask me anything—find skill partners on SkillSwap, plan how to learn or teach a topic, calculate numbers, or ask any general question.",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendPrompt = async (text: string) => {
    const clean = text.trim();
    if (!clean || sending) return;

    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: "user",
      text: clean,
    };

    const recentHistory = messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean, history: recentHistory }),
      });
      const data = (await res.json()) as {
        reply?: string;
        peers?: PeerCard[];
        actions?: ActionLink[];
        error?: string;
      };

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text:
            data.reply ||
            data.error ||
            "Sorry, I could not process that right now.",
          peers: data.peers,
          actions: data.actions,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: "Network error—please try asking again in a moment.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-[340px] sm:w-[390px] max-h-[540px] flex flex-col rounded-3xl border border-[#DFD9CE] bg-[#FAF8F4] shadow-[0_28px_60px_-15px_rgba(8,8,10,0.35)] overflow-hidden">
          {/* Header */}
          <div className="bg-[#08080A] text-[#F5F3EE] px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-full bg-[#1E6B52] text-white flex items-center justify-center">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  SkillSwap AI
                  <span className="h-1.5 w-1.5 rounded-full bg-[#45B992]" />
                </p>
                <p className="text-[10px] text-white/60">
                  Ask anything · Live matches &amp; general Q&amp;A
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      id: "welcome-reset",
                      role: "assistant",
                      text: "Conversation cleared. Ask me anything—live matches, uploading requests, track record, math, or general questions!",
                    },
                  ])
                }
                className="rounded-full p-1.5 text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close AI assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[280px] max-h-[380px]"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === "user"
                      ? "bg-[#111113] text-[#FAF8F4]"
                      : "bg-white border border-[#E5E1D8] text-[#111113]"
                  }`}
                >
                  {m.text}
                </div>

                {m.peers && m.peers.length > 0 && (
                  <div className="mt-2 w-full space-y-1.5">
                    {m.peers.map((p) => (
                      <div
                        key={p.name}
                        className="rounded-2xl border border-[#E5E1D8] bg-white p-2.5 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-[#111113]">{p.name}</strong>
                          <span className="rounded-full bg-[#EEF6F2] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B52] capitalize">
                            {p.matchType}
                          </span>
                        </div>
                        <p className="text-[#5C5B57] mt-0.5">{p.location}</p>
                        <p className="text-[#111113] mt-1">
                          Teaches: {p.offers.slice(0, 3).join(", ")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.actions.map((a) => (
                      <Link
                        key={a.label}
                        href={a.href}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#1E6B52] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#185843]"
                      >
                        <span>{a.label}</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="text-[11px] text-[#5C5B57] px-1">Thinking...</div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="p-3 border-t border-[#E5E1D8] bg-white flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask any question..."
              className="flex-1 rounded-full border border-[#DFD9CE] bg-[#FAF8F4] px-3.5 py-2 text-xs text-[#111113] focus:outline-none focus:border-[#111113]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-3d-primary rounded-full p-2.5 cursor-pointer disabled:opacity-50"
              aria-label="Send to AI assistant"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-3d-primary rounded-full px-4 py-3 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shadow-[0_16px_34px_-8px_rgba(8,8,10,0.45)]"
        >
          <Sparkles className="h-4 w-4 text-[#7DE2C3]" />
          <span>SkillSwap AI</span>
        </button>
      )}
    </div>
  );
}
