"use client";

import React from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 sm:px-6 text-center">
      <div className="surface-3d rounded-3xl p-10 space-y-4">
        <p className="text-xs font-mono uppercase tracking-widest text-[#9B3B22]">
          Unexpected Error
        </p>
        <h1 className="font-display text-4xl uppercase tracking-tight text-[#111113]">
          Something went wrong
        </h1>
        <p className="text-sm text-[#5C5B57]">
          Please retry loading this view, or return to the homepage.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="btn-3d-primary rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="btn-3d-secondary rounded-full px-5 py-2.5 text-xs font-semibold"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
