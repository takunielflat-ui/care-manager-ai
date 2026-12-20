/* =====================================================================
 *  アセスメント機能（買い切り）の料金・決済画面の説明文・支払い済みかどうかの判定
 *  ※ 料金を変えるときは、特商法表記もあわせて直す
 * ===================================================================== */
import { yen } from "./plans.ts";

export const ASSESSMENT_PRICE = 1980;
export const ASSESSMENT_PRICE_LABEL = `${yen(ASSESSMENT_PRICE)}（税込・買い切り）`;

/** 決済（Checkout Session）に付ける目印。Webhook はこれがある決済だけを扱う */
export const ASSESSMENT_PRODUCT = "assessment";

/** 決済画面の購入ボタンの近くに出す説明文（特商法の最終確認画面に必要な内容） */
export const ASSESSMENT_CHECKOUT_NOTICE = [
  `アセスメント機能の代金${yen(ASSESSMENT_PRICE)}（税込）を、今回1回だけお支払いいただきます。月額料金はなく、自動更新もありません。`,
  "お支払いの完了後、すぐにご利用いただけます（サービス提供期間中）。",
  "デジタルサービスの性質上、ご購入後の返金はいたしません。当方の不具合によりご利用いただけない場合は、全額を返金いたします。",
].join("");

/** Checkout Session のうち、ここで使う部分だけ */
export type CheckoutSessionLike = {
  id: string;
  mode: string | null;
  payment_status: string;
  metadata?: Record<string, string> | null;
};

/** 買い切りの決済が終わった知らせなら、取り直すべき Checkout Session のID。関係ないイベントは null */
export function paymentSessionIdFromEvent(event: { type: string; data: { object: unknown } }): string | null {
  if (event.type !== "checkout.session.completed") return null;
  const obj = event.data.object as { id?: unknown; mode?: unknown };
  return obj.mode === "payment" && typeof obj.id === "string" ? obj.id : null;
}

/**
 * アセスメントの代金を支払い済みの決済なら、権限を付ける相手の利用者ID。それ以外は null。
 * 以前の決済リンクからの購入は利用者IDがないので null（今までどおり手作業で付ける）。
 */
export function paidAssessmentUserId(session: CheckoutSessionLike): string | null {
  if (session.mode !== "payment" || session.payment_status !== "paid") return null;
  if (session.metadata?.product !== ASSESSMENT_PRODUCT) return null;
  return session.metadata.user_id || null;
}
