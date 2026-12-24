"use client";

import { useState } from "react";

export function ManageSubscriptionButton({
  label,
  loadingLabel,
  returnPath,
}: {
  label: string;
  loadingLabel: string;
  returnPath: string;
}) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnPath }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoading(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="link cursor-pointer text-sm disabled:opacity-60"
    >
      {loading ? loadingLabel : label}
    </button>
  );
}
