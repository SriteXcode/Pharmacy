"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Upload } from "lucide-react";
import { normalizeDisplayImageUrl } from "@/lib/media-url";
import {
  compressImageToWebp,
  compressPdfFile,
  formatBytes,
} from "@/lib/client-compress";
import { useToast } from "@/components/ToastProvider";

interface CloudinaryUploadButtonProps {
  label: string;
  folder?: string;
  allowPdf?: boolean;
  onUploaded: (url: string, fileType: "image" | "pdf") => void;
}

type UploadStage = "idle" | "compressing" | "signing" | "uploading";

function uploadWithProgress(
  url: string,
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.max(5, Math.round((event.loaded / event.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      onProgress(100);
      try {
        const parsed = JSON.parse(xhr.responseText || "{}") as Record<string, unknown>;
        resolve({ status: xhr.status, body: parsed });
      } catch {
        resolve({ status: xhr.status, body: {} });
      }
    };

    xhr.onerror = () => reject(new Error("Network error while uploading file."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(formData);
  });
}

export function CloudinaryUploadButton({
  label,
  folder = "up-fsda-pharmacies",
  allowPdf = false,
  onUploaded,
}: CloudinaryUploadButtonProps) {
  const [stage, setStage] = useState<UploadStage>("idle");
  const [progress, setProgress] = useState(0);
  const [sizeInfo, setSizeInfo] = useState("");
  const [error, setError] = useState("");
  const toast = useToast();

  const busy = stage !== "idle";

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setStage("compressing");
    setProgress(8);
    setSizeInfo("");
    setError("");

    try {
      const isRawPdf =
        rawFile.type === "application/pdf" ||
        rawFile.name.toLowerCase().endsWith(".pdf");

      let uploadFile = rawFile;
      let summary = "";

      if (isRawPdf) {
        const res = await compressPdfFile(rawFile);
        uploadFile = res.file;
        summary = res.compressed
          ? `PDF compressed: ${formatBytes(res.originalBytes)} → ${formatBytes(res.finalBytes)}`
          : `PDF ready (${formatBytes(res.finalBytes)})`;
      } else if (rawFile.type.startsWith("image/")) {
        const res = await compressImageToWebp(rawFile);
        uploadFile = res.file;
        summary = res.convertedToWebp
          ? `WebP: ${formatBytes(res.originalBytes)} → ${formatBytes(res.finalBytes)}`
          : `Image ready (${formatBytes(res.finalBytes)})`;
      }

      setSizeInfo(summary);
      setStage("signing");
      setProgress(16);

      const signRes = await fetch("/api/cloudinary/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder }),
      });
      const signData = await signRes.json();

      if (!signRes.ok) {
        const msg = signData.error || "Cloudinary signing failed.";
        setError(msg);
        toast.error(msg);
        return;
      }

      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("api_key", signData.apiKey);
      formData.append("timestamp", String(signData.timestamp));
      formData.append("signature", signData.signature);
      formData.append("folder", signData.folder);

      setStage("uploading");
      setProgress(22);

      const endpoint = allowPdf ? "auto/upload" : "image/upload";
      const { status, body: uploadData } = await uploadWithProgress(
        `https://api.cloudinary.com/v1_1/${signData.cloudName}/${endpoint}`,
        formData,
        (pct) => setProgress(Math.max(22, pct))
      );

      const secureUrl =
        typeof uploadData.secure_url === "string" ? uploadData.secure_url : "";
      const cloudErr =
        uploadData.error &&
        typeof uploadData.error === "object" &&
        "message" in uploadData.error
          ? String((uploadData.error as { message?: string }).message)
          : "";

      if (status < 200 || status >= 300 || !secureUrl) {
        const msg = cloudErr || "Cloudinary upload failed.";
        setError(msg);
        toast.error(msg);
        return;
      }

      const isPdf =
        isRawPdf ||
        uploadData.format === "pdf" ||
        secureUrl.toLowerCase().endsWith(".pdf");

      const outUrl = isPdf ? secureUrl : normalizeDisplayImageUrl(secureUrl);

      toast.success(
        isPdf
          ? `PDF uploaded (${summary || "compressed"}).`
          : `WebP image uploaded (${summary || "optimized"}).`
      );
      onUploaded(outUrl, isPdf ? "pdf" : "image");
    } catch {
      const msg = "Network error while uploading file.";
      setError(msg);
      toast.error(msg);
    } finally {
      setStage("idle");
      setProgress(0);
      e.target.value = "";
    }
  };

  const buttonText =
    stage === "compressing"
      ? "Optimizing..."
      : stage === "signing"
        ? "Preparing..."
        : stage === "uploading"
          ? `Uploading ${progress}%`
          : label;

  return (
    <div className="space-y-1.5">
      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-teal-400 hover:bg-slate-50 active:translate-y-0">
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
        ) : (
          <Upload className="h-3.5 w-3.5" />
        )}
        <span>{buttonText}</span>
        <input
          type="file"
          accept={allowPdf ? "image/*,.pdf,application/pdf" : "image/*"}
          onChange={handleFileChange}
          disabled={busy}
          className="hidden"
        />
      </label>

      {busy && (
        <div className="w-48 space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-200 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[10px] font-medium text-slate-500">
            {stage === "compressing"
              ? "Compressing & converting to WebP/PDF..."
              : stage === "signing"
                ? "Securing upload token..."
                : `Uploading... ${progress}%`}
            {sizeInfo ? ` • ${sizeInfo}` : ""}
          </p>
        </div>
      )}

      {!busy && sizeInfo && !error && (
        <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          {sizeInfo}
        </p>
      )}

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
