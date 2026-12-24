"use client";

import { useEffect, useRef } from "react";

import { PRINT_OPTIONS, type PrintOptions } from "@/lib/assessment/print-options";

/** 「🖨 印刷」を押すと出る、紙に載せる項目を選ぶ小さな画面 */
export default function PrintOptionsDialog({
  open,
  onClose,
  options,
  onChange,
  printName,
  onPrintNameChange,
  unsaved,
}: {
  open: boolean;
  onClose: () => void;
  options: PrintOptions;
  onChange: (next: PrintOptions) => void;
  /** 印刷用の氏名。保存も送信もしない（親の画面の state にだけ持つ） */
  printName: string;
  onPrintNameChange: (next: string) => void;
  /** 保存していない変更があるか */
  unsaved: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="print-options-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900 backdrop:bg-black/50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
    >
      <h2 id="print-options-title" className="text-lg font-bold">
        紙に載せるもの
      </h2>
      <ul className="mt-2 flex flex-col">
        {PRINT_OPTIONS.map(({ key, label }) => (
          <li key={key}>
            <label className="flex min-h-12 items-center gap-3 text-base">
              <input
                type="checkbox"
                checked={options[key]}
                onChange={(event) => onChange({ ...options, [key]: event.target.checked })}
                className="size-6 accent-teal-700"
              />
              {label}
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <label htmlFor="print-name" className="text-base font-bold">
          印刷用の氏名
        </label>
        <span id="print-name-help" className="text-xs text-zinc-600 dark:text-zinc-400">
          保存されません。印刷のときだけ使われます
        </span>
      </div>
      {/* ブラウザの入力履歴に残さず、文章校正のサービスにも送らせないよう、autoComplete と spellCheck を切る */}
      <input
        id="print-name"
        type="text"
        value={printName}
        onChange={(event) => onPrintNameChange(event.target.value)}
        maxLength={50}
        autoComplete="off"
        spellCheck={false}
        placeholder="空欄なら「利用者の表示名」を印刷"
        aria-describedby="print-name-help"
        className="mt-1.5 mb-3 min-h-12 w-full rounded-lg border border-zinc-300 bg-white px-3 text-base text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      />
      <p className="mt-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        「未確認」の文字を外すと、選んでいない項目は空欄になります。選んだ設定は、この端末で次回も使います。
      </p>
      {unsaved && (
        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          まだ保存していない内容も、今の画面のとおりに印刷されます。
        </p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="min-h-12 rounded-lg border border-zinc-300 bg-white px-3 text-base font-bold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          やめる
        </button>
        <button
          type="button"
          onClick={() => {
            // 先に閉じてから印刷の画面を出す（スマホで重なったまま残らないように）
            ref.current?.close();
            window.print();
          }}
          className="min-h-12 rounded-lg bg-teal-700 px-3 text-base font-bold text-white"
        >
          印刷する
        </button>
      </div>
    </dialog>
  );
}
