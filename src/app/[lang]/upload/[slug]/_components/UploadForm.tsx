"use client";

import { useRef, useState, useCallback } from "react";

export type UploadFormT = {
  tapToChoose: string;
  formatsHint: string;
  uploadMore: string;
  networkError: string;
  fileTooLarge: string;
  photoFailed: string;
  unsupportedType: string;
  serverError: string;
  /** Messages for errors that reject a whole request, by the API's `code`. */
  rejected: Record<string, string>;
  upload: string;
  photo: string;
  photos: string;
  preparing: string;
  uploading: string;
  successSingular: string;
  successPlural: string;
};

type UploadState = "idle" | "resizing" | "uploading" | "done" | "error";
type FileResult = { filename: string; ok: boolean; url?: string; error?: string };
type Selected = { file: File; url: string };
type Prepared = { item: Selected; blob: Blob; name: string };
type UploadResponse = {
  results?: { index: number; filename: string; url: string }[];
  errors?: { index: number; filename: string; code: "unsupported" | "failed" }[];
  code?: string;
};

const MAX_DIMENSION = 2048;
const JPEG_QUALITY = 0.82;
const MAX_FILES = 10;
// Vercel rejects request bodies over 4.5 MB, so photos are packed into
// requests that stay safely under that.
const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
// Statuses that would reject every remaining request too (event closed or at
// its limit, event missing, rate limited).
const STOP_STATUSES = [403, 404, 429];

/** Group photos, in order, into as few requests as fit the size limit. */
function packBatches(photos: Prepared[]): Prepared[][] {
  const batches: Prepared[][] = [];
  let size = 0;
  for (const photo of photos) {
    if (batches.length === 0 || size + photo.blob.size > MAX_REQUEST_BYTES) {
      batches.push([]);
      size = 0;
    }
    batches[batches.length - 1].push(photo);
    size += photo.blob.size;
  }
  return batches;
}

async function resizeToJpeg(file: File): Promise<{ blob: Blob; name: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve({ blob, name: file.name.replace(/\.[^.]+$/, "") + ".jpg" });
          else reject(new Error(`Could not process ${file.name}`));
        },
        "image/jpeg",
        JPEG_QUALITY
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not load ${file.name}`));
    };
    img.src = objectUrl;
  });
}

export function UploadForm({
  slug,
  eventName,
  t,
}: {
  slug: string;
  eventName: string;
  t: UploadFormT;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>("idle");
  const [selected, setSelected] = useState<Selected[]>([]);
  const [results, setResults] = useState<FileResult[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState("");

  const nWord = (count: number) => (count === 1 ? t.photo : t.photos);

  const isWorking = state === "resizing" || state === "uploading";

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return;
    const items = Array.from(files).slice(0, MAX_FILES);
    setSelected(items.map((file) => ({ file, url: URL.createObjectURL(file) })));
    setState("idle");
    setResults([]);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (!isWorking) handleFiles(e.dataTransfer.files);
    },
    [handleFiles, isWorking]
  );

  const handleUpload = async () => {
    if (selected.length === 0) return;

    setState("resizing");
    setResults([]);

    const outcomes: FileResult[] = [];
    // Photos that didn't make it stay selected, so a retry sends only those.
    const failed: Selected[] = [];
    const fail = (item: Selected, error: string) => {
      outcomes.push({ filename: item.file.name, ok: false, error });
      failed.push(item);
    };

    const prepared: Prepared[] = [];
    for (let i = 0; i < selected.length; i++) {
      setProgress(`${t.preparing} ${i + 1} / ${selected.length}…`);
      const item = selected[i];
      let photo: Prepared;
      try {
        photo = { item, ...(await resizeToJpeg(item.file)) };
      } catch {
        // The browser can't decode it (e.g. HEIC on desktop); send the original.
        photo = { item, blob: item.file, name: item.file.name };
      }
      if (photo.blob.size > MAX_REQUEST_BYTES) fail(item, t.fileTooLarge);
      else prepared.push(photo);
    }

    setState("uploading");
    let sent = 0;
    let stopError: string | null = null;

    for (const batch of packBatches(prepared)) {
      if (stopError !== null) {
        for (const { item } of batch) fail(item, stopError);
        continue;
      }

      setProgress(`${t.uploading} ${sent + batch.length} / ${prepared.length}…`);
      const formData = new FormData();
      formData.append("slug", slug);
      batch.forEach(({ blob, name }) => formData.append("files", blob, name));

      try {
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        // Platform-level errors (413, 504) aren't JSON.
        const data: UploadResponse | null = await res.json().catch(() => null);

        if (!res.ok || !data) {
          const error = data
            ? (t.rejected[data.code ?? ""] ?? t.serverError)
            : `${t.networkError} (${res.status})`;
          for (const { item } of batch) fail(item, error);
          if (STOP_STATUSES.includes(res.status)) stopError = error;
        } else {
          for (const r of data.results ?? []) {
            outcomes.push({ filename: r.filename, ok: true, url: r.url });
          }
          for (const e of data.errors ?? []) {
            fail(batch[e.index].item, e.code === "unsupported" ? t.unsupportedType : t.photoFailed);
          }
        }
      } catch {
        for (const { item } of batch) fail(item, t.networkError);
        stopError = t.networkError;
      }
      sent += batch.length;
    }

    setResults(outcomes);
    setSelected(failed);
    setProgress("");
    setState(failed.length > 0 ? "error" : "done");
  };

  const okCount = results.filter((r) => r.ok).length;

  return (
    <div className="space-y-5">
      {/* Drop zone */}
      <div
        onClick={() => !isWorking && inputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
          dragOver
            ? "border-black bg-zinc-50 dark:border-white dark:bg-zinc-800"
            : "border-zinc-300 hover:border-zinc-400 dark:border-zinc-600 dark:hover:border-zinc-400"
        }`}
      >
        <span className="text-4xl">📷</span>
        <p className="mt-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">{t.tapToChoose}</p>
        <p className="mt-1 text-xs text-zinc-400">{t.formatsHint}</p>
        <input
          ref={inputRef}
          type="file"
          name="files"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            // Let the same photo be picked again later.
            e.target.value = "";
          }}
        />
      </div>

      {/* Previews */}
      {selected.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {selected.map((p) => (
            <div key={p.url} className="relative aspect-square overflow-hidden rounded-lg bg-zinc-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.file.name} className="h-full w-full object-cover" />
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      {selected.length > 0 && state !== "done" && (
        <button
          onClick={handleUpload}
          disabled={isWorking}
          className="w-full rounded-xl bg-black py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-100"
        >
          {isWorking
            ? progress
            : `${t.upload} ${selected.length} ${nWord(selected.length)}`}
        </button>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-2">
          {okCount > 0 && (
            <div className="rounded-xl bg-green-50 px-4 py-3 text-center dark:bg-green-950">
              <p className="text-sm font-semibold text-green-700 dark:text-green-400">
                ✅ {okCount} {okCount === 1 ? t.successSingular : t.successPlural} {eventName}!
              </p>
              {state === "done" && (
                <button
                  onClick={() => { setState("idle"); setResults([]); }}
                  className="mt-2 text-xs text-green-600 underline underline-offset-2 dark:text-green-500"
                >
                  {t.uploadMore}
                </button>
              )}
            </div>
          )}
          {results.filter((r) => !r.ok).map((r, i) => (
            <div key={i} className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
              <span className="font-medium">{r.filename}:</span> {r.error}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
