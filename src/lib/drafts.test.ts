/* =====================================================================
 *  ログアウト時の下書き消去（clearLocalDrafts）のテスト
 *    node --test src/lib/drafts.test.ts
 * ===================================================================== */
import { test } from "node:test";
import assert from "node:assert/strict";

import { clearLocalDrafts, VISIT_RECORD_DRAFT_KEY } from "./drafts.ts";

function withFakeWindow(store: Map<string, string>, fn: () => void) {
  const g = globalThis as unknown as { window?: unknown };
  const previous = g.window;
  g.window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  };
  try {
    fn();
  } finally {
    g.window = previous;
  }
}

test("ログアウトで、書きかけのメモ（利用者表示名を含む）が消え、ほかの保存は残る", () => {
  const store = new Map([
    [VISIT_RECORD_DRAFT_KEY, JSON.stringify({ displayName: "架空 太郎", note: "架空のメモ" })],
    ["tanni:cond", "{}"],
  ]);
  withFakeWindow(store, clearLocalDrafts);
  assert.equal(store.has(VISIT_RECORD_DRAFT_KEY), false);
  assert.equal(store.has("tanni:cond"), true);
});

test("ブラウザのストレージが使えなくてもエラーにならない", () => {
  const g = globalThis as unknown as { window?: unknown };
  const previous = g.window;
  g.window = {
    localStorage: {
      removeItem: () => {
        throw new Error("SecurityError");
      },
    },
  };
  try {
    assert.doesNotThrow(clearLocalDrafts);
  } finally {
    g.window = previous;
  }
});
