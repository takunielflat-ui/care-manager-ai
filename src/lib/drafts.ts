/**
 * ブラウザ（localStorage）に置く、書きかけの入力の下書き。
 * 利用者表示名や訪問メモ（実名を含みうる）が入るので、ログアウトしたら必ず消す
 * （プライバシーポリシー「書きかけのメモは、保存するかログアウトするまで…」の約束）。
 */

/** 経過記録の作成画面の下書き（訪問日・利用者表示名・訪問メモ） */
export const VISIT_RECORD_DRAFT_KEY = "care-manager-ai:visit-record-draft";

/** ログアウト時に消す下書きのキー。下書きを増やしたらここにも足すこと */
const DRAFT_KEYS = [VISIT_RECORD_DRAFT_KEY];

/** この端末のブラウザに残っている下書きをすべて消す。使えない環境では何もしない */
export function clearLocalDrafts() {
  if (typeof window === "undefined") return;
  for (const key of DRAFT_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // 消せない環境（ストレージが使えない等）では、そもそも保存もされていない
    }
  }
}
