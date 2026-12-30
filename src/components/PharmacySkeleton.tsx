import { Loader2, Plus, ShieldCheck } from "lucide-react";

export function PharmacyPublicLoadingSkeleton() {
  return (
    <div className="relative min-h-screen bg-white text-slate-900">
      {/* Visible Active Loader Badge so Demo / Store Transitions Never Look Blank */}
      <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-white/45 px-4 backdrop-blur-[2px]">
        <div className="flex w-full max-w-xs flex-col items-center rounded-2xl border border-emerald-200 bg-white/95 p-5 text-center shadow-2xl shadow-emerald-950/10">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9AE655] text-[#0E280A] shadow-sm">
            <div className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-[#0E280A]">
              <Plus className="h-4 w-4 stroke-[3]" />
            </div>
          </div>
          <p className="mt-3 text-sm font-black tracking-tight text-slate-900">
            Loading Verified Store Demo...
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500">
            Fetching live medicines, licences &amp; QR portal
          </p>
          <div className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-[#F7FEE7] px-3.5 py-1.5 text-xs font-bold text-[#143310]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
            Opening Store Portal...
          </div>
        </div>
      </div>

      {/* Header Skeleton */}
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-[1220px] flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#9AE655] text-[#0E280A] animate-pulse">
              <div className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-[#0E280A]">
                <Plus className="h-4 w-4 stroke-[3]" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="h-5 w-52 animate-pulse rounded-lg bg-slate-200" />
              <div className="h-3 w-36 animate-pulse rounded-md bg-slate-100" />
            </div>
          </div>
          <div className="h-10 w-full animate-pulse rounded-full bg-slate-100 sm:w-80" />
        </div>
      </header>

      <main className="mx-auto max-w-[1220px] space-y-8 px-4 py-6 sm:px-6">
        {/* Hero Splash Banner Skeleton */}
        <div className="rounded-[28px] bg-gradient-to-br from-[#A7EC68]/80 via-[#97E452]/80 to-[#84D83B]/80 p-6 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#143310]/10 px-3.5 py-1.5 text-xs font-bold text-[#143310]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Loading UP FSDA Compliance Portal...
              </div>
              <div className="h-12 w-64 animate-pulse rounded-2xl bg-[#143310]/15" />
              <div className="h-4 w-full max-w-lg animate-pulse rounded-lg bg-[#143310]/10" />
              <div className="h-4 w-3/4 max-w-md animate-pulse rounded-lg bg-[#143310]/10" />
            </div>
            <div className="rounded-2xl bg-white p-6 shadow-lg lg:col-span-5">
              <div className="h-3 w-40 animate-pulse rounded bg-slate-200" />
              <div className="mt-4 flex items-center gap-4">
                <div className="h-16 w-16 animate-pulse rounded-2xl bg-[#DCFCE7]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-36 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stock Grid Cards Skeleton */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-7 w-44 animate-pulse rounded-lg bg-slate-200" />
            <div className="h-9 w-48 animate-pulse rounded-full bg-slate-100" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-2xl border border-slate-200/70 bg-[#F8FAFC] p-4"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-20 rounded-full bg-slate-200" />
                  <div className="h-5 w-16 rounded-full bg-[#DCFCE7]" />
                </div>
                <div className="mt-4 h-5 w-32 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-24 rounded bg-slate-100" />
                <div className="mt-4 h-8 w-full rounded-xl bg-white" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

export function PharmacyDashboardLoadingSkeleton() {
  return (
    <div className="relative min-h-screen bg-slate-50 p-6">
      <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-slate-50/45 px-4 backdrop-blur-[2px]">
        <div className="flex w-full max-w-xs flex-col items-center rounded-2xl border border-emerald-200 bg-white/95 p-5 text-center shadow-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-[#F7FEE7] px-3.5 py-1.5 text-xs font-bold text-[#143310]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
            Loading Store Dashboard...
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div className="space-y-2">
            <div className="h-4 w-32 animate-pulse rounded-full bg-[#DCFCE7]" />
            <div className="h-6 w-64 animate-pulse rounded-lg bg-slate-200" />
          </div>
          <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-200" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
