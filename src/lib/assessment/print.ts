/* =====================================================================
 *  選択式アセスメント 印刷用の紙面に並べる内容
 * ---------------------------------------------------------------------
 *  10項目を必ず同じ順番で並べ、選択から作った文章と備考を分けて返す純粋関数。
 *  「未確認」の印は紙に出さない（画面の「未確認の項目も文に入れる」の設定にかかわらず）。
 *  何も選んでいない項目は、見出しだけの空欄になる。
 * ===================================================================== */
import { buildAssessmentText, normalizeNote, splitSections } from "./build.ts";
import { SECTIONS, type Notes, type Selections } from "./templates.ts";

export type PrintRow = { title: string; body: string; note: string };

const UNCONFIRMED_MARK = /【[^【】]*：未確認】/g;

export function buildPrintRows({
  selections,
  family,
  notes,
  oldText,
}: {
  selections: Selections;
  family: string[];
  notes: Notes;
  /** 以前の版で保存した文章をそのまま見せているときの、その文章（備考も含んでいる） */
  oldText?: string;
}): PrintRow[] {
  if (oldText !== undefined) {
    const saved = splitSections(oldText).map(({ title, body }) => ({
      title,
      body: body.replace(UNCONFIRMED_MARK, "").trim(),
      note: "",
    }));
    const rows = SECTIONS.map((s) => saved.find((r) => r.title === s.title) ?? { title: s.title, body: "", note: "" });
    // 今の10項目にない見出しがあっても、書いてあった内容は落とさない
    return [...rows, ...saved.filter((r) => !rows.includes(r))];
  }

  const { text } = buildAssessmentText({ selections, family, includeUnconfirmed: false });
  const bodies = new Map(splitSections(text).map((s) => [s.title, s.body]));
  return SECTIONS.map((s) => ({
    title: s.title,
    body: bodies.get(s.title) ?? "",
    note: normalizeNote(notes[s.id]),
  }));
}
