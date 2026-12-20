/* =====================================================================
 *  経過記録プラン（Stripeのサブスク）のテスト
 *    node --test src/lib/billing/billing.test.ts
 *
 *  - 決済画面の説明文（特商法の表示）
 *  - サブスクの状態 → 権限を付ける／外す の判定
 *  - データベース：supabase/subscription.sql を PGlite に流して、
 *    入手元ごとの権限・本人だけ読める顧客表・「無料は1人1回」の判定を確かめる
 *  データはすべて架空。
 * ===================================================================== */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { PGlite } from "@electric-sql/pglite";

import { activeFeatures } from "../access.ts";
import { checkoutNotice, jstMonthDay, planFromRecurring, priceLabel, trialEndsAt } from "./plans.ts";
import { portalConfigParams, portalKey } from "./portal-config.ts";
import { billingSummary } from "./summary.ts";
import {
  billingCustomerRow,
  entitlementChange,
  shouldApply,
  subscriptionIdFromEvent,
  type SubscriptionLike,
} from "./sync.ts";

const NOW = new Date("2026-12-14T03:00:00+09:00");
const sec = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

function sub(overrides: Partial<SubscriptionLike> = {}): SubscriptionLike {
  return {
    id: "sub_test_1",
    status: "trialing",
    metadata: { user_id: "user-1" },
    cancel_at_period_end: false,
    trial_start: sec("2026-12-14T03:00:00+09:00"),
    trial_end: sec("2027-01-13T03:00:00+09:00"),
    items: { data: [{ current_period_end: sec("2027-01-13T03:00:00+09:00"), price: { recurring: { interval: "month" } } }] },
    ...overrides,
  };
}

/* ---------- 決済画面の説明文 ---------- */

test("説明文：無料期間あり → 30日後の日付・金額・自動更新・解約方法・返金なしが入る", () => {
  const text = checkoutNotice("month", true, NOW);
  assert.equal(jstMonthDay(trialEndsAt(NOW)), "1月13日");
  for (const part of ["最初の30日間は無料", "1月13日から月額1,980円（税込）", "毎月同じ日に自動", "自動で更新", "無料期間中に解約すれば、料金はかかりません", "7日前にメール", "「設定」画面の「プランの管理」", "返金いたしません", "日割り"]) {
    assert.ok(text.includes(part), part);
  }
  assert.ok(text.length <= 1200, "Stripeの説明文は1,200文字まで");
});

test("説明文：2回目（無料期間なし）・年額 → 本日から年額21,780円", () => {
  const text = checkoutNotice("year", false, NOW);
  assert.ok(text.includes("無料期間は、以前にご利用済みのためありません"));
  assert.ok(text.includes("本日から年額21,780円（税込）"));
  assert.ok(text.includes("毎年同じ日"));
  assert.ok(!text.includes("最初の30日間は無料"));
  assert.equal(priceLabel("month"), "月額1,980円（税込）");
});

test("6か月プラン：説明文の金額と周期、Stripeの価格（1か月×6）からの判定", () => {
  const text = checkoutNotice("half_year", true, NOW);
  assert.ok(text.includes("1月13日から6か月11,400円（税込）を、6か月ごとの同じ日に自動"));
  assert.ok(text.length <= 1200);
  assert.equal(planFromRecurring({ interval: "month", interval_count: 1 }), "month");
  assert.equal(planFromRecurring({ interval: "month", interval_count: 6 }), "half_year");
  assert.equal(planFromRecurring({ interval: "year", interval_count: 1 }), "year");
  assert.equal(planFromRecurring({ interval: "month", interval_count: 3 }), null);
  assert.equal(planFromRecurring(null), null);
});

/* ---------- 権限を付ける／外す ---------- */

test("無料期間中・有料中・支払い再試行中は付ける（期限＝期間の終わり＋1日の猶予）", () => {
  for (const status of ["trialing", "active", "past_due"]) {
    const change = entitlementChange(sub({ status }));
    assert.deepEqual(change, { action: "grant", expiresAt: "2027-01-13T18:00:00.000Z" }, status);
  }
});

test("解約予約中（期間の終わりで止まる）は、期間の終わりまで付けたまま", () => {
  const change = entitlementChange(sub({ status: "active", cancel_at_period_end: true }));
  assert.equal(change.action, "grant");
});

test("解約済み・未払い・期限切れ・一時停止は外す", () => {
  for (const status of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) {
    assert.deepEqual(entitlementChange(sub({ status })), { action: "revoke" }, status);
  }
});

test("二重に申し込んで片方を解約した：今の契約が別のサブスクで使える状態なら、外さない", () => {
  const old = sub({ id: "sub_old", status: "canceled" });
  const revoke = entitlementChange(old);
  assert.equal(shouldApply(revoke, old, { subscription_id: "sub_new", status: "active" }), false);
  assert.equal(shouldApply(revoke, old, { subscription_id: "sub_old", status: "active" }), true);
  assert.equal(shouldApply(revoke, old, { subscription_id: "sub_new", status: "canceled" }), true);
  assert.equal(shouldApply(revoke, old, null), true);
});

test("顧客の対応表：無料期間を使ったときだけ使用日を書く（2回目のサブスクで消さない）", () => {
  const ids = { userId: "user-1", email: "a@example.test", customerId: "cus_test_1" };
  const first = billingCustomerRow(sub(), ids);
  assert.equal(first.trial_used_at, "2026-12-13T18:00:00.000Z");
  assert.equal(first.plan_interval, "month");
  const second = billingCustomerRow(sub({ trial_start: null, trial_end: null, status: "active" }), ids);
  assert.equal("trial_used_at" in second, false);
});

test("Webhookのイベントから、取り直すサブスクのIDを取り出す", () => {
  assert.equal(subscriptionIdFromEvent({ type: "checkout.session.completed", data: { object: { mode: "subscription", subscription: "sub_1" } } }), "sub_1");
  assert.equal(subscriptionIdFromEvent({ type: "checkout.session.completed", data: { object: { mode: "payment", subscription: null } } }), null);
  assert.equal(subscriptionIdFromEvent({ type: "customer.subscription.deleted", data: { object: { id: "sub_2" } } }), "sub_2");
  assert.equal(subscriptionIdFromEvent({ type: "invoice.paid", data: { object: { parent: { subscription_details: { subscription: "sub_3" } } } } }), "sub_3");
  assert.equal(subscriptionIdFromEvent({ type: "invoice.payment_failed", data: { object: { parent: null } } }), null);
  assert.equal(subscriptionIdFromEvent({ type: "customer.created", data: { object: { id: "cus_1" } } }), null);
});

/* ---------- プランの管理 ---------- */

test("ポータルからの解約（cancel_at だけが入る形）も、解約の手続き済みとして記録する", () => {
  const ids = { userId: "user-1", email: "a@example.test", customerId: "cus_test_1" };
  assert.equal(billingCustomerRow(sub(), ids).cancel_at_period_end, false);
  assert.equal(billingCustomerRow(sub({ cancel_at: sec("2027-01-13T03:00:00+09:00") }), ids).cancel_at_period_end, true);
  assert.equal(billingCustomerRow(sub({ cancel_at_period_end: true, cancel_at: null }), ids).cancel_at_period_end, true);
});

test("ポータルの設定：解約は期間の終わり・無料期間は続く・短い期間への変更は期間の終わりから・メールは変えられない", () => {
  const prices = ["price_m", "price_h", "price_y"];
  const { features, metadata } = portalConfigParams("prod_1", prices);
  assert.equal(features.subscription_cancel?.mode, "at_period_end");
  assert.equal(features.subscription_cancel?.proration_behavior, "none");
  assert.equal(features.subscription_update?.trial_update_behavior, "continue_trial");
  assert.deepEqual(features.subscription_update?.schedule_at_period_end, { conditions: [{ type: "shortening_interval" }] });
  assert.deepEqual(features.subscription_update?.products, [{ product: "prod_1", prices }]);
  assert.equal(features.customer_update?.enabled, false);
  assert.deepEqual(metadata, { caremane_portal: portalKey(prices) });
  assert.notEqual(portalKey(prices), portalKey(["price_m", "price_h2", "price_y"]));
});

test("プランの管理の表示：状態ごとの日付と案内", () => {
  const row = {
    status: "trialing",
    plan_interval: "half_year",
    current_period_end: "2027-01-13T18:00:00Z",
    trial_end: "2027-01-13T18:00:00Z",
    cancel_at_period_end: false,
  };
  const trial = billingSummary(row);
  assert.equal(trial.plan, "6か月11,400円（税込）");
  assert.ok(trial.detail.startsWith("2027年1月14日から有料")); // 日本時間
  assert.ok(billingSummary({ ...row, cancel_at_period_end: true }).detail.includes("料金はかかりません"));
  assert.equal(billingSummary({ ...row, status: "active" }).detail, "次の課金日は2027年1月14日です。");
  assert.ok(billingSummary({ ...row, status: "active", cancel_at_period_end: true }).detail.includes("2027年1月14日まで"));
  assert.equal(billingSummary({ ...row, status: "past_due" }).warning, true);
  assert.equal(billingSummary({ ...row, status: "unpaid" }).warning, true);
  assert.equal(billingSummary({ ...row, status: "canceled" }).state, "終了しています");
});

/* ---------- データベース（supabase/subscription.sql） ---------- */

const SCHEMA = readFileSync(new URL("../../../supabase/schema.sql", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const SUBSCRIPTION_SQL = readFileSync(new URL("../../../supabase/subscription.sql", import.meta.url), "utf8");

const HALF_YEAR_SQL = readFileSync(new URL("../../../supabase/subscription-half-year.sql", import.meta.url), "utf8");

const USER_A = "00000000-0000-0000-0000-00000000000a";
const USER_B = "00000000-0000-0000-0000-00000000000b";

async function setupDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
    $$;
    grant usage on schema auth to authenticated, anon;
    insert into auth.users (id, email) values ('${USER_A}', 'a@example.test'), ('${USER_B}', 'b@example.test');
  `);
  const from = SCHEMA.indexOf("create table public.user_entitlements");
  const to = SCHEMA.indexOf("-- 移行：allowed_emails", from);
  assert.ok(from >= 0 && to > from);
  await db.exec(SCHEMA.slice(from, to));
  await db.exec(SUBSCRIPTION_SQL);
  await db.exec(`
    grant usage on schema public to authenticated;
    grant select on public.user_entitlements, public.billing_customers to authenticated;
  `);
  return db;
}

async function asUser<T>(db: PGlite, userId: string, email: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(
    `set role authenticated;
     select set_config('request.jwt.claim.sub', '${userId}', false);
     select set_config('request.jwt.claims', '{"email":"${email}"}', false);`,
  );
  try {
    return await fn();
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claims', '', false);");
  }
}

test("DB：モニターの権限とサブスクの権限を、同じ人が別の行で持てる。どちらかが残れば使える", async () => {
  const db = await setupDatabase();
  await db.exec(`
    insert into public.user_entitlements (user_id, feature, source, expires_at) values
      ('${USER_A}', 'fifth_sheet', 'monitor', '2026-12-01T00:00:00Z'),
      ('${USER_A}', 'fifth_sheet', 'subscription', '2027-01-14T00:00:00Z');
  `);
  const rows = (await db.query<{ feature: string; expires_at: string }>(
    `select feature, expires_at::text from public.user_entitlements where user_id = '${USER_A}'`,
  )).rows;
  assert.equal(rows.length, 2);
  assert.ok(activeFeatures(rows, NOW).has("fifth_sheet"));

  // サブスクの行だけ消す（Webhook と同じ条件）→ モニターの行は残る
  await db.exec(`delete from public.user_entitlements where user_id = '${USER_A}' and feature = 'fifth_sheet' and source = 'subscription'`);
  const left = (await db.query<{ source: string }>(`select source from public.user_entitlements`)).rows;
  assert.deepEqual(left.map((r) => r.source), ["monitor"]);

  await assert.rejects(db.exec(`insert into public.user_entitlements (user_id, feature, source) values ('${USER_A}', 'fifth_sheet', 'gift')`));
});

test("DB：モニターの人がアセスメントを購入 → 無期限の行が別に付く。同じ知らせが2回届いても1行", async () => {
  const db = await setupDatabase();
  await db.exec(`insert into public.user_entitlements (user_id, feature, source, expires_at) values ('${USER_A}', 'assessment', 'monitor', '2026-12-01T00:00:00Z')`);
  const grant = () =>
    db.exec(`insert into public.user_entitlements (user_id, feature, source, expires_at, note) values ('${USER_A}', 'assessment', 'purchase', null, 'Stripe cs_1')
      on conflict (user_id, feature, source) do update set expires_at = excluded.expires_at, note = excluded.note`);
  await grant();
  await grant();
  const rows = (await db.query<{ feature: string; source: string; expires_at: string | null }>(
    `select feature, source, expires_at::text from public.user_entitlements where user_id = '${USER_A}' order by source`,
  )).rows;
  assert.deepEqual(rows.map((r) => r.source), ["monitor", "purchase"]);
  assert.deepEqual([...activeFeatures(rows, NOW)], ["assessment"]);
});

test("DB：顧客の対応表は本人の行しか読めず、画面側からは書き込めない", async () => {
  const db = await setupDatabase();
  await db.exec(`
    insert into public.billing_customers (user_id, email, stripe_customer_id, status) values
      ('${USER_A}', 'a@example.test', 'cus_a', 'trialing'),
      ('${USER_B}', 'b@example.test', 'cus_b', 'active');
  `);
  await asUser(db, USER_A, "a@example.test", async () => {
    const rows = (await db.query<{ stripe_customer_id: string }>(`select stripe_customer_id from public.billing_customers`)).rows;
    assert.deepEqual(rows.map((r) => r.stripe_customer_id), ["cus_a"]);
    await assert.rejects(db.exec(`update public.billing_customers set status = 'active' where user_id = '${USER_A}'`));
    await assert.rejects(db.exec(`insert into public.user_entitlements (user_id, feature, source) values ('${USER_A}', 'fifth_sheet', 'subscription')`));
  });
});

test("DB：6か月プランの追加SQL — 実行前は half_year を拒否し、実行後は受け付ける。前の行は残る", async () => {
  const db = await setupDatabase();
  const insert = (id: string, plan: string) =>
    db.exec(`insert into public.billing_customers (user_id, email, stripe_customer_id, plan_interval) values ('${id}', 'x@example.test', 'cus_${plan}', '${plan}')`);
  await insert(USER_A, "month");
  await assert.rejects(insert(USER_B, "half_year"));
  await db.exec(HALF_YEAR_SQL);
  await insert(USER_B, "half_year");
  await assert.rejects(insert("00000000-0000-0000-0000-0000000000cc", "week"));
  const { rows } = await db.query<{ n: number }>("select count(*)::int as n from public.billing_customers");
  assert.equal(rows[0].n, 2);
});

test("DB：無料は1人1回 — 同じアカウント、または同じメールアドレスで使っていれば「使用済み」", async () => {
  const db = await setupDatabase();
  const used = async (userId: string, email: string) =>
    asUser(db, userId, email, async () => (await db.query<{ u: boolean }>("select public.has_used_trial() as u")).rows[0].u);

  assert.equal(await used(USER_A, "a@example.test"), false);

  await db.exec(`insert into public.billing_customers (user_id, email, stripe_customer_id, trial_used_at) values ('${USER_A}', 'a@example.test', 'cus_a', now())`);
  assert.equal(await used(USER_A, "a@example.test"), true);
  assert.equal(await used(USER_B, "b@example.test"), false);
  // アカウントを作り直しても、同じメールアドレス（大文字・小文字の違いも同じ扱い）なら使用済み
  assert.equal(await used("00000000-0000-0000-0000-0000000000cc", "A@Example.test"), true);
});
