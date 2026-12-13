import "server-only";

import Stripe from "stripe";

import type { PlanInterval } from "./plans";

/* =====================================================================
 *  Stripe の設定（サーバー専用。画面側のコードから読み込むとビルドが失敗する）
 *    STRIPE_SECRET_KEY     … シークレットキー（テストは sk_test_…、本番は sk_live_…）
 *    STRIPE_PRICE_MONTHLY  … 経過記録プラン 月額の価格ID（price_…）
 *    STRIPE_PRICE_YEARLY   … 経過記録プラン 年額の価格ID（price_…）
 *    STRIPE_WEBHOOK_SECRET … Webhookの署名シークレット（whsec_…）
 *  どれかが未設定なら、申し込みボタンは「準備中」になる（本番に先に出しても売り出されない）。
 * ===================================================================== */

export function billingEnabled(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_MONTHLY && process.env.STRIPE_PRICE_YEARLY,
  );
}

let client: Stripe | null = null;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(key);
  return client;
}

export function priceId(interval: PlanInterval): string {
  const id = interval === "month" ? process.env.STRIPE_PRICE_MONTHLY : process.env.STRIPE_PRICE_YEARLY;
  if (!id) throw new Error("STRIPE_PRICE_* is not set");
  return id;
}
