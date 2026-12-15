import type Stripe from "stripe";

import { getFeatures } from "@/lib/access";
import { checkoutNotice, isPlanInterval, TRIAL_DAYS } from "@/lib/billing/plans";
import { billingEnabled, getStripe, priceId } from "@/lib/billing/stripe";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

/** 続いている契約（未払いで止まっているものも含む）があるなら、新しく申し込ませない（二重契約の防止） */
const ONGOING_STATUSES = ["trialing", "active", "past_due", "unpaid"];

/**
 * 経過記録プランの申し込み：ログイン中の人のために、Stripeの決済画面（Checkout Session）を作ってURLを返す。
 * - 無料期間（30日）は、同じアカウント・同じメールアドレスで初めての人だけ
 * - 権限は、決済のあと Stripe の Webhook が付ける（ここでは付けない）
 */
export async function POST(request: Request) {
  if (!billingEnabled()) {
    return Response.json({ error: "お申し込みの受付は準備中です。" }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return Response.json({ error: "ログインが必要です。" }, { status: 401 });

  let body: { interval?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "リクエストの形式が不正です。" }, { status: 400 });
  }
  if (!isPlanInterval(body.interval)) {
    return Response.json({ error: "月額・6か月・年額のどれかを選んでください。" }, { status: 400 });
  }
  const interval = body.interval;

  const features = await getFeatures(supabase, user);
  if (features.has("fifth_sheet")) {
    return Response.json({ error: "経過記録はすでにご利用いただけます。" }, { status: 409 });
  }

  const [{ data: billing, error: billingError }, { data: usedTrial, error: trialError }] = await Promise.all([
    supabase
      .from("billing_customers")
      .select("stripe_customer_id, status")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("has_used_trial"),
  ]);
  if (billingError || trialError) {
    logError("Failed to read billing state", billingError ?? trialError);
    return Response.json({ error: "時間をおいて、もう一度お試しください。" }, { status: 500 });
  }
  if (billing && ONGOING_STATUSES.includes(billing.status ?? "")) {
    return Response.json(
      { error: "すでにお申し込み済みです。「プランの管理」をご確認ください。" },
      { status: 409 },
    );
  }
  const trialEligible = usedTrial !== true;

  try {
    const stripe = getStripe();
    const customerId = billing?.stripe_customer_id ?? (await findOrCreateCustomer(stripe, user.id, user.email));
    const origin = new URL(request.url).origin;

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: priceId(interval), quantity: 1 }],
      payment_method_collection: "always",
      subscription_data: {
        metadata: { user_id: user.id },
        ...(trialEligible
          ? {
              trial_period_days: TRIAL_DAYS,
              trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
            }
          : {}),
      },
      metadata: { user_id: user.id },
      locale: "ja",
      consent_collection: { terms_of_service: "required" },
      custom_text: {
        submit: { message: checkoutNotice(interval, trialEligible) },
        terms_of_service_acceptance: {
          message: `[利用規約](${origin}/legal/terms)と[特定商取引法に基づく表記](${origin}/legal/tokushoho)に同意します。`,
        },
      },
      success_url: `${origin}/billing/thanks`,
      cancel_url: `${origin}/guide/fifth-sheet`,
    });

    if (!session.url) throw new Error("Checkout Session has no url");
    return Response.json({ url: session.url });
  } catch (error) {
    logError("Failed to create checkout session", error);
    return Response.json({ error: "お申し込み画面を開けませんでした。時間をおいてお試しください。" }, { status: 500 });
  }
}

/** この利用者のStripeの顧客を探し、なければ作る（利用者IDを顧客に持たせて結びつける） */
async function findOrCreateCustomer(stripe: Stripe, userId: string, email: string): Promise<string> {
  const existing = await stripe.customers.list({ email, limit: 10 });
  const mine = existing.data.find((c) => c.metadata?.user_id === userId);
  if (mine) return mine.id;

  const created = await stripe.customers.create(
    { email, metadata: { user_id: userId } },
    // ボタンの連打などで顧客が2つできないように
    { idempotencyKey: `customer-${userId}` },
  );
  return created.id;
}
