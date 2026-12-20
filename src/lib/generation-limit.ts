/* =====================================================================
 *  経過記録（AI）の作成回数の上限。作り直しも1回に数える。
 *  ※ 回数を変えると、紹介ページ・申し込み前の案内の表示も一緒に変わる
 * ===================================================================== */

export const DAILY_GENERATION_LIMIT = 15;
export const MONTHLY_GENERATION_LIMIT = 100;

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 日本時間の「今日の0時」と「今月1日の0時」（generation_log の created_at と比べる） */
export function limitPeriodStarts(now: Date): { day: string; month: string } {
  const jst = new Date(now.getTime() + JST_OFFSET_MS);
  const toIso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d) - JST_OFFSET_MS).toISOString();
  return {
    day: toIso(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()),
    month: toIso(jst.getUTCFullYear(), jst.getUTCMonth(), 1),
  };
}

/** 上限に達していれば利用者に見せる文。まだ使えるなら null。数えられなかった（null）ときは止めない */
export function generationLimitMessage(counts: { day: number | null; month: number | null }): string | null {
  if ((counts.month ?? 0) >= MONTHLY_GENERATION_LIMIT) {
    return `今月の作成回数の上限（${MONTHLY_GENERATION_LIMIT}回）に達しました。来月1日から、またご利用いただけます。`;
  }
  if ((counts.day ?? 0) >= DAILY_GENERATION_LIMIT) {
    return `本日の作成回数の上限（${DAILY_GENERATION_LIMIT}回）に達しました。日付が変わると、またご利用いただけます。`;
  }
  return null;
}
