"use client";

import { useRef, useState, useCallback } from "react";
import { Icon } from "@/components/Icon";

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
        className={`relative flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
          dragOver
            ? "border-accent bg-accent-soft"
            : "border-line bg-surface hover:border-accent"
        }`}
      >
        <span className="flex size-14 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Icon name="camera" className="size-7" />
        </span>
        <p className="mt-5 text-lg font-semibold tracking-tight text-ink">{t.tapToChoose}</p>
        <p className="mt-1 text-sm text-subtle">{t.formatsHint}</p>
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
            <div key={p.url} className="relative aspect-square overflow-hidden rounded-lg bg-sunken">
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
          className="btn btn-primary btn-lg w-full"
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
            <div className="notice notice-success py-4 text-center">
              <p className="flex items-center justify-center gap-2 font-semibold">
                <Icon name="check" />
                <span>{okCount} {okCount === 1 ? t.successSingular : t.successPlural} {eventName}!</span>
              </p>
              {state === "done" && (
                <button
                  onClick={() => { setState("idle"); setResults([]); }}
                  className="mt-2 cursor-pointer text-sm underline underline-offset-4"
                >
                  {t.uploadMore}
                </button>
              )}
            </div>
          )}
          {results.filter((r) => !r.ok).map((r, i) => (
            <div key={i} className="notice notice-error break-words">
              <span className="font-medium">{r.filename}:</span> {r.error}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
