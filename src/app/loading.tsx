import { Loader2, Plus } from "lucide-react";

export default function RootLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 text-center text-slate-900">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9AE655] text-[#0E280A] shadow-md">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#0E280A]">
          <Plus className="h-4 w-4 stroke-[3]" />
        </div>
      </div>
      <p className="mt-4 text-sm font-black tracking-tight text-slate-900">
        Loading DigitalPharmacy...
      </p>
      <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-[#F7FEE7] px-4 py-1.5 text-xs font-bold text-[#143310]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15803D]" />
        Preparing Portal...
      </div>
    </div>
  );
}
