import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 sm:px-6 text-center">
      <div className="surface-3d rounded-3xl p-10 space-y-4">
        <p className="text-xs font-mono uppercase tracking-widest text-[#1E6B52]">
          404 · Page Not Found
        </p>
        <h1 className="font-display text-5xl uppercase tracking-tight text-[#111113]">
          Looks like this page swapped places.
        </h1>
        <p className="text-sm text-[#5C5B57] max-w-md mx-auto">
          The route you requested doesn&apos;t exist. Jump back to the homepage or
          explore mutual skill matches across India.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="btn-3d-primary rounded-full px-6 py-2.5 text-xs font-semibold inline-flex items-center gap-2"
          >
            <span>Back Home</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/explore"
            className="btn-3d-secondary rounded-full px-6 py-2.5 text-xs font-semibold"
          >
            Explore Peers
          </Link>
        </div>
      </div>
    </div>
  );
}
