import { getFeatures } from "@/lib/access";
import { createPortalUrl } from "@/lib/billing/portal";
import { billingEnabled } from "@/lib/billing/stripe";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

/**
 * プランの管理：ログイン中の本人の、Stripeカスタマーポータルの画面を作ってURLを返す。
 * 顧客IDは画面から受け取らず、データベースの本人の行（RLSで本人の分しか読めない）から取る。
 * 支払いが止まって権限が外れた人もカードを変えられるよう、権限ではなくログインだけを確かめる。
 */
export async function POST(request: Request) {
  if (!billingEnabled()) {
    return Response.json({ error: "プランの管理は準備中です。" }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "ログインが必要です。" }, { status: 401 });

  const { data, error } = await supabase
    .from("billing_customers")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    logError("Failed to read billing_customers", error);
    return Response.json({ error: "時間をおいて、もう一度お試しください。" }, { status: 500 });
  }
  if (!data) return Response.json({ error: "経過記録プランのお申し込みがありません。" }, { status: 404 });

  try {
    const features = await getFeatures(supabase, user);
    const back = features.has("fifth_sheet") ? "/settings" : "/guide/fifth-sheet";
    const url = await createPortalUrl(data.stripe_customer_id, `${new URL(request.url).origin}${back}`);
    return Response.json({ url });
  } catch (e) {
    logError("Failed to create portal session", e);
    return Response.json({ error: "プランの管理を開けませんでした。時間をおいてお試しください。" }, { status: 500 });
  }
}
