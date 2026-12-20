"use client";

import { track } from "@vercel/analytics";
import { useState } from "react";

import { ANALYTICS_EVENTS } from "@/lib/analytics";
import { PLANS, priceLabel, TRIAL_DAYS, type PlanInterval } from "@/lib/billing/plans";

/**
 * 経過記録プランの申し込みボタン。月額／6か月／年額を選んで、Stripeの決済画面へ進む。
 * 決済画面はサーバー側で作る（/api/billing/checkout）。決済リンクは使わない。
 */
export default function StartTrial({ trialEligible }: { trialEligible: boolean }) {
  const [interval, setPlanInterval] = useState<PlanInterval>("month");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStart() {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval }),
      });
      const data: { url?: string; error?: string } = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error ?? "お申し込み画面を開けませんでした。時間をおいてお試しください。");
        setIsLoading(false);
        return;
      }
      track(ANALYTICS_EVENTS.recordsCheckout);
      window.location.assign(data.url);
    } catch {
      setError("通信に失敗しました。電波の良いところで、もう一度お試しください。");
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-bold text-zinc-900 dark:text-zinc-50">お支払いの単位</legend>
        {(Object.keys(PLANS) as PlanInterval[]).map((key) => (
          <label
            key={key}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-zinc-300 bg-white px-4 py-3 dark:border-zinc-700 dark:bg-zinc-950"
          >
            <input
              type="radio"
              name="interval"
              value={key}
              checked={interval === key}
              onChange={() => setPlanInterval(key)}
              className="size-5 accent-teal-700"
            />
            <span>
              {priceLabel(key)}
              {key === "half_year" && <span className="ml-2 text-sm text-teal-700 dark:text-teal-400">1か月あたり1,900円</span>}
              {key === "year" && <span className="ml-2 text-sm text-teal-700 dark:text-teal-400">11か月分で12か月</span>}
            </span>
          </label>
        ))}
      </fieldset>

      <button
        type="button"
        onClick={handleStart}
        disabled={isLoading}
        className="rounded-lg bg-teal-700 px-4 py-3 text-lg font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? "お申し込み画面を開いています..." : trialEligible ? `${TRIAL_DAYS}日間無料で試す` : "申し込む"}
      </button>
      {error && (
        <p role="alert" className="text-[15px] text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
