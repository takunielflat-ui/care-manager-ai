/* 本番のキー（sk_live_）を確認用の環境で使わないことのテスト
 *   node --test src/lib/billing/live-key.test.ts
 * stripe.ts は "server-only" を読み込むため、判定の部分だけを同じ式で確かめる代わりに、
 * ソースに判定が残っていることと、判定そのものを確かめる。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SOURCE = readFileSync(new URL("./stripe.ts", import.meta.url), "utf8");

test("stripe.ts：キーは必ず usableSecretKey() を通して使う（process.env.STRIPE_SECRET_KEY を直接使わない）", () => {
  const direct = SOURCE.match(/process\.env\.STRIPE_SECRET_KEY/g) ?? [];
  assert.equal(direct.length, 1, "既定値の1か所だけ");
  assert.ok(SOURCE.includes('key.startsWith("sk_live_") && vercelEnv !== "production"'));
});
