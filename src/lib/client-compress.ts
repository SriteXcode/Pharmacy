export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function swapExtensionToWebp(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, "");
  return `${base || "image"}.webp`;
}

async function decodeImageForCanvas(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => {
          ctx.drawImage(bitmap, 0, 0, w, h);
          bitmap.close();
        },
      };
    } catch {
      // Fall back to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image"));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => {
        ctx.drawImage(img, 0, 0, w, h);
      },
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function canvasToWebpBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/webp", quality);
  });
}

/**
 * Compresses an uploaded image in the browser, downscaling oversized photos
 * cleanly and encoding them in `.webp` format before upload.
 */
export async function compressImageToWebp(
  file: File,
  options?: { maxDimension?: number; initialQuality?: number }
): Promise<{
  file: File;
  originalBytes: number;
  finalBytes: number;
  convertedToWebp: boolean;
}> {
  const originalBytes = file.size;
  const maxDim = options?.maxDimension ?? 1600;
  const initialQuality = options?.initialQuality ?? 0.82;

  // Skip rasterizing vector SVGs
  if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
    return {
      file,
      originalBytes,
      finalBytes: originalBytes,
      convertedToWebp: false,
    };
  }

  try {
    const decoded = await decodeImageForCanvas(file);
    const scale = Math.min(
      1,
      maxDim / Math.max(decoded.width || 1, decoded.height || 1)
    );
    const targetWidth = Math.max(1, Math.round(decoded.width * scale));
    const targetHeight = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        file,
        originalBytes,
        finalBytes: originalBytes,
        convertedToWebp: false,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    decoded.draw(ctx, targetWidth, targetHeight);

    let blob = await canvasToWebpBlob(canvas, initialQuality);
    if (blob && blob.size > 550 * 1024) {
      const tighter = await canvasToWebpBlob(canvas, 0.68);
      if (tighter && tighter.size < blob.size) {
        blob = tighter;
      }
    }

    if (!blob || blob.type !== "image/webp") {
      return {
        file,
        originalBytes,
        finalBytes: originalBytes,
        convertedToWebp: false,
      };
    }

    const webpFile = new File([blob], swapExtensionToWebp(file.name), {
      type: "image/webp",
      lastModified: Date.now(),
    });

    return {
      file: webpFile,
      originalBytes,
      finalBytes: webpFile.size,
      convertedToWebp: true,
    };
  } catch {
    return {
      file,
      originalBytes,
      finalBytes: originalBytes,
      convertedToWebp: false,
    };
  }
}

/**
 * Compresses a PDF in the browser using `pdf-lib` object streams and clean
 * page-copy serialization, keeping the smaller file cleanly.
 */
export async function compressPdfFile(file: File): Promise<{
  file: File;
  originalBytes: number;
  finalBytes: number;
  compressed: boolean;
}> {
  const originalBytes = file.size;
  try {
    const { PDFDocument } = await import("pdf-lib");
    const bytes = await file.arrayBuffer();
    const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });

    const compactDoc = await PDFDocument.create();
    const pages = await compactDoc.copyPages(srcDoc, srcDoc.getPageIndices());
    for (const p of pages) {
      compactDoc.addPage(p);
    }

    const savedBytes = await compactDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
      updateFieldAppearances: false,
    });

    if (savedBytes.byteLength > 0 && savedBytes.byteLength < originalBytes) {
      const copy = new Uint8Array(savedBytes.byteLength);
      copy.set(savedBytes);
      const compactFile = new File([copy.buffer], file.name, {
        type: "application/pdf",
        lastModified: Date.now(),
      });
      return {
        file: compactFile,
        originalBytes,
        finalBytes: compactFile.size,
        compressed: true,
      };
    }

    return {
      file,
      originalBytes,
      finalBytes: originalBytes,
      compressed: false,
    };
  } catch {
    return {
      file,
      originalBytes,
      finalBytes: originalBytes,
      compressed: false,
    };
  }
}
