import "server-only";

import { createClient } from "@supabase/supabase-js";

import { billingCustomerRow, entitlementChange, shouldApply, type SubscriptionLike } from "./sync";

/* =====================================================================
 *  Supabase の管理用キー（SUPABASE_SERVICE_ROLE_KEY）で書き込む処理。
 *  ★Stripe の Webhook（src/app/api/stripe/webhook/route.ts）からだけ使う。
 *  ★書き込むのは「権限の表（経過記録・入手元=subscription の行だけ）」と「顧客の対応表」の2つだけ。
 *    管理用キーのクライアント自体はこのファイルの外に出さない。
 *  "server-only" により、画面側のコードから読み込むとビルドが失敗する。
 *  環境変数名に NEXT_PUBLIC_ を付けないこと（付けると画面側に埋め込まれてしまう）。
 * ===================================================================== */

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Stripe から取り直した最新のサブスクに合わせて、経過記録の権限と顧客の対応表を書き換える。
 * モニター等で手作業で付けた権限（source が subscription 以外の行）には触らない。
 */
export async function syncSubscription(
  sub: SubscriptionLike,
  ids: { userId: string; email: string; customerId: string },
): Promise<"granted" | "revoked" | "skipped"> {
  const db = adminClient();

  const { data: current, error: readError } = await db
    .from("billing_customers")
    .select("subscription_id, status")
    .eq("user_id", ids.userId)
    .maybeSingle();
  if (readError) throw readError;

  const change = entitlementChange(sub);
  if (!shouldApply(change, sub, current)) return "skipped";

  if (change.action === "grant") {
    const { error } = await db.from("user_entitlements").upsert(
      {
        user_id: ids.userId,
        feature: "fifth_sheet",
        source: "subscription",
        expires_at: change.expiresAt,
        note: `Stripe ${sub.id}`,
      },
      { onConflict: "user_id,feature,source" },
    );
    if (error) throw error;
  } else {
    const { error } = await db
      .from("user_entitlements")
      .delete()
      .eq("user_id", ids.userId)
      .eq("feature", "fifth_sheet")
      .eq("source", "subscription");
    if (error) throw error;
  }

  const { error: upsertError } = await db
    .from("billing_customers")
    .upsert(billingCustomerRow(sub, ids), { onConflict: "user_id" });
  if (upsertError) throw upsertError;

  return change.action === "grant" ? "granted" : "revoked";
}
