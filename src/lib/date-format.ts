const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const IST_OFFSET_MS = 330 * 60 * 1000;

/** Formats an ISO timestamp deterministically in IST ("24 Dec 2026") for SSR/client parity. */
export function formatIstShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(new Date(iso).getTime() + IST_OFFSET_MS);
  if (Number.isNaN(d.getTime())) return "—";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = MONTHS[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

/** Formats an ISO timestamp deterministically in IST ("24 Dec 2026, 09:30 AM"). */
export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(new Date(iso).getTime() + IST_OFFSET_MS);
  if (Number.isNaN(d.getTime())) return "—";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = MONTHS[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  let hours = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${day} ${month} ${year}, ${String(hours).padStart(2, "0")}:${minutes} ${ampm} IST`;
}

export function computeFreshness(
  iso: string | null | undefined,
  referenceNowMs: number
) {
  if (!iso) return { state: "overdue" as const, days: null };
  const updatedMs = new Date(iso).getTime();
  if (Number.isNaN(updatedMs)) return { state: "overdue" as const, days: null };
  const days = Math.floor(
    Math.max(0, referenceNowMs - updatedMs) / (1000 * 60 * 60 * 24)
  );
  if (days >= 7) return { state: "overdue" as const, days };
  if (days >= 5) return { state: "dueSoon" as const, days };
  return { state: "compliant" as const, days };
}

export function getCurrentTimestampMs(): number {
  return Date.now();
}
