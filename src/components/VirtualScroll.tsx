"use client";

import { useMemo, useState } from "react";

interface UseVirtualWindowOptions {
  count: number;
  itemHeight: number;
  containerHeight: number;
  overscan?: number;
  threshold?: number;
}

export function useVirtualWindow({
  count,
  itemHeight,
  containerHeight,
  overscan = 6,
  threshold = 20,
}: UseVirtualWindowOptions) {
  const [scrollTop, setScrollTop] = useState(0);

  const isVirtualized = count > threshold;

  const { startIndex, endIndex, topSpacer, bottomSpacer } = useMemo(() => {
    if (!isVirtualized || count === 0) {
      return {
        startIndex: 0,
        endIndex: count,
        topSpacer: 0,
        bottomSpacer: 0,
      };
    }

    const visibleCount = Math.ceil(containerHeight / itemHeight);
    const rawStart = Math.floor(scrollTop / itemHeight) - overscan;
    const maxStart = Math.max(0, count - visibleCount);
    const start = Math.min(maxStart, Math.max(0, rawStart));
    const end = Math.min(count, start + visibleCount + overscan * 2);

    return {
      startIndex: start,
      endIndex: end,
      topSpacer: start * itemHeight,
      bottomSpacer: Math.max(0, (count - end) * itemHeight),
    };
  }, [isVirtualized, count, containerHeight, itemHeight, scrollTop, overscan]);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  return {
    onScroll,
    isVirtualized,
    startIndex,
    endIndex,
    topSpacer,
    bottomSpacer,
  };
}
