/* =====================================================================
 *  Stripe カスタマーポータル（プランの管理の画面）でできることの設定
 * ---------------------------------------------------------------------
 *  Stripe の管理画面で手作業の設定をしなくても済むように、ここの内容で自動で作る（portal.ts）。
 *  - 解約：期間の終わりで止まる（即時停止・返金なし）
 *  - プランの切り替え：長い期間へはすぐ（差額を精算）、短い期間へは今の期間が終わってから
 *  - 無料期間中に切り替えても、無料期間はそのまま続く
 *  - メールアドレスは変えられない（「無料は1人1回」の確認に使うため）
 * ===================================================================== */
import type Stripe from "stripe";

const SITE = "https://caremane-ai.com";

/** 設定の中身を変えたら数字を上げる（次に開いたとき、新しい設定が作られる） */
const VERSION = "1";

export const PORTAL_KEY = "caremane_portal";

/** 同じ内容の設定を見分けるための目印。価格を入れ替えたときも別の設定になる */
export const portalKey = (prices: string[]) => [VERSION, ...prices].join(":");

export function portalConfigParams(
  product: string,
  prices: string[],
): Stripe.BillingPortal.ConfigurationCreateParams {
  return {
    business_profile: {
      privacy_policy_url: `${SITE}/legal/privacy`,
      terms_of_service_url: `${SITE}/legal/terms`,
    },
    features: {
      customer_update: { enabled: false },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end", proration_behavior: "none" },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ["price"],
        products: [{ product, prices }],
        proration_behavior: "always_invoice",
        schedule_at_period_end: { conditions: [{ type: "shortening_interval" }] },
        trial_update_behavior: "continue_trial",
      },
    },
    metadata: { [PORTAL_KEY]: portalKey(prices) },
  };
}
