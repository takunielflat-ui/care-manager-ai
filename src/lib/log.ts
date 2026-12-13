/**
 * サーバーのログ（Vercel）に、利用者が入力した本文や実名を出さないためのエラー記録。
 * データベースのエラー（PostgrestError）は details / hint / message に、失敗した行の中身
 * （「Failing row contains (...)」でメモ本文など）や入力値が入ることがある。
 * そのため、ここではエラーの種類（コード・HTTPステータス・クラス名）だけを出し、文章は出さない。
 */

/** ログに出してよい、本文を含まない情報だけを取り出す */
export function safeErrorInfo(error: unknown): Record<string, string | number> {
  if (error === null || typeof error !== "object") return { kind: typeof error };

  const info: Record<string, string | number> = {};
  const record = error as Record<string, unknown>;

  // Postgres / PostgREST のエラーコード（例: 23505 = 重複, 42501 = 権限なし, PGRST116 = 0件）
  if (typeof record.code === "string" && /^[A-Z0-9_]{1,16}$/.test(record.code)) info.code = record.code;
  // HTTPステータス（Anthropic API のエラーなど）
  if (typeof record.status === "number") info.status = record.status;
  // クラス名（RateLimitError など）。中身は出さない
  if (error instanceof Error && /^[A-Za-z0-9_]{1,40}$/.test(error.name)) info.name = error.name;

  if (Object.keys(info).length === 0) info.kind = "object";
  return info;
}

/**
 * 何が失敗したか（label）と、エラーの種類だけをログに出す。
 * label には固定の文字列だけを渡し、入力された値を混ぜないこと。
 */
export function logError(label: string, error: unknown, extra: Record<string, string | number> = {}) {
  console.error(label, { ...safeErrorInfo(error), ...extra });
}
