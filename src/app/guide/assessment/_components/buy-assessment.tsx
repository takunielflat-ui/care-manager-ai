"use client";

import { track } from "@vercel/analytics";
import { useState } from "react";

import { ANALYTICS_EVENTS } from "@/lib/analytics";

/** アセスメント機能の購入ボタン。決済画面はサーバー側で作る（/api/billing/checkout-assessment） */
export default function BuyAssessment() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleBuy() {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout-assessment", { method: "POST" });
      const data: { url?: string; error?: string } = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error ?? "ご購入の画面を開けませんでした。時間をおいてお試しください。");
        setIsLoading(false);
        return;
      }
      track(ANALYTICS_EVENTS.assessmentCheckout);
      window.location.assign(data.url);
    } catch {
      setError("通信に失敗しました。電波の良いところで、もう一度お試しください。");
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={handleBuy}
        disabled={isLoading}
        className="rounded-lg bg-teal-700 px-4 py-3 text-lg font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? "ご購入の画面を開いています..." : "購入する"}
      </button>
      {error && (
        <p role="alert" className="text-[15px] text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
