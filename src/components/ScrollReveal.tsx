"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

export function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const staggerCards = Array.from(
      node.querySelectorAll<HTMLElement>(".gsap-card")
    );

    const forceVisible = () => {
      node.style.opacity = "1";
      node.style.transform = "none";
      for (const card of staggerCards) {
        card.style.opacity = "1";
        card.style.transform = "none";
      }
    };

    if (prefersReduced) {
      forceVisible();
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    let revealed = false;
    let observer: IntersectionObserver | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    let rafId = 0;

    const isAlreadyVisible = () => {
      const rect = node.getBoundingClientRect();
      return rect.top <= window.innerHeight * 0.96;
    };

    const ctx = gsap.context(() => {
      const revealNow = () => {
        if (revealed) return;
        revealed = true;
        observer?.disconnect();
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }

        gsap.fromTo(
          node,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.52,
            delay: delayMs > 0 ? delayMs / 1000 : 0,
            ease: "power3.out",
            clearProps: "opacity,transform",
            overwrite: "auto",
          }
        );

        if (staggerCards.length > 0) {
          gsap.fromTo(
            staggerCards,
            { opacity: 0, y: 16, scale: 0.985 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.45,
              stagger: 0.06,
              ease: "power2.out",
              clearProps: "opacity,transform",
              overwrite: "auto",
            }
          );
        }
      };

      if (isAlreadyVisible()) {
        revealNow();
        return;
      }

      // Only hide while waiting below the fold; redundant IntersectionObserver,
      // ScrollTrigger, and a safety fallback prevent stuck opacity: 0 after navigation.
      gsap.set(node, { opacity: 0, y: 20 });
      if (staggerCards.length > 0) {
        gsap.set(staggerCards, { opacity: 0, y: 16, scale: 0.985 });
      }

      ScrollTrigger.create({
        trigger: node,
        start: "top 92%",
        once: true,
        onEnter: revealNow,
        onEnterBack: revealNow,
      });

      if (typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
              revealNow();
            }
          },
          { threshold: 0.01, rootMargin: "0px 0px 80px 0px" }
        );
        observer.observe(node);
      }

      const handleSettled = () => {
        if (revealed) return;
        ScrollTrigger.refresh();
        if (isAlreadyVisible()) {
          revealNow();
        }
      };

      rafId = requestAnimationFrame(handleSettled);
      refreshTimer = setTimeout(handleSettled, 350);
      fallbackTimer = setTimeout(() => {
        if (!revealed && isAlreadyVisible()) {
          revealNow();
        } else if (!revealed) {
          revealed = true;
          forceVisible();
        }
      }, 1400);

      window.addEventListener("app:layout-settled", handleSettled);
      window.addEventListener("load", handleSettled, { once: true });

      return () => {
        window.removeEventListener("app:layout-settled", handleSettled);
        window.removeEventListener("load", handleSettled);
      };
    }, ref);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (refreshTimer) clearTimeout(refreshTimer);
      ctx.revert();
    };
  }, [delayMs]);

  return (
    <div ref={ref} className={`print:opacity-100 ${className}`}>
      {children}
    </div>
  );
}
