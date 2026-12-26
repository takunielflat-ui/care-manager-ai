"use client";

import { choicesFor } from "@/lib/assessment/build";
import type { Item, Selections } from "@/lib/assessment/templates";

export const itemDomId = (id: string) => `assessment-item-${id}`;

/** アセスメントの1項目（選択肢のボタン）。本番の画面と体験版（/lp/assessment/try）で同じものを使う */
export default function ItemField({
  item,
  family,
  selections,
  unconfirmed,
  flash,
  onChange,
}: {
  item: Item;
  family: string[];
  selections: Selections;
  unconfirmed: boolean;
  flash: boolean;
  onChange: (value: string) => void;
}) {
  const raw = selections[item.id];
  const picked = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];

  return (
    <div
      id={itemDomId(item.id)}
      className={`flex scroll-mt-24 flex-col gap-3 px-4 py-4 transition-colors ${
        flash ? "bg-amber-100 dark:bg-amber-950" : ""
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">{item.label}</h3>
        {item.type === "multi" && <span className="text-sm text-zinc-500 dark:text-zinc-400">複数選べます</span>}
        {item.optional && <span className="text-sm text-zinc-500 dark:text-zinc-400">（任意）</span>}
        {unconfirmed && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            未確認
          </span>
        )}
      </div>

      {item.type === "text" ? (
        <>
          <label htmlFor={`${itemDomId(item.id)}-input`} className="sr-only">
            {item.label}
          </label>
          <input
            id={`${itemDomId(item.id)}-input`}
            value={typeof raw === "string" ? raw : ""}
            onChange={(event) => onChange(event.target.value)}
            maxLength={40}
            placeholder={item.example ? `例：${item.example}` : undefined}
            className="min-h-12 rounded-lg border border-zinc-300 bg-white px-3 text-base text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          {choicesFor(item, family).map((choice) => {
            const selected = picked.includes(choice.value);
            return (
              <button
                key={choice.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(choice.value)}
                className={`min-h-12 rounded-xl border-2 px-4 py-2 text-left text-base font-medium transition-colors ${
                  selected
                    ? "border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600"
                    : "border-zinc-300 bg-white text-zinc-800 hover:border-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                }`}
              >
                {selected && <span aria-hidden="true">✓ </span>}
                {choice.value}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
