"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";

export default function DownloadButton({ slug }: { slug: string }) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/events/${slug}/download`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error ?? "Download failed.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}-photos.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className="btn btn-secondary shrink-0"
    >
      <Icon name="download" className="size-4" />
      {loading ? "Zipping…" : "Download all"}
    </button>
  );
}
