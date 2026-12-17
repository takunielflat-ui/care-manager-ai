/* 「プランの管理」に出す、今の契約の説明（billing_customers の本人の行から作る） */
import { isPlanInterval, priceLabel } from "./plans.ts";

export type BillingRow = {
  status: string | null;
  plan_interval: string | null;
  current_period_end: string | null;
  trial_end: string | null;
  cancel_at_period_end: boolean;
};

export type BillingSummary = { plan: string; state: string; detail: string; warning?: boolean };

/** 日本時間の「YYYY年M月D日」 */
export function jstDate(iso: string | null): string | null {
  const time = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(time)) return null;
  const jst = new Date(time + 9 * 60 * 60 * 1000);
  return `${jst.getUTCFullYear()}年${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日`;
}

export function billingSummary(row: BillingRow): BillingSummary {
  const plan = isPlanInterval(row.plan_interval) ? priceLabel(row.plan_interval) : "経過記録プラン";
  const end = jstDate(row.current_period_end) ?? "期間の終わり";

  if (row.status === "trialing") {
    const trialEnd = jstDate(row.trial_end) ?? end;
    return row.cancel_at_period_end
      ? { plan, state: "無料期間中（解約の手続き済み）", detail: `${trialEnd}まで無料でお使いいただけます。料金はかかりません。` }
      : { plan, state: "無料期間中", detail: `${trialEnd}から有料になります。それまでに解約すれば、料金はかかりません。` };
  }
  if (row.status === "active") {
    return row.cancel_at_period_end
      ? { plan, state: "解約の手続き済み", detail: `${end}までお使いいただけます。次回以降の料金はかかりません。` }
      : { plan, state: "ご利用中", detail: `次の課金日は${end}です。` };
  }
  if (row.status === "past_due" || row.status === "unpaid") {
    return {
      plan,
      state: "お支払いを確認できていません",
      detail: "下のボタンから、カードの変更とお支払いをお願いします。",
      warning: true,
    };
  }
  return { plan, state: "終了しています", detail: "今は料金はかかっていません。過去の領収書は下のボタンから確認できます。" };
}
