/* =====================================================================
 *  経過記録プラン（Stripeのサブスク）の料金と、決済画面に出す説明文
 *  ※ 料金を変えるときは、Stripeの価格・特商法表記・利用規約もあわせて直す
 * ===================================================================== */

export const PLAN_INTERVALS = ["month", "half_year", "year"] as const;
export type PlanInterval = (typeof PLAN_INTERVALS)[number];

export const isPlanInterval = (value: unknown): value is PlanInterval =>
  typeof value === "string" && (PLAN_INTERVALS as readonly string[]).includes(value);

export const PLANS: Record<PlanInterval, { label: string; price: number; every: string }> = {
  month: { label: "月額", price: 1980, every: "毎月" },
  half_year: { label: "6か月", price: 11400, every: "6か月ごとの" },
  year: { label: "年額", price: 21780, every: "毎年" },
};

/** 初回の無料期間（日数）。Stripeの無料期間は日数で決まるので「1か月」ではなく「30日間」 */
export const TRIAL_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;

/** Stripeの価格の「間隔」と「回数」→ プラン。6か月は「1か月 × 6」で登録される。想定外の組み合わせは null */
export function planFromRecurring(recurring: { interval?: string; interval_count?: number } | null | undefined): PlanInterval | null {
  const count = recurring?.interval_count ?? 1;
  if (recurring?.interval === "month" && count === 1) return "month";
  if (recurring?.interval === "month" && count === 6) return "half_year";
  if (recurring?.interval === "year" && count === 1) return "year";
  return null;
}

/** 例：「月額1,980円（税込）」 */
export const priceLabel = (interval: PlanInterval) => `${PLANS[interval].label}${yen(PLANS[interval].price)}（税込）`;

/** 日本時間の「M月D日」 */
export function jstMonthDay(date: Date): string {
  const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日`;
}

/** 無料期間が終わって有料になる日時 */
export const trialEndsAt = (now: Date) => new Date(now.getTime() + TRIAL_DAYS * DAY_MS);

/**
 * 決済画面（Stripe Checkout）の申込みボタンの近くに出す説明文。
 * 特商法の最終確認画面で必要な「無料期間と、そのあとの金額・課金日、自動更新、解約方法、返金なし」をまとめて出す。
 */
export function checkoutNotice(interval: PlanInterval, trialEligible: boolean, now: Date = new Date()): string {
  const plan = PLANS[interval];
  const cancel =
    "解約は、本サービスの「設定」画面の「プランの管理」からいつでもできます。解約後も、お支払い済みの期間の終わりまでご利用いただけます。お支払い済みの料金は返金いたしません（日割りでの返金もありません）。";
  if (trialEligible) {
    return [
      `最初の${TRIAL_DAYS}日間は無料です。${jstMonthDay(trialEndsAt(now))}から${priceLabel(interval)}を、${plan.every}同じ日に自動でお支払いいただきます（解約されるまで自動で更新されます）。`,
      `無料期間中に解約すれば、料金はかかりません。無料期間が終わる7日前にメールでお知らせします。`,
      cancel,
    ].join("");
  }
  return [
    `無料期間は、以前にご利用済みのためありません。本日から${priceLabel(interval)}を、${plan.every}同じ日に自動でお支払いいただきます（解約されるまで自動で更新されます）。`,
    `次回の更新日の前日までに解約すれば、次回以降の料金はかかりません。`,
    cancel,
  ].join("");
}
