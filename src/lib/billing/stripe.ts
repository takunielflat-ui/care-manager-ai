import "server-only";

import Stripe from "stripe";

import type { PlanInterval } from "./plans";

/* =====================================================================
 *  Stripe の設定（サーバー専用。画面側のコードから読み込むとビルドが失敗する）
 *    STRIPE_SECRET_KEY     … シークレットキー（テストは sk_test_…、本番は sk_live_…）
 *    STRIPE_PRICE_MONTHLY  … 経過記録プラン 月額の価格ID（price_…）
 *    STRIPE_PRICE_HALF_YEARLY … 経過記録プラン 6か月の価格ID（price_…）
 *    STRIPE_PRICE_YEARLY   … 経過記録プラン 年額の価格ID（price_…）
 *    STRIPE_WEBHOOK_SECRET … Webhookの署名シークレット（whsec_…）
 *  どれかが未設定なら、申し込みボタンは「準備中」になる（本番に先に出しても売り出されない）。
 * ===================================================================== */

/**
 * 本番のキー（sk_live_・権限を絞った rk_live_）は、本番環境（VERCEL_ENV=production）でしか使わない。
 * 確認用（Preview）や手元で本番のキーが入っていたら、キーがないものとして扱う（実際の課金を防ぐ）。
 */
export function usableSecretKey(
  key: string | undefined = process.env.STRIPE_SECRET_KEY,
  vercelEnv: string | undefined = process.env.VERCEL_ENV,
): string | null {
  if (!key) return null;
  if (/^(sk|rk)_live_/.test(key) && vercelEnv !== "production") return null;
  return key;
}

/** プランごとの価格ID（未設定なら undefined） */
function priceIds(): Record<PlanInterval, string | undefined> {
  return {
    month: process.env.STRIPE_PRICE_MONTHLY,
    half_year: process.env.STRIPE_PRICE_HALF_YEARLY,
    year: process.env.STRIPE_PRICE_YEARLY,
  };
}

export function billingEnabled(): boolean {
  return Boolean(usableSecretKey()) && Object.values(priceIds()).every(Boolean);
}

/** アセスメント（買い切り）を売れる状態か。価格IDは使わないので、キーだけで決まる */
export function assessmentSaleEnabled(): boolean {
  return Boolean(usableSecretKey());
}

let client: Stripe | null = null;

export function getStripe(): Stripe {
  const key = usableSecretKey();
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set (or is a live key outside production)");
  client ??= new Stripe(key);
  return client;
}

export function priceId(interval: PlanInterval): string {
  const id = priceIds()[interval];
  if (!id) throw new Error("STRIPE_PRICE_* is not set");
  return id;
}
