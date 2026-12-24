"use client";

import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";

import { paginateRows, withHonorific, type PrintRow } from "@/lib/assessment/print";
import type { PrintOptions } from "@/lib/assessment/print-options";

const formatDate = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : "";
};

const noSubscribe = () => () => {};

const MM = 96 / 25.4;
/** 用紙の余白（mm）。ブラウザが日付やURLを刷り込まないよう @page の余白は0にし、紙面の側で空ける */
const TOP = 14;
const SIDE = 15;
/** 1ページ分の箱の高さ。A4（297mm）より少し低くし、はみ出して白紙が増えるのを防ぐ */
const PAGE_HEIGHT = 285;
const FOOTER = 9;
/** 表に使える高さ。測った高さとの端数のずれを見込んで少し引く */
const CAPACITY = (PAGE_HEIGHT - TOP - FOOTER - 2) * MM;
/** 内容が少ないときに1行へ足す高さの上限 */
const MAX_EXTRA = 14 * MM;

const PRINT_TITLE = "アセスメントシート";

type SheetProps = {
  displayName: string;
  /** 日付はどれも YYYY-MM-DD（日本時間） */
  assessedOn: string;
  createdOn: string;
  updatedOn: string;
  rows: PrintRow[];
  /** 紙に載せるもの */
  options: PrintOptions;
};

/**
 * アセスメントの印刷用の紙面（A4縦）。画面には見えず、印刷のときだけこれだけを出す。
 * body の直下に置き、印刷中は他のもの（ヘッダー・入力欄・ボタン）をすべて隠すので、
 * 「印刷」ボタンからでも、ブラウザのメニューからの印刷でも同じ紙になる。
 * ★内容はブラウザの中だけで組み立てる。どこにも送らず、保存もしない。
 * ★お客さんの事業所の書類になるので、アプリ名やロゴは入れない。
 */
export default function PrintSheet(props: SheetProps) {
  // body の直下に出せるのはブラウザだけ（サーバーでは何も出さない）
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? createPortal(<Sheet {...props} />, document.body) : null;
}

type Measured = { head: number; rows: number[] };
const NOT_MEASURED: Measured = { head: 0, rows: [] };

function Sheet({ rows, ...head }: SheetProps) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState({ normal: NOT_MEASURED, compact: NOT_MEASURED });

  // 紙と同じ幅で見えない所に並べた表の高さを測り、ページに割り付ける。
  // 内容や文字の形（フォントの読み込み）が変わったら測り直し、印刷の直前にも測る。
  useEffect(() => {
    const box = measureRef.current;
    if (!box) return;
    const measure = () => {
      const [normal, compact] = [...box.children].map(
        (sheet): Measured => ({
          head: sheet.querySelector("[data-head]")!.getBoundingClientRect().height,
          rows: [...sheet.querySelectorAll("[data-row]")].map((tr) => tr.getBoundingClientRect().height),
        }),
      );
      const next = { normal, compact };
      setMeasured((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);

    // PDF の初期ファイル名にアプリ名が入らないよう、印刷の間だけページの題名を変える
    let title: string | null = null;
    const onBeforePrint = () => {
      flushSync(measure);
      title ??= document.title;
      document.title = PRINT_TITLE;
    };
    const onAfterPrint = () => {
      if (title !== null) document.title = title;
      title = null;
    };
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      onAfterPrint();
    };
  }, []);

  const layout = ({ head: headHeight, rows: measuredRows }: Measured) => {
    const heights = rows.map((_, i) => measuredRows[i] ?? 0);
    return { heights, pages: paginateRows(heights, CAPACITY - headHeight, CAPACITY, MAX_EXTRA) };
  };
  // 少しだけはみ出すときは、文字の大きさはそのままで余白と行の間隔を詰め、1枚に収める。
  // 詰めても1枚に収まらないなら、読みやすいふつうの間隔で2ページ以上にする。
  const normal = layout(measured.normal);
  const compact = layout(measured.compact);
  const isCompact = normal.pages.length > 1 && compact.pages.length === 1;
  const { heights, pages } = isCompact ? compact : normal;

  return (
    <div className="assessment-print-sheet" aria-hidden="true">
      <style>{`
        .assessment-print-sheet {
          position: absolute; top: 0; left: -10000px; width: 210mm; height: 0; overflow: hidden; visibility: hidden;
          /* 薄い字や網掛けを、ブラウザが印刷時に濃くしたり消したりしないようにする */
          -webkit-print-color-adjust: exact; print-color-adjust: exact;
          color: #111; font-size: 11pt; line-height: 16.8pt;
          font-family: "BIZ UDPGothic", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif;
          -webkit-text-size-adjust: 100%; text-size-adjust: 100%;
        }
        .assessment-print-sheet .ap-page { box-sizing: border-box; width: 210mm; padding: ${TOP}mm ${SIDE}mm 0; }
        .assessment-print-sheet h1 { margin: 0; padding-bottom: 5mm; text-align: center; font-size: 20pt; line-height: 26pt; font-weight: 700; letter-spacing: 0.12em; }
        .assessment-print-sheet table { width: 100%; table-layout: fixed; border-collapse: collapse; border: 1.5pt solid #333; }
        .assessment-print-sheet th, .assessment-print-sheet td { border: 0.75pt solid #555; vertical-align: middle; overflow-wrap: anywhere; }
        .assessment-print-sheet th { background: #ececec; font-weight: 700; }
        .assessment-print-sheet .ap-head { padding-bottom: 5mm; }
        .assessment-print-sheet .ap-head th { padding: 0.8mm 2mm; font-size: 9.5pt; text-align: center; }
        .assessment-print-sheet .ap-head td { height: 9mm; padding: 1mm 2mm; text-align: center; }
        .assessment-print-sheet .ap-rows th { width: 42mm; padding: 2mm; text-align: left; word-break: keep-all; }
        .assessment-print-sheet .ap-rows td { padding: 2mm 3mm; white-space: pre-wrap; }
        .assessment-print-sheet .ap-rows tr { break-inside: avoid; }
        .assessment-print-sheet .ap-note { margin-top: 1mm; font-size: 9.5pt; line-height: 15pt; }
        .assessment-print-sheet .ap-compact { line-height: 15pt; }
        .assessment-print-sheet .ap-compact h1, .assessment-print-sheet .ap-compact .ap-head { padding-bottom: 3mm; }
        .assessment-print-sheet .ap-compact .ap-rows th { padding-block: 1.2mm; }
        .assessment-print-sheet .ap-compact .ap-rows td { padding-block: 1.2mm; }
        .assessment-print-sheet .ap-compact .ap-note { margin-top: 0.5mm; line-height: 13.5pt; }
        .assessment-print-sheet .ap-none { color: #888; }
        .assessment-print-sheet .ap-number { margin-top: auto; padding-top: 3mm; text-align: center; font-size: 9.5pt; line-height: 6mm; }
        @media print {
          @page { size: A4 portrait; margin: 0; }
          html, body { display: block !important; height: auto !important; min-height: 0 !important; margin: 0 !important; background: #fff !important; }
          body > *:not(.assessment-print-sheet) { display: none !important; }
          .assessment-print-sheet { position: static; height: auto; overflow: visible; visibility: visible; }
          .assessment-print-sheet .ap-measure { display: none; }
          .assessment-print-sheet .ap-print { display: flex; flex-direction: column; min-height: ${PAGE_HEIGHT}mm; }
          .assessment-print-sheet .ap-print + .ap-print { break-before: page; }
        }
      `}</style>

      <div ref={measureRef} className="ap-measure">
        {["ap-page", "ap-page ap-compact"].map((className) => (
          <div key={className} className={className}>
            <SheetHead {...head} />
            <RowTable rows={rows} options={head.options} />
          </div>
        ))}
      </div>

      {pages.map((page, i) => (
        <div key={i} className={`ap-page ap-print ${isCompact ? "ap-compact" : ""}`}>
          {i === 0 && <SheetHead {...head} />}
          <RowTable
            rows={page.rows.map((r) => rows[r])}
            options={head.options}
            heights={page.rows.map((r) => heights[r] + page.extra)}
          />
          <p className="ap-number">
            {i + 1}/{pages.length}
          </p>
        </div>
      ))}
    </div>
  );
}

function SheetHead({ displayName, assessedOn, createdOn, updatedOn, options }: Omit<SheetProps, "rows">) {
  const dates = [
    { label: "実施日", value: assessedOn, show: options.assessedOn },
    { label: "作成日", value: createdOn, show: options.createdOn },
    { label: "更新日", value: updatedOn, show: options.updatedOn },
  ].filter((d) => d.show);
  return (
    <div data-head className="ap-head">
      <h1>{PRINT_TITLE}</h1>
      <table>
        <colgroup>
          <col />
          {dates.map((d) => (
            <col key={d.label} style={{ width: "23%" }} />
          ))}
        </colgroup>
        <tbody>
          <tr>
            <th>利用者名</th>
            {dates.map((d) => (
              <th key={d.label}>{d.label}</th>
            ))}
          </tr>
          <tr>
            <td style={{ fontWeight: 700 }}>{withHonorific(displayName)}</td>
            {dates.map((d) => (
              <td key={d.label}>{formatDate(d.value)}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function RowTable({ rows, options, heights }: { rows: PrintRow[]; options: PrintOptions; heights?: number[] }) {
  return (
    <table className="ap-rows">
      <tbody>
        {rows.map((row, i) => (
          <tr key={row.title} data-row style={heights && { height: heights[i] }}>
            <th>
              {/* 長い項目名は「・」の後ろで改行する */}
              {(row.title.match(/[^・]+・?/g) ?? [row.title]).map((part, n) => (
                <Fragment key={n}>
                  {n > 0 && <wbr />}
                  {part}
                </Fragment>
              ))}
            </th>
            <td>
              {row.body !== "" ? (
                <p>{row.body}</p>
              ) : (
                <p className="ap-none">{options.unconfirmed ? "未確認" : "\u00a0"}</p>
              )}
              {options.notes && row.note !== "" && <p className="ap-note">備考：{row.note}</p>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
