"use client";

import { track } from "@vercel/analytics";
import { useEffect, useMemo, useRef, useState } from "react";

import ItemField from "../../../../assessment/_components/item-field";
import { ANALYTICS_EVENTS } from "@/lib/analytics";
import { buildAssessmentText, splitSections } from "@/lib/assessment/build";
import { toggleChoice } from "@/lib/assessment/selection";
import { ITEMS, SECTIONS, type Item, type SectionId, type Selections } from "@/lib/assessment/templates";

/** 体験版で選べるセクション。★自由入力の項目があるものは入れない（個人情報を書けないようにするため） */
const TRY_SECTION_IDS: SectionId[] = ["ido", "nyuyoku"];
const TRY_SECTIONS = SECTIONS.filter((s) => TRY_SECTION_IDS.includes(s.id));
const NO_FAMILY: string[] = [];

/**
 * 体験版の入力欄。文章は本番と同じ build.ts で作る。
 * ★選んだ内容は、この画面の中だけで使う。サーバーにも、ブラウザの保存領域にも、アクセス解析にも渡さない。
 */
export default function TryForm() {
  const [selections, setSelections] = useState<Selections>({});
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const usedRef = useRef(false);
  const textRef = useRef<HTMLDivElement>(null);
  /** 最後に選んだ項目のセクション名 */
  const lastTitleRef = useRef("");

  const result = useMemo(
    () => buildAssessmentText({ selections, family: NO_FAMILY, includeUnconfirmed: false }),
    [selections],
  );
  const unconfirmed = new Set(result.unconfirmedIds);

  // 文章が伸びたら、いま選んでいるセクションの文の終わりが見えるように送る
  useEffect(() => {
    const box = textRef.current;
    const block = box?.querySelector<HTMLElement>(`[data-section="${lastTitleRef.current}"]`);
    if (box && block) box.scrollTop = block.offsetTop + block.offsetHeight - box.clientHeight;
  }, [result.text]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  function choose(item: Item, value: string) {
    lastTitleRef.current = SECTIONS.find((s) => s.id === item.section)!.title;
    setSelections((sel) => toggleChoice(sel, item, value));
    if (!usedRef.current) {
      usedRef.current = true;
      track(ANALYTICS_EVENTS.assessmentTryUsed);
    }
  }

  async function handleCopy() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {TRY_SECTIONS.map((section) => (
        <section
          key={section.id}
          className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
        >
          <h2 className="px-4 py-3 text-lg font-bold text-zinc-900 dark:text-zinc-50">{section.title}</h2>
          <div className="flex flex-col divide-y divide-zinc-100 border-t border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {ITEMS.filter((i) => i.section === section.id && !i.skipIf?.(selections)).map((item) => (
              <ItemField
                key={item.id}
                item={item}
                family={NO_FAMILY}
                selections={selections}
                unconfirmed={unconfirmed.has(item.id)}
                flash={false}
                onChange={(value) => choose(item, value)}
              />
            ))}
          </div>
        </section>
      ))}

      {/* 選ぶたびに文章ができていく様子が見えるよう、選んでいる間は画面の下端に留めておく */}
      <section
        aria-label="できあがった文章"
        className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-y-2 border-teal-700 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-teal-500 dark:bg-zinc-950"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-teal-700 dark:text-teal-400">できあがった文章</h2>
          <button
            type="button"
            onClick={handleCopy}
            disabled={result.text === ""}
            className="min-h-11 shrink-0 rounded-lg border border-zinc-300 bg-white px-3 font-bold text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {copied ? "☑ コピーしました" : "📋 コピー"}
          </button>
        </div>
        <div ref={textRef} aria-live="polite" className="relative max-h-32 overflow-y-auto text-zinc-900 dark:text-zinc-100">
          {result.text === "" ? (
            <p className="text-zinc-500 dark:text-zinc-400">上の選択肢を押すと、ここに文章が出ます。</p>
          ) : (
            splitSections(result.text).map(({ title, body }) => (
              <p key={title} data-section={title}>
                <span className="font-bold">【{title}】</span>
                {body}
              </p>
            ))
          )}
        </div>
        {copyError && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            コピーできませんでした。文章を長押しして選択し、コピーしてください。
          </p>
        )}
      </section>
    </div>
  );
}
