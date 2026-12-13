/* =====================================================================
 *  ログに本文を出さない（safeErrorInfo / logError）のテスト
 *    node --test src/lib/log.test.ts
 * ===================================================================== */
import { test } from "node:test";
import assert from "node:assert/strict";

import { logError, safeErrorInfo } from "./log.ts";

/** 保存に失敗したときに Postgres が返しうるエラー（中身はすべて架空） */
const FAILING_ROW_ERROR = {
  code: "23502",
  message: 'null value in column "generated_text" of relation "visit_records" violates not-null constraint',
  details: "Failing row contains (架空花子, 長女の架空恵子から電話あり, ...)",
  hint: "架空 太郎",
};

function captureConsoleError(fn: () => void) {
  const original = console.error;
  const lines: string[] = [];
  console.error = (...args: unknown[]) => {
    lines.push(args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" "));
  };
  try {
    fn();
  } finally {
    console.error = original;
  }
  return lines.join("\n");
}

test("保存失敗時のログに、メモ本文・実名が出ない（エラーコードだけ出る）", () => {
  const output = captureConsoleError(() => logError("Failed to insert visit_records", FAILING_ROW_ERROR));
  assert.ok(output.includes("Failed to insert visit_records"));
  assert.ok(output.includes("23502"));
  for (const secret of ["架空花子", "架空恵子", "架空 太郎", "Failing row", "generated_text"]) {
    assert.ok(!output.includes(secret), `ログに「${secret}」が出ている: ${output}`);
  }
});

test("記録IDなど、本文でない補足は出せる", () => {
  const output = captureConsoleError(() =>
    logError("Failed to delete visit_records", { code: "42501" }, { recordId: "0000-test" }),
  );
  assert.ok(output.includes("42501") && output.includes("0000-test"));
});

test("Error のメッセージは出さず、クラス名とステータスだけ出す", () => {
  const error = Object.assign(new Error("長女の架空恵子から電話"), { status: 400 });
  error.name = "BadRequestError";
  assert.deepEqual(safeErrorInfo(error), { status: 400, name: "BadRequestError" });
});

test("コードの形をしていない値は出さない", () => {
  assert.deepEqual(safeErrorInfo({ code: "架空恵子" }), { kind: "object" });
  assert.deepEqual(safeErrorInfo("架空恵子から電話"), { kind: "string" });
  assert.deepEqual(safeErrorInfo(null), { kind: "object" });
});
