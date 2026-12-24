/* =====================================================================
 *  印刷に載せる項目の設定
 * ---------------------------------------------------------------------
 *  この端末のブラウザ（localStorage）に「載せる／載せない」だけを覚えておく。
 *  ★利用者の情報は入れない。サーバーにも送らない。
 *  使えない・壊れているときは、すべて載せる初期の状態にする。
 * ===================================================================== */

export const PRINT_OPTIONS = [
  { key: "assessedOn", label: "実施日" },
  { key: "createdOn", label: "作成日" },
  { key: "updatedOn", label: "更新日" },
  { key: "notes", label: "備考" },
  { key: "unconfirmed", label: "「未確認」の文字" },
] as const;

export type PrintOptions = Record<(typeof PRINT_OPTIONS)[number]["key"], boolean>;

export const DEFAULT_PRINT_OPTIONS: PrintOptions = {
  assessedOn: true,
  createdOn: true,
  updatedOn: true,
  notes: true,
  unconfirmed: true,
};

const STORAGE_KEY = "assessmentPrintOptions";

/** 保存された文字列を設定にする。false と分かるものだけ外し、知らない値は捨てる */
export function parsePrintOptions(raw: string | null): PrintOptions {
  const options = { ...DEFAULT_PRINT_OPTIONS };
  try {
    const saved: unknown = JSON.parse(raw ?? "null");
    if (typeof saved !== "object" || saved === null) return options;
    for (const { key } of PRINT_OPTIONS) {
      if ((saved as Record<string, unknown>)[key] === false) options[key] = false;
    }
  } catch {
    // 壊れていれば初期の状態で使う
  }
  return options;
}

export function loadPrintOptions(): PrintOptions {
  try {
    return parsePrintOptions(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return { ...DEFAULT_PRINT_OPTIONS };
  }
}

export function savePrintOptions(options: PrintOptions): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  } catch {
    // 覚えておけないだけで、今回の印刷には使える
  }
}
