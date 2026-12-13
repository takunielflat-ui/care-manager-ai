-- care-manager-ai: 経過記録（visit_records）の保存期間 ② 毎日の自動消去を登録する
-- ★ Takuma の承認を得てから実行すること。先に ① visit-records-retention.sql を実行しておく。
--
-- 毎日 3:00（日本時間）に public.purge_visit_records() を呼ぶ。
-- 開始日（app_settings の visit_records_purge_start、初期値 2027-01-11）より前は何も消さない。
-- 開始日以降は、作成から30日を過ぎた記録と、削除済み（deleted_at）のまま残っていた記録を完全に消す。

select cron.schedule(
  'purge-visit-records',
  '0 18 * * *', -- UTC の 18:00 = 日本時間の 3:00
  $$select public.purge_visit_records()$$
);

select jobname, schedule, active from cron.job where jobname = 'purge-visit-records';

-- 止めるとき： select cron.unschedule('purge-visit-records');
