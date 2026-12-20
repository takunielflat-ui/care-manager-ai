/* =====================================================================
 *  アセスメント（買い切り）の購入 → 権限の自動付与のテスト
 *    node --test src/lib/billing/assessment.test.ts
 * ===================================================================== */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { ASSESSMENT_CHECKOUT_NOTICE, ASSESSMENT_PRICE_LABEL, paidAssessmentUserId, paymentSessionIdFromEvent } from "./assessment.ts";
import { subscriptionIdFromEvent } from "./sync.ts";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

const paid = {
  id: "cs_1",
  mode: "payment",
  payment_status: "paid",
  metadata: { user_id: "user-1", product: "assessment" } as Record<string, string>,
};

test("支払い済みで、このアプリの購入（利用者IDあり）なら、その人に付ける", () => {
  assert.equal(paidAssessmentUserId(paid), "user-1");
});

test("未払い・目印なし・別の商品・利用者IDなし・サブスクには付けない", () => {
  for (const payment_status of ["unpaid", "no_payment_required"]) assert.equal(paidAssessmentUserId({ ...paid, payment_status }), null);
  assert.equal(paidAssessmentUserId({ ...paid, metadata: {} }), null); // 以前の決済リンク
  assert.equal(paidAssessmentUserId({ ...paid, metadata: null }), null);
  assert.equal(paidAssessmentUserId({ ...paid, metadata: { user_id: "user-1", product: "other" } }), null);
  assert.equal(paidAssessmentUserId({ ...paid, metadata: { product: "assessment" } }), null);
  assert.equal(paidAssessmentUserId({ ...paid, mode: "subscription" }), null);
});

test("イベントの振り分け：買い切りとサブスクを取り違えない", () => {
  const event = (type: string, object: unknown) => ({ type, data: { object } });
  const payment = event("checkout.session.completed", { id: "cs_1", mode: "payment", subscription: null });
  const subscription = event("checkout.session.completed", { id: "cs_2", mode: "subscription", subscription: "sub_1" });
  assert.equal(paymentSessionIdFromEvent(payment), "cs_1");
  assert.equal(subscriptionIdFromEvent(payment), null);
  assert.equal(paymentSessionIdFromEvent(subscription), null);
  assert.equal(subscriptionIdFromEvent(subscription), "sub_1");
  assert.equal(paymentSessionIdFromEvent(event("checkout.session.expired", { id: "cs_3", mode: "payment" })), null);
});

test("決済画面の説明文：金額・1回だけ・自動更新なし・提供時期・返金", () => {
  for (const part of ["1,980円（税込）", "1回だけ", "自動更新もありません", "すぐにご利用", "返金はいたしません", "全額を返金"]) {
    assert.ok(ASSESSMENT_CHECKOUT_NOTICE.includes(part), part);
  }
  assert.ok(ASSESSMENT_CHECKOUT_NOTICE.length <= 1200);
  assert.equal(ASSESSMENT_PRICE_LABEL, "1,980円（税込・買い切り）");
  assert.ok(read("app/legal/tokushoho/page.tsx").includes("アセスメント機能：1,980円（税込・買い切り）"));
});

test("Webhook：署名の確認のあと、Stripeから取り直した決済で判定してから付ける", () => {
  const code = read("app/api/stripe/webhook/route.ts");
  const order = ["webhooks.constructEvent(", "sessions.retrieve(", "paidAssessmentUserId(session)", "grantAssessmentPurchase(userId"].map((s) => code.indexOf(s));
  assert.ok(order.every((n) => n > 0));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test("購入API：利用者IDはログイン中の本人のものだけ。送られてきた内容は読まない", () => {
  const code = read("app/api/billing/checkout-assessment/route.ts");
  assert.ok(code.includes("user_id: user.id") && code.includes('features.has("assessment")'));
  assert.ok(!code.includes("request.json(") && !code.includes("user_entitlements"));
});
