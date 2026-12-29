"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";

export interface CarouselReviewItem {
  id: string;
  reviewerName: string;
  reviewerSubtitle?: string;
  rating: number;
  comment: string;
  badge?: string;
}

interface HorizontalReviewCarouselProps {
  items: CarouselReviewItem[];
  autoSlideMs?: number;
  badgeBg?: string;
  badgeText?: string;
}

/**
 * Horizontal scrolling review row supporting smooth auto-slide (pausing on hover/touch)
 * and manual prev/next slide navigation.
 */
export function HorizontalReviewCarousel({
  items,
  autoSlideMs = 3800,
  badgeBg = "#EAF8EE",
  badgeText = "#15803D",
}: HorizontalReviewCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);

  const slideBy = useCallback((direction: "prev" | "next") => {
    const track = trackRef.current;
    if (!track) return;
    const firstCard = track.firstElementChild as HTMLElement | null;
    const step = (firstCard?.offsetWidth || 320) + 16;

    if (direction === "next") {
      if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 8) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        track.scrollBy({ left: step, behavior: "smooth" });
      }
    } else {
      if (track.scrollLeft <= 8) {
        track.scrollTo({ left: track.scrollWidth, behavior: "smooth" });
      } else {
        track.scrollBy({ left: -step, behavior: "smooth" });
      }
    }
  }, []);

  useEffect(() => {
    if (paused || items.length <= 1) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      slideBy("next");
    }, autoSlideMs);

    return () => window.clearInterval(timer);
  }, [autoSlideMs, items.length, paused, slideBy]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      className="relative"
    >
      {items.length > 1 && (
        <button
          type="button"
          onClick={() => slideBy("prev")}
          aria-label="Previous review"
          className="absolute left-1 top-1/2 z-20 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-800 shadow-md backdrop-blur-xs transition hover:scale-105 hover:border-[#9AE655] hover:bg-white active:scale-95 sm:-left-3.5"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}

      <div
        ref={trackRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 py-1 sm:px-2"
      >
        {items.map((rev) => (
          <article
            key={rev.id}
            className="gsap-card hover-card-lift flex w-[84%] shrink-0 snap-start flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 hover:border-[#9AE655] hover:bg-white hover:shadow-md sm:w-[330px] sm:p-5"
          >
            <div>
              <div className="flex items-center gap-0.5 text-amber-500">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < rev.rating ? "fill-current" : "text-slate-300"
                    }`}
                  />
                ))}
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
                &ldquo;{rev.comment}&rdquo;
              </p>
            </div>

            <div className="mt-3.5 border-t border-slate-200/70 pt-2.5">
              <p className="text-xs font-extrabold text-slate-900">
                {rev.reviewerName}
              </p>
              {rev.reviewerSubtitle && (
                <p className="text-[11px] text-slate-500">
                  {rev.reviewerSubtitle}
                </p>
              )}
              {rev.badge && (
                <span
                  style={{ backgroundColor: badgeBg, color: badgeText }}
                  className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
                >
                  {rev.badge}
                </span>
              )}
            </div>
          </article>
        ))}
      </div>

      {items.length > 1 && (
        <button
          type="button"
          onClick={() => slideBy("next")}
          aria-label="Next review"
          className="absolute right-1 top-1/2 z-20 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-800 shadow-md backdrop-blur-xs transition hover:scale-105 hover:border-[#9AE655] hover:bg-white active:scale-95 sm:-right-3.5"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
