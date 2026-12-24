import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_PRINT_OPTIONS, parsePrintOptions } from "./print-options.ts";

test("印刷の設定：覚えがない・壊れているときは、すべて載せる", () => {
  for (const raw of [null, "", "{", "3", "null", "[]"]) assert.deepEqual(parsePrintOptions(raw), DEFAULT_PRINT_OPTIONS);
});

test("印刷の設定：外した項目だけ外し、知らない値は捨てる", () => {
  assert.deepEqual(parsePrintOptions('{"createdOn":false,"notes":"no","name":"x"}'), {
    ...DEFAULT_PRINT_OPTIONS,
    createdOn: false,
  });
});
