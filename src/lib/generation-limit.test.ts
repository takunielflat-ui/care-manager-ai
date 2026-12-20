/* node --test src/lib/generation-limit.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";

import { generationLimitMessage, limitPeriodStarts } from "./generation-limit.ts";

test("日と月の始まりは日本時間の0時", () => {
  assert.deepEqual(limitPeriodStarts(new Date("2026-12-31T23:59:59+09:00")), { day: "2026-12-30T15:00:00.000Z", month: "2026-11-30T15:00:00.000Z" });
  assert.deepEqual(limitPeriodStarts(new Date("2027-01-01T00:00:00+09:00")), { day: "2026-12-31T15:00:00.000Z", month: "2026-12-31T15:00:00.000Z" });
  // UTC ではまだ前の日
  assert.equal(limitPeriodStarts(new Date("2026-12-21T05:00:00+09:00")).day, "2026-12-20T15:00:00.000Z");
});

test("1日15回・1か月100回まで。数えられなかったときは止めない", () => {
  assert.equal(generationLimitMessage({ day: 14, month: 99 }), null);
  assert.ok(generationLimitMessage({ day: 15, month: 20 })?.includes("本日の作成回数の上限（15回）"));
  assert.ok(generationLimitMessage({ day: 0, month: 100 })?.includes("今月の作成回数の上限（100回）"));
  assert.equal(generationLimitMessage({ day: null, month: null }), null);
});
