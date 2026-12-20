import type Stripe from "stripe";

import { paidAssessmentUserId, paymentSessionIdFromEvent } from "@/lib/billing/assessment";
import { getStripe } from "@/lib/billing/stripe";
import { subscriptionIdFromEvent } from "@/lib/billing/sync";
import { grantAssessmentPurchase, syncSubscription } from "@/lib/billing/writer";
import { logError } from "@/lib/log";

/**
 * Stripe の Webhook。経過記録プランの申し込み・更新・解約・支払い失敗に合わせて、権限を付ける・外す。
 * アセスメント（買い切り）の支払いが終わったら、アセスメントの権限を付ける。
 * - 署名を必ず確かめる（STRIPE_WEBHOOK_SECRET）。確かめられないものは何もせず 400
 * - 届いたイベントの中身は使わず、Stripe から最新のサブスク（買い切りは決済）を取り直して反映する
 *   （同じイベントが2回届いても、順番が前後しても、結果が同じになる）
 * - 失敗したら 500 を返す（Stripe があとで送り直す）
 * - ログには利用者の情報を出さない（logError はコードと状態だけを書く）
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Bad request", { status: 400 });

  const stripe = getStripe();
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const paymentSessionId = paymentSessionIdFromEvent(event);
  if (paymentSessionId) {
    try {
      const session = await stripe.checkout.sessions.retrieve(paymentSessionId);
      const userId = paidAssessmentUserId(session);
      if (!userId) return Response.json({ received: true, ignored: true });
      await grantAssessmentPurchase(userId, session.id);
      return Response.json({ received: true, result: "granted" });
    } catch (error) {
      logError("Stripe webhook failed", error, { type: event.type });
      return new Response("Webhook handler failed", { status: 500 });
    }
  }

  const subscriptionId = subscriptionIdFromEvent(event);
  if (!subscriptionId) return Response.json({ received: true });

  try {
    const sub = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["customer"] });
    const userId = sub.metadata?.user_id;
    const customer = sub.customer;
    if (!userId || typeof customer === "string" || customer.deleted || !customer.email) {
      // このアプリの申し込み以外（利用者IDがない）サブスクには触らない
      return Response.json({ received: true, ignored: true });
    }

    const result = await syncSubscription(sub, { userId, email: customer.email, customerId: customer.id });
    return Response.json({ received: true, result });
  } catch (error) {
    logError("Stripe webhook failed", error, { type: event.type });
    return new Response("Webhook handler failed", { status: 500 });
  }
}
