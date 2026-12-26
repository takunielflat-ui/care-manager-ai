/**
 * アクセス解析（Vercel Web Analytics）で数えるページと、送る内容の決まり。
 * 数えるのは、紹介 → ログイン → 申し込み → 完了 の流れだけ。
 * 経過記録・アセスメントなど、利用者の情報を扱う画面は数えない。
 */
const TRACKED_PATHS = new Set([
  "/lp/assessment",
  "/lp/assessment/try",
  "/lp/keikakiroku",
  "/tools/tanni",
  "/login",
  "/guide/assessment",
  "/guide/fifth-sheet",
  "/billing/thanks",
  "/billing/thanks/assessment",
]);

export const isTrackedPath = (pathname: string | null) => pathname !== null && TRACKED_PATHS.has(pathname);

/** 送る直前の確認。数えないページは送らず、数えるページも「?」や「#」の後ろは落とす */
export function cleanAnalyticsEvent<T extends { url: string }>(event: T): T | null {
  let url: URL;
  try {
    url = new URL(event.url);
  } catch {
    return null;
  }
  if (!isTrackedPath(url.pathname)) return null;
  return { ...event, url: url.origin + url.pathname };
}

/** ボタンが押された回数の名前。管理画面の「Events」にこのまま出る */
export const ANALYTICS_EVENTS = {
  assessmentTry: "アセスメント：紹介ページの体験ボタン",
  // 「使われたか」だけを数える。何を選んだかは送らない
  assessmentTryUsed: "アセスメント：体験版で選択肢を押した",
  assessmentTryBuy: "アセスメント：体験版の購入ボタン",
  assessmentBuy: "アセスメント：紹介ページの購入ボタン",
  assessmentCheckout: "アセスメント：支払い画面へ進んだ",
  recordsTrial: "経過記録：紹介ページの無料で試すボタン",
  recordsCheckout: "経過記録：申し込み画面へ進んだ",
} as const;
export type AnalyticsEventKey = keyof typeof ANALYTICS_EVENTS;
