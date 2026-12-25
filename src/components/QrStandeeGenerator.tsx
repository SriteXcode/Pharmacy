"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, QrCode, ShieldCheck } from "lucide-react";
import type { PharmacyDTO } from "@/types/pharmacy";

interface QrStandeeGeneratorProps {
  pharmacy: PharmacyDTO;
  officialUrl: string;
  previewUrl?: string;
  compact?: boolean;
}

export function QrStandeeGenerator({
  pharmacy,
  officialUrl,
  previewUrl,
  compact = false,
}: QrStandeeGeneratorProps) {
  const [targetUrl, setTargetUrl] = useState(officialUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    QRCode.toDataURL(targetUrl, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: "H",
      color: { dark: "#0D2709", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [targetUrl]);

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `${pharmacy.slug}-fsda-qr.png`;
    a.click();
  };

  return (
    <div className={compact ? "space-y-3" : "space-y-5"}>
      {!compact && (
        <div className="print:hidden flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <QrCode className="h-5 w-5 text-[#15803D]" />
              Billing Counter QR Standee Generator
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Print and display this standee at your billing counter per UP FSDA
              Circular FSDA/OC/2026-27/3208 (Rule 5).
            </p>
            {previewUrl && previewUrl !== officialUrl && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTargetUrl(officialUrl)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    targetUrl === officialUrl
                      ? "border-[#143310] bg-[#F0FDF4] text-[#143310]"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Official Domain / Subdomain URL
                </button>
                <button
                  type="button"
                  onClick={() => setTargetUrl(previewUrl)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    targetUrl === previewUrl
                      ? "border-[#143310] bg-[#F0FDF4] text-[#143310]"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Local Test URL
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Download QR PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#143310] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e4a18]"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>
        </div>
      )}

      {/* Printable A4/A5 Standee */}
      <div
        className={`mx-auto rounded-2xl border-2 border-[#143310] bg-white text-center shadow-sm print:border-2 print:shadow-none ${
          compact ? "max-w-sm p-3" : "max-w-md p-6"
        }`}
      >
        {!compact && (
          <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#A7EC68] to-[#8CE046] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0D2709]">
            <ShieldCheck className="h-3.5 w-3.5" />
            UP FSDA Verification QR
          </div>
        )}

        <h2
          className={`font-black tracking-tight text-slate-900 ${
            compact ? "text-base" : "mt-3 text-xl"
          }`}
        >
          {pharmacy.name}
        </h2>
        <p className="mt-0.5 text-[11px] font-medium text-slate-600">
          {pharmacy.storeType === "hospital"
            ? "Hospital / Indoor Pharmacy"
            : "Licensed Retail Medical Store"}{" "}
          • {pharmacy.district}, UP
        </p>

        {pharmacy.licences.length > 0 && (
          <p className="mt-1 text-[10px] font-semibold text-slate-700">
            {pharmacy.licences
              .map((l) => `${l.formType}: ${l.licenceNumber}`)
              .join(" • ")}
          </p>
        )}

        <div className={compact ? "my-2 flex justify-center" : "my-5 flex justify-center"}>
          {qrDataUrl ? (
            <div className="rounded-xl border border-[#BBF7D0] bg-[#F7FEE7] p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt={`QR Code for ${pharmacy.name}`}
                className={
                  compact
                    ? "h-32 w-32 rounded-lg bg-white p-1"
                    : "h-52 w-52 rounded-lg bg-white p-1"
                }
              />
            </div>
          ) : (
            <div
              className={`flex items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400 ${
                compact ? "h-32 w-32" : "h-52 w-52"
              }`}
            >
              Generating QR...
            </div>
          )}
        </div>

        <div
          className={`rounded-xl border border-[#DCFCE7] bg-[#F7FEE7] px-3 ${
            compact ? "py-1.5" : "py-2"
          }`}
        >
          <p className="text-[9px] font-bold uppercase tracking-wide text-[#15803D]">
            Public URL (No Login Required)
          </p>
          <p className="mt-0.5 break-all font-mono text-[11px] font-bold text-[#0D2709]">
            {targetUrl}
          </p>
        </div>

        <div
          className={`border-t border-slate-100 text-[10px] text-slate-600 ${
            compact ? "mt-2 pt-1.5 space-y-0.5" : "mt-3 pt-2.5 space-y-1"
          }`}
        >
          <p className="font-semibold text-slate-800">
            Scan to view Drug Licence, Pharmacist &amp; Weekly Stock
            {pharmacy.storeType === "hospital" ? " (PTR/PTC/MRP)" : ""}
          </p>
          <p className="text-slate-500">
            दवा स्टॉक, ड्रग लाइसेंस व फार्मासिस्ट विवरण हेतु स्कैन करें •
            FSDA/OC/2026-27/3208
          </p>
        </div>

        {compact && (
          <div className="print:hidden mt-2.5 flex gap-2 border-t border-slate-100 pt-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!qrDataUrl}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Save QR PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#143310] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1e4a18]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Standee
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
