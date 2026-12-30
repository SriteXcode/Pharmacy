"use client";

import { RouteErrorFallback } from "@/components/RouteErrorFallback";

export default function PreviewStoreError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorFallback
      error={error}
      reset={reset}
      title="Could not open store demo"
    />
  );
}
