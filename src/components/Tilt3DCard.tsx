"use client";

import React, { useRef, useState } from "react";

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  highlight?: boolean;
}

export function Tilt3DCard({
  children,
  className = "",
  highlight = false,
}: Tilt3DCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [spotlight, setSpotlight] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    setSpotlight({ x: px, y: py, opacity: 0.55 });
  };

  const handleLeave = () => {
    setSpotlight((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative rounded-3xl surface-3d transition-all duration-200 hover:-translate-y-1 ${
        highlight
          ? "ring-2 ring-[#1E6B52]/30 shadow-[0_24px_48px_-18px_rgba(30,107,82,0.18)]"
          : ""
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-3xl transition-opacity duration-300"
        style={{
          opacity: spotlight.opacity,
          background: `radial-gradient(circle at ${spotlight.x}% ${spotlight.y}%, rgba(30, 107, 82, 0.06), transparent 58%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
