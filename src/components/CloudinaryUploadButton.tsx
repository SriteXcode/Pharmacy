"use client";

import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { normalizeDisplayImageUrl } from "@/lib/media-url";
import { useToast } from "@/components/ToastProvider";

interface CloudinaryUploadButtonProps {
  label: string;
  folder?: string;
  allowPdf?: boolean;
  onUploaded: (url: string, fileType: "image" | "pdf") => void;
}

export function CloudinaryUploadButton({
  label,
  folder = "up-fsda-pharmacies",
  allowPdf = false,
  onUploaded,
}: CloudinaryUploadButtonProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError("");

    try {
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
      formData.append("file", file);
      formData.append("api_key", signData.apiKey);
      formData.append("timestamp", String(signData.timestamp));
      formData.append("signature", signData.signature);
      formData.append("folder", signData.folder);

      const endpoint = allowPdf ? "auto/upload" : "image/upload";
      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${signData.cloudName}/${endpoint}`,
        { method: "POST", body: formData }
      );
      const uploadData = await uploadRes.json();

      if (!uploadRes.ok || !uploadData.secure_url) {
        const msg = uploadData.error?.message || "Cloudinary upload failed.";
        setError(msg);
        toast.error(msg);
        return;
      }

      const isPdf =
        file.type === "application/pdf" ||
        uploadData.format === "pdf" ||
        String(uploadData.secure_url).toLowerCase().endsWith(".pdf");

      const outUrl = isPdf
        ? uploadData.secure_url
        : normalizeDisplayImageUrl(uploadData.secure_url);

      toast.success(isPdf ? "PDF uploaded successfully." : "Image uploaded successfully.");
      onUploaded(outUrl, isPdf ? "pdf" : "image");
    } catch {
      const msg = "Network error while uploading file.";
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div>
      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
        {uploading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Upload className="h-3.5 w-3.5" />
        )}
        {uploading ? "Uploading..." : label}
        <input
          type="file"
          accept={allowPdf ? "image/*,.pdf,application/pdf" : "image/*"}
          onChange={handleFileChange}
          disabled={uploading}
          className="hidden"
        />
      </label>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
