import { billingSummary, type BillingRow } from "@/lib/billing/summary";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";
import OpenPortal from "./open-portal";

/**
 * 「プランの管理」：今のプランと次の課金日を出し、Stripeの画面（解約・カード変更・切り替え）へ進む。
 * 経過記録プランを申し込んだことがない人（モニターなど）には何も出さない。
 */
export default async function PlanSection() {
  const supabase = await createClient();
  // RLS により本人の行だけが返る
  const { data, error } = await supabase
    .from("billing_customers")
    .select("status, plan_interval, current_period_end, trial_end, cancel_at_period_end")
    .maybeSingle();
  if (error) logError("Failed to fetch billing_customers", error);
  if (!data) return null;

  const { plan, state, detail, warning } = billingSummary(data as BillingRow);
  return (
    <section
      id="plan"
      className="flex flex-col gap-3 rounded-lg border border-zinc-300 bg-white px-4 py-4 text-base text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
    >
      <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">プランの管理</h2>
      <p>
        経過記録プラン：{plan}
        <br />
        状態：
        <b className={warning ? "text-red-700 dark:text-red-400" : "text-zinc-900 dark:text-zinc-50"}>{state}</b>
      </p>
      <p>{detail}</p>
      <OpenPortal />
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        決済会社（Stripe）の画面が開きます。変更がここに反映されるまで、少し時間がかかることがあります。
      </p>
    </section>
  );
}
