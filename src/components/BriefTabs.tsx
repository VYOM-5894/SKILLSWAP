"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle, Lightbulb, FileText } from "lucide-react";

const TABS = [
  {
    href: "/problem",
    title: "01 · Define the Problem",
    subtitle: "Why peer skill learning breaks down",
    icon: AlertCircle,
  },
  {
    href: "/solution",
    title: "02 · Decide the Solution",
    subtitle: "2-way mutual matching & barter",
    icon: Lightbulb,
  },
  {
    href: "/build-brief",
    title: "03 · Build Brief",
    subtitle: "Architecture, flows & scope",
    icon: FileText,
  },
];

export function BriefTabs() {
  const pathname = usePathname();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-2xl p-4 transition-all flex items-start gap-3 ${
              active
                ? "btn-3d-primary"
                : "surface-3d hover:-translate-y-0.5 text-[#111113]"
            }`}
          >
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                active ? "bg-white/15 text-white" : "bg-[#F2EFE9] text-[#111113]"
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold">{tab.title}</p>
              <p
                className={`text-xs mt-0.5 ${
                  active ? "text-white/75" : "text-[#5C5B57]"
                }`}
              >
                {tab.subtitle}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
