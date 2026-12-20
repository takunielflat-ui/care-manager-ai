-- =====================================================================
--  care-manager-ai: 経過記録プラン（Stripeのサブスク）用の準備（2026-12 追加）
-- ---------------------------------------------------------------------
--  Supabase の SQL Editor に全部貼って、1回だけ実行する。実行しても、今の権限は何も変わらない。
--  ★アプリの新しい版（サブスク対応）を公開する「前」に実行すること。
--
--  ① user_entitlements（権限の表）を「1人・1機能・入手元ごとに1行」に変える。
--     モニター等で手作業で付けた権限（monitor / purchase）と、サブスクの権限（subscription）を別の行で持てる。
--     サブスクの行は Webhook だけが書き込む。手作業の行には触らない。
--  ② billing_customers（Stripeの顧客との対応表）を作る。無料期間を使った記録もここに残す。
--     本人は自分の行を読めるだけ。書き込みは Webhook（管理用キー）だけ。
--  ③ has_used_trial()：ログイン中の人が、無料期間を使ったことがあるか（同じアカウント or 同じメールアドレス）。
-- =====================================================================

-- ① 権限の表
alter table public.user_entitlements drop constraint user_entitlements_pkey;
alter table public.user_entitlements add primary key (user_id, feature, source);
alter table public.user_entitlements drop constraint user_entitlements_source_check;
alter table public.user_entitlements
  add constraint user_entitlements_source_check check (source in ('monitor', 'purchase', 'subscription'));

-- ② 顧客との対応表
--   user_id に auth.users への外部キーは付けない（アカウントを消しても「無料期間を使った」記録を残すため）。
create table public.billing_customers (
  user_id uuid primary key,
  email text not null,
  stripe_customer_id text not null unique,
  subscription_id text,
  status text,                -- Stripeのサブスクの状態（trialing / active / past_due / canceled など）
  plan_interval text check (plan_interval in ('month', 'year')),
  current_period_end timestamptz,
  trial_end timestamptz,
  cancel_at_period_end boolean not null default false,
  trial_used_at timestamptz,  -- 無料期間を使った日時。空欄なら未使用
  updated_at timestamptz not null default now()
);

alter table public.billing_customers enable row level security;

create policy "select own billing_customers"
  on public.billing_customers for select
  using (auth.uid() = user_id);

create index billing_customers_email_idx on public.billing_customers (lower(email));

-- ③ 無料期間を使ったことがあるか（本人の分だけ答える）
create or replace function public.has_used_trial()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.billing_customers b
    where b.trial_used_at is not null
      and (
        b.user_id = auth.uid()
        or lower(b.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
  );
$$;

revoke execute on function public.has_used_trial() from public, anon;
grant execute on function public.has_used_trial() to authenticated;

-- 確認：結果に3行（monitor / purchase / subscription を含む制約、主キー、新しい表）が見えればOK
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid in ('public.user_entitlements'::regclass, 'public.billing_customers'::regclass)
  and contype in ('p', 'c');
