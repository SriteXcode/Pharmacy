"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2, Plus } from "lucide-react";

function getLoadingLabel(path: string): string {
  if (path.includes("/dashboard")) {
    return "Opening Store Dashboard...";
  }
  if (path.includes("/login")) {
    return "Opening Store Login...";
  }
  if (path.startsWith("/p/") || path.startsWith("/site/")) {
    return "Opening Verified Store Demo...";
  }
  if (path.startsWith("/admin")) {
    return "Loading Super-Admin Console...";
  }
  return "Loading DigitalPharmacy...";
}

function RouteTransitionTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;

  const [navState, setNavState] = useState<{
    active: boolean;
    label: string;
    isStoreOrDemo: boolean;
  }>({
    active: false,
    label: "Loading DigitalPharmacy...",
    isStoreOrDemo: false,
  });

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentUrlRef = useRef(currentUrl);

  const stopLoader = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setNavState((prev) => (prev.active ? { ...prev, active: false } : prev));
  }, []);

  const startLoader = useCallback(
    (targetPath: string) => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      const isStoreOrDemo =
        targetPath.startsWith("/p/") ||
        targetPath.startsWith("/site/") ||
        targetPath.includes("/dashboard") ||
        targetPath.startsWith("/admin");

      setNavState({
        active: true,
        label: getLoadingLabel(targetPath),
        isStoreOrDemo,
      });

      // Failsafe dismissal if navigation is aborted or identical
      timeoutRef.current = setTimeout(() => {
        stopLoader();
      }, 10000);
    },
    [stopLoader]
  );

  // Stop loader cleanly as soon as the App Router commits the new URL
  useEffect(() => {
    currentUrlRef.current = currentUrl;
    const raf = requestAnimationFrame(() => {
      stopLoader();
    });
    return () => cancelAnimationFrame(raf);
  }, [currentUrl, stopLoader]);

  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      if (anchor.hasAttribute("download")) return;
      const targetAttr = anchor.getAttribute("target");
      if (targetAttr && targetAttr !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:") || rawHref.startsWith("javascript:")) {
        return;
      }

      try {
        const destUrl = new URL(anchor.href, window.location.origin);
        if (destUrl.origin !== window.location.origin) return;

        const nextRelative = `${destUrl.pathname}${destUrl.search}`;
        if (nextRelative === currentUrlRef.current) return;

        startLoader(destUrl.pathname);
      } catch {
        // Ignore malformed URLs
      }
    };

    const onCustomStart = (ev: Event) => {
      const detail = (ev as CustomEvent<{ href?: string }>).detail;
      startLoader(detail?.href || "");
    };

    const onPopState = () => {
      startLoader(window.location.pathname);
    };

    document.addEventListener("click", onDocumentClick, true);
    window.addEventListener("app:navigation-start", onCustomStart);
    window.addEventListener("popstate", onPopState);

    return () => {
      document.removeEventListener("click", onDocumentClick, true);
      window.removeEventListener("app:navigation-start", onCustomStart);
      window.removeEventListener("popstate", onPopState);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [startLoader]);

  if (!navState.active) return null;

  return (
    <>
      {/* Instant top progress bar */}
      <div
        role="progressbar"
        aria-label={navState.label}
        className="pointer-events-none fixed inset-x-0 top-0 z-[220] h-1 overflow-hidden bg-[#DCFCE7]"
      >
        <div className="h-full w-2/3 animate-[slideSideIn_0.9s_ease-in-out_infinite_alternate] rounded-full bg-gradient-to-r from-[#15803D] via-[#84D83B] to-[#143310]" />
      </div>

      {/* Prominent frosted loader card for demo/store transitions */}
      <div className="fixed inset-0 z-[210] flex items-center justify-center bg-white/75 px-4 backdrop-blur-xs">
        <div className="animate-modal-pop flex w-full max-w-xs flex-col items-center rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-2xl shadow-emerald-950/10">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9AE655] text-[#0E280A] shadow-sm">
            <div className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-[#0E280A]">
              <Plus className="h-4 w-4 stroke-[3]" />
            </div>
          </div>
          <p className="mt-3.5 text-sm font-black tracking-tight text-slate-900">
            {navState.label}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500">
            {navState.isStoreOrDemo
              ? "Preparing live stock, licences & compliance portal..."
              : "Syncing page content..."}
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-[#F7FEE7] px-3.5 py-1.5 text-xs font-bold text-[#143310]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
            Please wait...
          </div>
        </div>
      </div>
    </>
  );
}

export function RouteTransitionLoader() {
  return (
    <Suspense fallback={null}>
      <RouteTransitionTracker />
    </Suspense>
  );
}
