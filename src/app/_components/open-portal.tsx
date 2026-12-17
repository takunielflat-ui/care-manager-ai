"use client";

import { useState } from "react";

/** 「プランの管理」のボタン。サーバー側でStripeの画面を作り、そこへ進む（/api/billing/portal） */
export default function OpenPortal() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOpen() {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data: { url?: string; error?: string } = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error ?? "プランの管理を開けませんでした。時間をおいてお試しください。");
        setIsLoading(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("通信に失敗しました。電波の良いところで、もう一度お試しください。");
      setIsLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        disabled={isLoading}
        className="min-h-12 rounded-lg border border-teal-700 bg-white px-4 py-2.5 font-bold text-teal-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-950 dark:text-teal-400"
      >
        {isLoading ? "開いています..." : "解約・カード変更・プランの切り替え"}
      </button>
      {error && (
        <p role="alert" className="text-[15px] text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </>
  );
}
