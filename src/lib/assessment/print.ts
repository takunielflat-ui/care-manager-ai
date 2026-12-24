/* =====================================================================
 *  選択式アセスメント 印刷用の紙面に並べる内容
 * ---------------------------------------------------------------------
 *  10項目を必ず同じ順番で並べ、選択から作った文章と備考を分けて返す純粋関数。
 *  項目の中の【〇〇：未確認】は紙に出さない（画面の「未確認の項目も文に入れる」の設定にかかわらず）。
 *  何も選んでいない項目は body が空になり、紙面では「未確認」と薄く出す（print-sheet.tsx）。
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
    const saved = splitSections(oldText).map(({ title, body }) => {
      // 備考は保存した文章の最後に付いているので、分けて返す（備考だけ小さくしたり、外したりできるように）
      const section = SECTIONS.find((s) => s.title === title);
      const note = normalizeNote(section && notes[section.id]);
      const hasNote = note !== "" && (body === note || body.endsWith(`\n${note}`));
      const text = hasNote ? body.slice(0, body.length - note.length) : body;
      return { title, body: text.replace(UNCONFIRMED_MARK, "").trim(), note: hasNote ? note : "" };
    });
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

/** 紙に載せる利用者名。印刷用の氏名が空欄（空白だけも含む）なら、保存している表示名を使う */
export function nameForPrint(printName: string, displayName: string): string {
  return printName.trim() || displayName;
}

/** 敬称が付いていなければ「様」を付ける（紙の利用者名の欄用）。空なら手書きできるよう「様」だけ残す */
export function withHonorific(name: string): string {
  const n = name.trim();
  return /(様|さま|さん|氏|殿)$/.test(n) ? n : `${n}　様`;
}

/** 1ページに入れる行の番号と、余白を埋めるために各行へ足す高さ */
export type PrintPage = { rows: number[]; extra: number };

/**
 * 行の高さをもとに、項目の途中で切れないようページに割り付ける。
 * 余った高さは行に均等に足す（maxExtra まで。項目が少ない最後のページだけ間延びするのを防ぐ）。
 * 高さの単位はそろっていれば何でもよい。
 */
export function paginateRows(heights: number[], first: number, rest: number, maxExtra: number): PrintPage[] {
  const pages: { rows: number[]; used: number }[] = [{ rows: [], used: 0 }];
  heights.forEach((height, i) => {
    let page = pages[pages.length - 1];
    const capacity = pages.length === 1 ? first : rest;
    if (page.rows.length > 0 && page.used + height > capacity) {
      page = { rows: [], used: 0 };
      pages.push(page);
    }
    page.rows.push(i);
    page.used += height;
  });
  return pages.map(({ rows, used }, p) => {
    const spare = (p === 0 ? first : rest) - used;
    return { rows, extra: rows.length === 0 ? 0 : Math.min(maxExtra, Math.max(0, spare / rows.length)) };
  });
}
