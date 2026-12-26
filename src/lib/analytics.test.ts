/* node --test src/lib/analytics.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { cleanAnalyticsEvent, isTrackedPath } from "./analytics.ts";

const SITE = "https://caremane-ai.com";

test("利用者の情報を扱う画面は数えない", () => {
  for (const path of ["/", "/records", "/records/abc", "/assessment", "/assessment/abc", "/settings", "/no-access", "/lp/assessment/x", null]) {
    assert.equal(isTrackedPath(path), false, String(path));
    if (path) assert.equal(cleanAnalyticsEvent({ type: "pageview", url: SITE + path }), null, path);
  }
  assert.equal(cleanAnalyticsEvent({ type: "pageview", url: "こわれた文字" }), null);
});

test("数えるページも、URLの ? や # の後ろは送らない", () => {
  const event = cleanAnalyticsEvent({ type: "pageview", url: `${SITE}/billing/thanks?session_id=cs_live_x&email=a@example.com#y` });
  assert.deepEqual(event, { type: "pageview", url: `${SITE}/billing/thanks` });
});

test("体験版は数えるが、選んだ内容は送らない", () => {
  assert.equal(isTrackedPath("/lp/assessment/try"), true);
  const code = readFileSync(new URL("../app/lp/assessment/try/_components/try-form.tsx", import.meta.url), "utf8");
  assert.deepEqual(code.match(/track\(.*\)/g), ["track(ANALYTICS_EVENTS.assessmentTryUsed)"]);
  assert.ok(!/fetch\(|localStorage|sessionStorage/.test(code));
});

test("解析の部品は、送る前の確認を必ず通す", () => {
  const code = readFileSync(new URL("../app/_components/site-analytics.tsx", import.meta.url), "utf8");
  assert.ok(code.includes("isTrackedPath(pathname)") && code.includes("beforeSend={cleanAnalyticsEvent}"));
});
