-- care-manager-ai: 経過記録（visit_records）の保存期間 ① 設定と消去の関数（2026-12 追加）
-- 経過記録は「作成から30日」で完全に消す。正式な記録は介護ソフト側に残る。
-- 利用者が一覧から削除したものは、アプリがその場で完全に消す（src/app/api/records/）。
--
-- このファイルは Supabase の SQL Editor で実行してよい。これだけでは何も消えない
-- （消去の関数を作るだけで、毎日動かす登録は ② visit-records-retention-start.sql で行う）。
--
-- 消去を始める日は app_settings の visit_records_purge_start で変えられる。
-- この日時より前は、関数を呼んでも1件も消さない（リリース直後にモニターの記録が一気に消えないための猶予）。
--   update public.app_settings set value = '2027-01-11T00:00:00+09:00', updated_at = now()
--   where key = 'visit_records_purge_start';

-- アプリ全体の設定値。ログインしている人は読める（一覧の「あと◯日で消えます」の計算に使う）。
-- 書き換えは SQL Editor（運営者）からだけ。アプリから書き換えるポリシーは作らない。
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

drop policy if exists "read app_settings" on public.app_settings;
create policy "read app_settings"
  on public.app_settings for select
  to authenticated
  using (true);

insert into public.app_settings (key, value)
values ('visit_records_purge_start', '2027-01-11T00:00:00+09:00')
on conflict (key) do nothing;

-- 消去の本体。消した件数を返す（件数だけで、中身は返さない）。
-- 消すもの：作成から30日を過ぎた記録、以前の仕組みで「削除済み（deleted_at）」のまま残っていた記録。
-- as_of はテスト用（「その時刻に動いたら」を確かめる）。普段は省略して now() で動く。
create or replace function public.purge_visit_records(as_of timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  start_at timestamptz;
  deleted_count integer;
begin
  select value::timestamptz into start_at
  from public.app_settings
  where key = 'visit_records_purge_start';

  -- 開始日が未設定、または開始日より前なら何もしない
  if start_at is null or as_of < start_at then
    return 0;
  end if;

  delete from public.visit_records
  where created_at < as_of - interval '30 days'
     or deleted_at is not null;

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

-- アプリ（ログイン中の利用者）からは呼べないようにする。定期ジョブ（postgres）だけが動かす。
revoke all on function public.purge_visit_records(timestamptz) from public, anon, authenticated;
