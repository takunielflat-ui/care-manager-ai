-- =====================================================================
--  care-manager-ai: 経過記録プランに「6か月」を追加（2026-12 追加）
-- ---------------------------------------------------------------------
--  subscription.sql のあとに、Supabase の SQL Editor に全部貼って1回実行する。
--  顧客の対応表に記録できるプランの種類に half_year（6か月）を足すだけ。今あるデータは変わらない。
-- =====================================================================
alter table public.billing_customers drop constraint billing_customers_plan_interval_check;
alter table public.billing_customers
  add constraint billing_customers_plan_interval_check check (plan_interval in ('month', 'half_year', 'year'));

-- 確認：結果に half_year が見えればOK
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conname = 'billing_customers_plan_interval_check';
