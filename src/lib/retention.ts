/**
 * 経過記録（visit_records）の自動消去までの日数を計算する。
 * 実際に消しているのはデータベースの定期ジョブ（supabase/visit-records-retention.sql の
 * purge_visit_records、毎日 3:00 日本時間）。ここは画面に「あと◯日」を出すための計算だけ。
 */

export const RETENTION_DAYS = 30;

/** app_settings で消去の開始日を持つキー */
export const PURGE_START_KEY = "visit_records_purge_start";

const DAY_MS = 24 * 60 * 60 * 1000;
/** 定期ジョブが動く時刻（UTC 18:00 = 日本時間 3:00） */
const PURGE_HOUR_UTC = 18;

/** t 以降で最初に定期ジョブが動く時刻 */
function nextPurgeRun(t: Date) {
  const run = new Date(t);
  run.setUTCHours(PURGE_HOUR_UTC, 0, 0, 0);
  if (run.getTime() < t.getTime()) run.setTime(run.getTime() + DAY_MS);
  return run;
}

/**
 * この記録が消える予定の時刻。作成から30日を過ぎ、かつ消去の開始日を過ぎたあとの、最初のジョブ実行時刻。
 * 開始日が分からない（設定が読めない）ときは null（画面には日数を出さない）。
 */
export function scheduledPurgeAt(createdAt: string, purgeStart: string | null) {
  if (!purgeStart) return null;
  const created = new Date(createdAt);
  const start = new Date(purgeStart);
  if (Number.isNaN(created.getTime()) || Number.isNaN(start.getTime())) return null;
  const expires = new Date(created.getTime() + RETENTION_DAYS * DAY_MS);
  return nextPurgeRun(expires.getTime() > start.getTime() ? expires : start);
}

/** 画面に出す文言（「あと12日で自動で消えます」など）。出せないときは空文字。 */
export function purgeLabel(createdAt: string, purgeStart: string | null, now: Date = new Date()) {
  const at = scheduledPurgeAt(createdAt, purgeStart);
  if (!at) return "";
  // 切り捨てる（実際より長く残ると思わせない）
  const daysLeft = Math.floor((at.getTime() - now.getTime()) / DAY_MS);
  if (daysLeft < 1) return "まもなく自動で消えます";
  return `あと${daysLeft}日で自動で消えます`;
}
