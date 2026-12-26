import Link from "next/link";
import { ArrowLeft, LogIn, Plus, SearchX, ShieldCheck } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12 text-slate-900">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        <div className="bg-gradient-to-br from-[#A7EC68] via-[#97E452] to-[#84D83B] px-6 py-6 text-[#0D2709]">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#143310]/12 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#143310]">
              <ShieldCheck className="h-3.5 w-3.5" />
              UP FSDA Portal • 404
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#143310] text-[#9AE655] shadow-sm">
              <div className="flex h-5 w-5 items-center justify-center rounded border-2 border-[#9AE655]">
                <Plus className="h-3.5 w-3.5 stroke-[3]" />
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/85 text-[#143310]">
              <SearchX className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[#0D2709] sm:text-3xl">
                Page Not Found
              </h1>
              <p className="text-xs font-bold text-[#183B12]">
                यह पेज या फार्मेसी पोर्टल उपलब्ध नहीं है
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-6">
          <p className="text-sm leading-relaxed text-slate-600">
            The pharmacy website, subdomain, or page you requested could not be
            found or is currently inactive. Please check the store URL or return
            to the main compliance portal.
          </p>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
            <p className="font-bold text-slate-800">Looking for a store?</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>Verify the store slug (for example, <code className="font-mono text-slate-800">/p/sharma-medical</code>).</li>
              <li>Store owners can sign in via the main login portal below.</li>
            </ul>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#143310] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1e4a18]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            <Link
              href="/login"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50"
            >
              <LogIn className="h-4 w-4 text-[#15803D]" />
              Owner Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
