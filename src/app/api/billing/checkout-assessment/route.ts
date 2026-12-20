import { getFeatures } from "@/lib/access";
import { ASSESSMENT_CHECKOUT_NOTICE, ASSESSMENT_PRICE, ASSESSMENT_PRODUCT } from "@/lib/billing/assessment";
import { assessmentSaleEnabled, getStripe } from "@/lib/billing/stripe";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

/**
 * アセスメント機能（買い切り）の購入：ログイン中の人のために、Stripeの決済画面を作ってURLを返す。
 * 権限は、決済のあと Stripe の Webhook が付ける（ここでは付けない）。
 */
export async function POST(request: Request) {
  if (!assessmentSaleEnabled()) {
    return Response.json({ error: "ご購入の受付は準備中です。" }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return Response.json({ error: "ログインが必要です。" }, { status: 401 });

  // 二重購入の防止
  const features = await getFeatures(supabase, user);
  if (features.has("assessment")) {
    return Response.json({ error: "アセスメント機能はすでにご利用いただけます。" }, { status: 409 });
  }

  const metadata = { user_id: user.id, product: ASSESSMENT_PRODUCT };
  try {
    const origin = new URL(request.url).origin;
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      submit_type: "pay",
      // その場で支払いが終わる方法だけにする（完了の知らせで、すぐ権限を付けるため）
      allowed_payment_method_types: ["card"],
      customer_email: user.email,
      client_reference_id: user.id,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "jpy",
            unit_amount: ASSESSMENT_PRICE,
            product_data: { name: "ケアマネAI アセスメント機能（買い切り）" },
          },
        },
      ],
      metadata,
      payment_intent_data: { metadata },
      locale: "ja",
      consent_collection: { terms_of_service: "required" },
      custom_text: {
        submit: { message: ASSESSMENT_CHECKOUT_NOTICE },
        terms_of_service_acceptance: {
          message: `[利用規約](${origin}/legal/terms)と[特定商取引法に基づく表記](${origin}/legal/tokushoho)に同意します。`,
        },
      },
      success_url: `${origin}/billing/thanks/assessment`,
      cancel_url: `${origin}/guide/assessment`,
    });

    if (!session.url) throw new Error("Checkout Session has no url");
    return Response.json({ url: session.url });
  } catch (error) {
    logError("Failed to create assessment checkout session", error);
    return Response.json({ error: "ご購入の画面を開けませんでした。時間をおいてお試しください。" }, { status: 500 });
  }
}
