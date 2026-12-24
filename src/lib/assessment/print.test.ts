import assert from "node:assert/strict";
import { test } from "node:test";

import { buildPrintRows, nameForPrint, paginateRows, withHonorific } from "./print.ts";
import { SECTIONS } from "./templates.ts";

const titles = SECTIONS.map((s) => s.title);

test("印刷：何も選んでいなくても10項目が順番に並び、未確認の印は出ない", () => {
  const rows = buildPrintRows({ selections: {}, family: [], notes: {} });
  assert.deepEqual(rows.map((r) => r.title), titles);
  assert.ok(rows.every((r) => r.body === "" && r.note === ""));
});

test("印刷：文章と備考を分けて返す。備考だけの項目も出る", () => {
  const rows = buildPrintRows({
    selections: { kihon_negaeri: "自立" },
    family: [],
    notes: { kihon: " 1行目\n\n2行目 ", ido: "段差あり" },
  });
  assert.deepEqual(rows[0], { title: "基本動作", body: "寝返りは自立。", note: "1行目\n2行目" });
  assert.deepEqual(rows[1], { title: "移動", body: "", note: "段差あり" });
});

test("印刷：以前の版の文章はそのまま使い、未確認の印だけ外す", () => {
  const rows = buildPrintRows({
    selections: { kihon_negaeri: "自立" },
    family: [],
    notes: {},
    oldText: "【基本動作】\n以前の文章である。【起き上がり：未確認】\n\n【昔の項目】\n残す内容",
  });
  assert.equal(rows[0].body, "以前の文章である。");
  assert.deepEqual(rows.map((r) => r.title), [...titles, "昔の項目"]);
  assert.equal(rows.at(-1)!.body, "残す内容");
});

test("印刷：敬称がなければ「様」を付ける", () => {
  assert.equal(withHonorific("A様"), "A様");
  assert.equal(withHonorific(" A "), "A　様");
  assert.equal(withHonorific("Bさん"), "Bさん");
});

test("印刷：印刷用の氏名があればそれを、空欄なら保存している表示名を使う", () => {
  assert.equal(nameForPrint(" 見本 花子 ", "A様"), "見本 花子");
  assert.equal(nameForPrint("", "A様"), "A様");
  assert.equal(nameForPrint(" 　", "A様"), "A様");
});

test("印刷：1ページに収まるときは、余りを各行に均等に足す（上限あり）", () => {
  assert.deepEqual(paginateRows([10, 20], 50, 60, 100), [{ rows: [0, 1], extra: 10 }]);
  assert.deepEqual(paginateRows([10, 20], 50, 60, 4), [{ rows: [0, 1], extra: 4 }]);
});

test("印刷：入りきらない項目は丸ごと次のページへ送り、抜けも重なりもない", () => {
  const pages = paginateRows([30, 30, 30, 90, 10], 65, 80, 5);
  assert.deepEqual(pages.map((p) => p.rows), [[0, 1], [2], [3], [4]]);
  assert.ok(pages.every((p) => p.extra >= 0));
});

test("印刷：以前の版の文章でも、最後に付いた備考を分ける", () => {
  const [kihon, ido] = buildPrintRows({
    selections: {},
    family: [],
    notes: { kihon: "段差あり", ido: "備考だけ" },
    oldText: "【基本動作】\n以前の文章。\n段差あり\n\n【移動】\n備考だけ",
  });
  assert.deepEqual(kihon, { title: "基本動作", body: "以前の文章。", note: "段差あり" });
  assert.deepEqual(ido, { title: "移動", body: "", note: "備考だけ" });
});
