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

    if (prefersReduced) {
      node.style.opacity = "1";
      node.style.transform = "none";
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      gsap.fromTo(
        node,
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          delay: delayMs > 0 ? delayMs / 1000 : 0,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: node,
            start: "top 88%",
            once: true,
          },
        }
      );

      const staggerCards = node.querySelectorAll<HTMLElement>(".gsap-card");
      if (staggerCards.length > 0) {
        gsap.fromTo(
          staggerCards,
          { opacity: 0, y: 20, scale: 0.98 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.55,
            stagger: 0.08,
            ease: "power2.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: node,
              start: "top 85%",
              once: true,
            },
          }
        );
      }

      const parallaxMedia = node.querySelectorAll<HTMLElement>(".gsap-parallax");
      if (parallaxMedia.length > 0) {
        gsap.fromTo(
          parallaxMedia,
          { y: 18 },
          {
            y: -14,
            ease: "none",
            scrollTrigger: {
              trigger: node,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.8,
            },
          }
        );
      }
    }, ref);

    return () => ctx.revert();
  }, [delayMs]);

  return (
    <div ref={ref} className={`print:opacity-100 ${className}`}>
      {children}
    </div>
  );
}
