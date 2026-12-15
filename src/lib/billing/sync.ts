/* =====================================================================
 *  Stripeのサブスクの状態 → 経過記録の権限（user_entitlements）と顧客の対応表（billing_customers）
 * ---------------------------------------------------------------------
 *  Webhook は、届いたイベントの中身ではなく「Stripeから取り直した最新のサブスク」を
 *  ここに渡す。だから同じイベントが2回届いても、順番が前後しても、結果は同じになる。
 * ===================================================================== */
import { planFromRecurring, type PlanInterval } from "./plans.ts";

/** 経過記録を使える状態（無料期間中・有料中・支払いの再試行中） */
const USABLE_STATUSES = new Set(["trialing", "active", "past_due"]);

/** 期間の終わりちょうどに更新の知らせが遅れても締め出さないための猶予 */
const GRACE_MS = 24 * 60 * 60 * 1000;

/** Stripeのサブスクのうち、ここで使う部分だけ（テストで作りやすいように最小限） */
export type SubscriptionLike = {
  id: string;
  status: string;
  metadata?: Record<string, string> | null;
  cancel_at_period_end: boolean;
  /** 解約する日時。ポータルからの解約は、こちらだけに入ることがある */
  cancel_at?: number | null;
  trial_start: number | null;
  trial_end: number | null;
  items: { data: { current_period_end: number; price?: { recurring?: { interval?: string; interval_count?: number } | null } | null }[] };
};

export type EntitlementChange = { action: "grant"; expiresAt: string } | { action: "revoke" };

const toIso = (unixSeconds: number) => new Date(unixSeconds * 1000).toISOString();

/** サブスクの期間の終わり（項目が複数あっても一番遅いもの）。項目がなければ null */
export function periodEnd(sub: SubscriptionLike): number | null {
  const ends = sub.items.data.map((item) => item.current_period_end).filter((n) => Number.isFinite(n));
  return ends.length > 0 ? Math.max(...ends) : null;
}

export function planInterval(sub: SubscriptionLike): PlanInterval | null {
  return planFromRecurring(sub.items.data[0]?.price?.recurring);
}

/** このサブスクの状態なら、経過記録の権限を付けるか外すか */
export function entitlementChange(sub: SubscriptionLike): EntitlementChange {
  const end = periodEnd(sub);
  if (!USABLE_STATUSES.has(sub.status) || end === null) return { action: "revoke" };
  return { action: "grant", expiresAt: new Date(end * 1000 + GRACE_MS).toISOString() };
}

/**
 * 別のサブスクが今の契約として登録されているときに、古い（使えない）サブスクの知らせで
 * 権限を外してしまわないための判定。
 * 例：二重に申し込んで片方を解約した → 解約した方の知らせでは外さない。
 */
export function shouldApply(
  change: EntitlementChange,
  sub: SubscriptionLike,
  current: { subscription_id: string | null; status: string | null } | null,
): boolean {
  if (change.action === "grant") return true;
  if (!current?.subscription_id || current.subscription_id === sub.id) return true;
  return !USABLE_STATUSES.has(current.status ?? "");
}

/** 顧客の対応表に書く内容。無料期間を使った日時は、使ったときだけ書く（あとから消さない） */
export function billingCustomerRow(sub: SubscriptionLike, ids: { userId: string; email: string; customerId: string }) {
  const end = periodEnd(sub);
  return {
    user_id: ids.userId,
    email: ids.email,
    stripe_customer_id: ids.customerId,
    subscription_id: sub.id,
    status: sub.status,
    plan_interval: planInterval(sub),
    current_period_end: end === null ? null : toIso(end),
    trial_end: sub.trial_end === null ? null : toIso(sub.trial_end),
    cancel_at_period_end: sub.cancel_at_period_end || Boolean(sub.cancel_at),
    updated_at: new Date().toISOString(),
    ...(sub.trial_start !== null ? { trial_used_at: toIso(sub.trial_start) } : {}),
  };
}

/** Webhookのイベントから、取り直すべきサブスクのIDを取り出す。関係ないイベントは null */
export function subscriptionIdFromEvent(event: { type: string; data: { object: unknown } }): string | null {
  const obj = event.data.object as Record<string, unknown>;
  const idOf = (value: unknown) =>
    typeof value === "string" ? value : value && typeof value === "object" && "id" in value ? String(value.id) : null;

  switch (event.type) {
    case "checkout.session.completed":
      return obj.mode === "subscription" ? idOf(obj.subscription) : null;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      return idOf(obj.id);
    case "invoice.paid":
    case "invoice.payment_failed": {
      const parent = obj.parent as { subscription_details?: { subscription?: unknown } | null } | null | undefined;
      return idOf(parent?.subscription_details?.subscription);
    }
    default:
      return null;
  }
}
