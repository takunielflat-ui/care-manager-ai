/* =====================================================================
 *  選択式アセスメント 保存リクエストの検証
 * ---------------------------------------------------------------------
 *  画面から送られてきた内容を確かめ、DB に入れる形に整える純粋関数。
 *  ★文章は画面から受け取らず、選んだ内容からここで作り直す（選択と文章を必ず一致させる）。
 *  ★テンプレートにない項目・選択肢は受け付けない。
 * ===================================================================== */
import { buildAssessmentText, choicesFor, normalizeNote } from "./build.ts";
import { upgradeValue } from "./selection.ts";
import { ITEMS, NOTE_MAX, SECTIONS, TEMPLATE_VERSION, type Notes, type Selections } from "./templates.ts";

export const DISPLAY_NAME_MAX = 20;
export const FAMILY_MAX = 10;
export const FAMILY_NAME_MAX = 10;
export const TEXT_ANSWER_MAX = 40;

/** assessments テーブルに入れる列（user_id 以外） */
export type AssessmentRow = {
  display_name: string;
  assessed_on: string;
  family: string[];
  selections: Selections;
  /** セクションごとの備考（空のセクションは入れない） */
  notes: Notes;
  include_unconfirmed: boolean;
  generated_text: string;
  template_version: number;
  unconfirmed_count: number;
};

export type ParseResult = { ok: true; row: AssessmentRow } | { ok: false; error: string };

const fail = (error: string): ParseResult => ({ ok: false, error });

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function parseAssessmentPayload(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) return fail("リクエストの形式が不正です。");
  const b = body as Record<string, unknown>;

  const displayName = typeof b.displayName === "string" ? b.displayName.trim() : "";
  if (displayName === "") return fail("利用者の表示名（イニシャル）を入力してください。");
  if (displayName.length > DISPLAY_NAME_MAX) {
    return fail(`利用者の表示名は${DISPLAY_NAME_MAX}文字以内にしてください。`);
  }

  const assessedOn = typeof b.assessedOn === "string" ? b.assessedOn : "";
  if (!isValidDate(assessedOn)) return fail("実施日を正しく入力してください。");

  if (!Array.isArray(b.family) || b.family.length > FAMILY_MAX) {
    return fail(`続柄は${FAMILY_MAX}件までにしてください。`);
  }
  const family: string[] = [];
  for (const f of b.family) {
    const name = typeof f === "string" ? f.trim() : "";
    if (name === "" || name.length > FAMILY_NAME_MAX || name === "家族" || family.includes(name)) {
      return fail("続柄の内容が正しくありません。");
    }
    family.push(name);
  }

  if (typeof b.includeUnconfirmed !== "boolean") return fail("リクエストの形式が不正です。");
  const includeUnconfirmed = b.includeUnconfirmed;

  if (typeof b.selections !== "object" || b.selections === null || Array.isArray(b.selections)) {
    return fail("リクエストの形式が不正です。");
  }
  const raw = b.selections as Record<string, unknown>;
  const selections: Selections = {};
  for (const [id, value] of Object.entries(raw)) {
    const item = ITEMS.find((i) => i.id === id);
    if (!item) return fail("アセスメントにない項目が含まれています。");

    if (item.type === "text") {
      const text = typeof value === "string" ? value.trim() : "";
      if (text === "" || text.length > TEXT_ANSWER_MAX) {
        return fail(`「${item.label}」は${TEXT_ANSWER_MAX}文字以内で入力してください。`);
      }
      selections[id] = text;
      continue;
    }

    const available = new Set(choicesFor(item, family).map((c) => c.value));
    if (item.type === "single") {
      if (typeof value !== "string" || !available.has(value)) {
        return fail(`「${item.label}」の選択が正しくありません。`);
      }
      selections[id] = value;
      continue;
    }

    // 公開前から開いていた画面は、入浴の場所を文字列で送ってくる
    const values = upgradeValue(item, value);
    if (
      !Array.isArray(values) ||
      values.length === 0 ||
      new Set(values).size !== values.length ||
      !values.every((v) => typeof v === "string" && available.has(v))
    ) {
      return fail(`「${item.label}」の選択が正しくありません。`);
    }
    selections[id] = values as string[];
  }

  // 備考は任意。送られてこなければ空とみなす（古い画面からの保存）
  const rawNotes = b.notes ?? {};
  if (typeof rawNotes !== "object" || rawNotes === null || Array.isArray(rawNotes)) {
    return fail("リクエストの形式が不正です。");
  }
  const notes: Notes = {};
  for (const [id, value] of Object.entries(rawNotes as Record<string, unknown>)) {
    const section = SECTIONS.find((s) => s.id === id);
    if (!section || typeof value !== "string") return fail("リクエストの形式が不正です。");
    const note = normalizeNote(value);
    if (note.length > NOTE_MAX) return fail(`「${section.title}」の備考は${NOTE_MAX}文字以内にしてください。`);
    if (note !== "") notes[section.id] = note;
  }

  const built = buildAssessmentText({ selections, family, includeUnconfirmed, notes });
  return {
    ok: true,
    row: {
      display_name: displayName,
      assessed_on: assessedOn,
      family,
      selections,
      notes,
      include_unconfirmed: includeUnconfirmed,
      generated_text: built.text,
      template_version: TEMPLATE_VERSION,
      unconfirmed_count: built.unconfirmedCount,
    },
  };
}
