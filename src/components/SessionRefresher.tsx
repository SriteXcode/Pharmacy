"use client";

import { useEffect, useRef } from "react";

const REFRESH_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes (access cookie is 15m)

export function SessionRefresher() {
  const lastRefreshRef = useRef<number>(0);

  useEffect(() => {
    let active = true;

    const tryRefresh = async () => {
      if (!active) return;
      const now = Date.now();
      if (now - lastRefreshRef.current < 60_000) return;

      try {
        const me = await fetch("/api/auth/me", { credentials: "same-origin" });
        if (me.status === 401) {
          await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "same-origin",
          });
          lastRefreshRef.current = Date.now();
          return;
        }
        if (me.ok && now - lastRefreshRef.current >= REFRESH_INTERVAL_MS) {
          await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "same-origin",
          });
          lastRefreshRef.current = Date.now();
        }
      } catch {
        // Ignore transient network failures
      }
    };

    const interval = setInterval(() => {
      void tryRefresh();
    }, REFRESH_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void tryRefresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return null;
}
