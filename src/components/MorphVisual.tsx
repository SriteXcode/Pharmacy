"use client";

import { useState } from "react";

interface MorphVisualProps {
  primarySrc: string;
  secondarySrc: string;
  primaryAlt: string;
  secondaryAlt: string;
  className?: string;
  imgClassName?: string;
  primaryTag?: string;
  secondaryTag?: string;
}

/**
 * Interactive two-PNG morph container:
 * - Mouse hover on desktop morphs smoothly between primary and secondary PNGs.
 * - Click / tap on mobile & small devices toggles between both PNG states.
 */
export function MorphVisual({
  primarySrc,
  secondarySrc,
  primaryAlt,
  secondaryAlt,
  className = "",
  imgClassName = "h-44 w-full rounded-lg object-contain",
  primaryTag,
  secondaryTag,
}: MorphVisualProps) {
  const [morphed, setMorphed] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={morphed}
      aria-label={morphed ? secondaryAlt : primaryAlt}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setMorphed(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setMorphed(false);
      }}
      onClick={() => setMorphed((prev) => !prev)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setMorphed((prev) => !prev);
        }
      }}
      className={`group relative cursor-pointer select-none overflow-hidden rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${className}`}
    >
      <div className="relative w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={primarySrc}
          alt={primaryAlt}
          loading="lazy"
          decoding="async"
          className={`${imgClassName} transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            morphed
              ? "pointer-events-none scale-90 -rotate-2 opacity-0 blur-[4px]"
              : "scale-100 rotate-0 opacity-100 blur-0"
          }`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={secondarySrc}
          alt={secondaryAlt}
          loading="lazy"
          decoding="async"
          className={`absolute inset-0 ${imgClassName} transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            morphed
              ? "scale-100 rotate-0 opacity-100 blur-0"
              : "pointer-events-none scale-110 rotate-2 opacity-0 blur-[4px]"
          }`}
        />
      </div>

      {(primaryTag || secondaryTag) && (
        <span className="pointer-events-none absolute right-2 bottom-2 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-bold text-[#143310] shadow-xs ring-1 ring-slate-200 backdrop-blur-xs">
          {morphed ? secondaryTag || primaryTag : primaryTag || secondaryTag}
        </span>
      )}
    </div>
  );
}
