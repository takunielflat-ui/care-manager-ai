"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import type { PrintRow } from "@/lib/assessment/print";

const formatDate = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : "";
};

const noSubscribe = () => () => {};

/**
 * アセスメントの印刷用の紙面（A4縦）。画面には出さず、印刷のときだけこれだけを出す。
 * body の直下に置き、印刷中は他のもの（ヘッダー・入力欄・ボタン）をすべて隠すので、
 * 「印刷」ボタンからでも、ブラウザのメニューからの印刷でも同じ紙になる。
 * ★内容はブラウザの中だけで組み立てる。どこにも送らず、保存もしない。
 */
export default function PrintSheet({
  displayName,
  assessedOn,
  createdOn,
  updatedOn,
  rows,
}: {
  displayName: string;
  /** 日付はどれも YYYY-MM-DD（日本時間） */
  assessedOn: string;
  createdOn: string;
  updatedOn: string;
  rows: PrintRow[];
}) {
  // body の直下に出せるのはブラウザだけ（サーバーでは何も出さない）
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  if (!inBrowser) return null;

  return createPortal(
    <div className="assessment-print-sheet">
      <style>{`
        .assessment-print-sheet { display: none; }
        @media print {
          @page { size: A4 portrait; margin: 14mm; }
          html, body { display: block !important; height: auto !important; min-height: 0 !important; background: #fff !important; }
          body > *:not(.assessment-print-sheet) { display: none !important; }
          .assessment-print-sheet { display: block; color: #111; font-size: 10.5pt; line-height: 1.6; }
        }
      `}</style>

      <h1 className="text-[16pt] leading-tight font-bold">アセスメント</h1>
      <div className="mt-[3mm] flex items-end justify-between gap-[6mm] border-b-2 border-[#111] pb-[2.5mm]">
        <p className="min-w-[60mm] text-[13pt] leading-snug font-bold break-words">
          <span className="mr-[3mm] text-[9.5pt] font-normal">利用者名</span>
          {displayName}
        </p>
        <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-[3mm] text-[9.5pt] leading-snug">
          <dt>実施日</dt>
          <dd>{formatDate(assessedOn)}</dd>
          <dt>作成日</dt>
          <dd>{formatDate(createdOn)}</dd>
          <dt>更新日</dt>
          <dd>{formatDate(updatedOn)}</dd>
        </dl>
      </div>

      {rows.map((row) => (
        // 1つの項目がページの境目で切れないようにする
        <section key={row.title} className="break-inside-avoid border-b border-[#999] py-[2.5mm]">
          <div className="flex gap-[4mm]">
            <h2 className="w-[36mm] shrink-0 font-bold">{row.title}</h2>
            <div className="min-w-0 flex-1 break-words whitespace-pre-wrap">
              {row.body !== "" && <p>{row.body}</p>}
              {row.note !== "" && (
                <p className={row.body !== "" ? "mt-[1mm]" : ""}>
                  <span className="font-bold">備考：</span>
                  {row.note}
                </p>
              )}
            </div>
          </div>
        </section>
      ))}
    </div>,
    document.body,
  );
}
