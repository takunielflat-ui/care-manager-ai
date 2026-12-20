"use client";

import { useEffect, useRef, useState } from "react";

import NoRealNames from "./no-real-names";
import { VISIT_RECORD_DRAFT_KEY } from "@/lib/drafts";
import type { GenerationMode } from "@/lib/generationMode";

export type CannedPhrase = {
  id: string;
  body: string;
};

const FIELD_CLASS =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-base text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 disabled:bg-zinc-100 disabled:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:disabled:bg-zinc-800";

const LABEL_CLASS = "text-sm font-medium text-zinc-700 dark:text-zinc-300";

const DRAFT_KEY = VISIT_RECORD_DRAFT_KEY;

/** 人名候補の確認ダイアログで本人が選んだ答え */
type NameChoice = "mask" | "allow";
type NameAnswers = { mask: string[]; allow: string[] };
const NO_NAME_ANSWERS: NameAnswers = { mask: [], allow: [] };

/** 確認ダイアログの状態。answers はこれまでに答えた分（2回目以降の確認でも引き継ぐ）。 */
type NameCheck = {
  mode: GenerationMode;
  candidates: string[];
  choices: Record<string, NameChoice>;
  register: Set<string>;
  answers: NameAnswers;
};

export default function VisitRecordForm({
  defaultVisitDate,
  cannedPhrases,
}: {
  defaultVisitDate: string;
  cannedPhrases: CannedPhrase[];
}) {
  const [visitDate, setVisitDate] = useState(defaultVisitDate);
  const [displayName, setDisplayName] = useState("");
  const [note, setNote] = useState("");
  const [draftAvailable, setDraftAvailable] = useState(false);

  // どちらのボタンで生成したかを保持する。初期選択は「簡潔」。
  const [mode, setMode] = useState<GenerationMode>("concise");
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveErrorMessage, setSaveErrorMessage] = useState("");
  const [showSavedToast, setShowSavedToast] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  const [nameCheck, setNameCheck] = useState<NameCheck | null>(null);
  const [isConfirmingNames, setIsConfirmingNames] = useState(false);

  // チェックした定型文は生成完了後にテキスト末尾へ連結するだけで、AIには渡さない。
  // 生成のたびにリセットし、前回チェックした内容を次の記録へ引きずらないようにする。
  const [checkedPhraseIds, setCheckedPhraseIds] = useState<Set<string>>(new Set());
  // 名前の確認で止まったときに、チェックしていた定型文を元に戻すための控え
  const selectedPhraseIdsRef = useRef<string[]>([]);

  // 画面は常に空の状態で開く。下書きは自動では読み込まず、存在を検知するだけにする
  // （読み込むかどうかは「前回の下書きを復元」リンク経由でユーザーに選んでもらう）。
  /* eslint-disable react-hooks/set-state-in-effect -- localStorageの存在確認はマウント時にのみ行える */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft: Partial<{ visitDate: string; displayName: string; note: string }> =
          JSON.parse(raw);
        const hasDraftContent =
          (typeof draft.displayName === "string" && draft.displayName.trim() !== "") ||
          (typeof draft.note === "string" && draft.note.trim() !== "") ||
          (typeof draft.visitDate === "string" && draft.visitDate !== defaultVisitDate);
        if (hasDraftContent) setDraftAvailable(true);
      }
    } catch {
      // 壊れた下書きは無視する
    }
  }, [defaultVisitDate]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // 入力中は従来どおり自動保存する。ただしマウント直後の空の状態で
  // 既存の下書きを上書き消去してしまわないよう、何か入力がある場合のみ保存する。
  // localStorageへの書き込みはキー入力のたびに行うと重いため、入力が
  // 500ms止まってからまとめて書き込む（デバウンス）。
  const hasDraftableContent =
    displayName.trim() !== "" || note.trim() !== "" || visitDate !== defaultVisitDate;
  useEffect(() => {
    if (!hasDraftableContent) return;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ visitDate, displayName, note }));
      } catch {
        // 保存できなくても入力自体には影響しないので無視する
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [hasDraftableContent, visitDate, displayName, note]);

  function handleRestoreDraft() {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft: Partial<{ visitDate: string; displayName: string; note: string }> =
          JSON.parse(raw);
        if (typeof draft.visitDate === "string") setVisitDate(draft.visitDate);
        if (typeof draft.displayName === "string") setDisplayName(draft.displayName);
        if (typeof draft.note === "string") setNote(draft.note);
      }
    } catch {
      // 壊れた下書きは無視する
    }
    setDraftAvailable(false);
  }

  // メモ欄が画面を占めるので、生成開始後に本文が見える位置まで送る。
  // 出力欄が描画されてからでないとスクロールできないため、コミット後に実行する。
  useEffect(() => {
    if (!isGenerating) return;
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [isGenerating]);

  // コピー完了の表示は少し置いてから元に戻す
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  // 保存完了トーストは1.5秒だけ表示する
  useEffect(() => {
    if (!showSavedToast) return;
    const timer = setTimeout(() => setShowSavedToast(false), 1500);
    return () => clearTimeout(timer);
  }, [showSavedToast]);

  const canSubmit = note.trim() !== "" && !isGenerating;

  async function handleGenerate(targetMode: GenerationMode, nameAnswers: NameAnswers = NO_NAME_ANSWERS) {
    if (isGenerating) return;

    // この回でテキストに連結する定型文を確定し、チェックはすぐに外す
    // （次の生成に前回のチェックを引きずらないため）。
    const selectedPhraseBodies = cannedPhrases
      .filter((phrase) => checkedPhraseIds.has(phrase.id))
      .map((phrase) => phrase.body);
    selectedPhraseIdsRef.current = [...checkedPhraseIds];
    setCheckedPhraseIds(new Set());

    setMode(targetMode);
    setIsGenerating(true);
    setErrorMessage("");
    setResult("");
    setCopied(false);
    setSaveErrorMessage("");

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitDate, displayName, note, mode: targetMode, nameAnswers }),
      });

      // 生成が始まる前の失敗は、通常の JSON エラーとして返る
      if (!response.ok || !response.body) {
        const data: { error?: string; nameCandidates?: unknown } = await response
          .json()
          .catch(() => ({}));
        // 敬称なしの名前らしい語がある。AIには送られていないので、本人に確認してもらう。
        if (response.status === 409 && Array.isArray(data.nameCandidates)) {
          setCheckedPhraseIds(new Set(selectedPhraseIdsRef.current));
          setNameCheck({
            mode: targetMode,
            candidates: data.nameCandidates.filter((word): word is string => typeof word === "string"),
            choices: {},
            register: new Set(),
            answers: nameAnswers,
          });
          return;
        }
        setErrorMessage(data.error ?? "第5表の作成に失敗しました。");
        return;
      }

      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let text = "";

      // NDJSON を1行ずつ読み、delta が届くたびに画面へ流し込む
      const consumeLine = (line: string) => {
        if (line.trim() === "") return;
        let parsed: { type?: string; text?: string; message?: string };
        try {
          parsed = JSON.parse(line);
        } catch {
          return; // 壊れた行は捨てる
        }
        if (parsed.type === "delta" && parsed.text) {
          text += parsed.text;
          setResult(text);
        } else if (parsed.type === "error") {
          setErrorMessage(parsed.message ?? "第5表の作成に失敗しました。");
        }
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? ""; // 最後の要素は未完成の行
        for (const line of lines) consumeLine(line);
      }
      consumeLine(buffer);

      // ストリーミング完了後、チェックした定型文をテキストとして末尾に連結する。
      // AIの生成には一切関与させない（単純な文字列結合のみ）。
      if (text !== "" && selectedPhraseBodies.length > 0) {
        text = [text, ...selectedPhraseBodies].join("\n");
        setResult(text);
      }

      if (text === "") {
        setErrorMessage((current) =>
          current === "" ? "AIから本文が返りませんでした。もう一度お試しください。" : current,
        );
      }
    } catch {
      setErrorMessage("通信に失敗しました。電波状況をご確認ください。");
    } finally {
      setIsGenerating(false);
    }
  }

  function chooseName(word: string, choice: NameChoice) {
    setNameCheck((current) =>
      current ? { ...current, choices: { ...current.choices, [word]: choice } } : current,
    );
  }

  function toggleRegister(word: string, checked: boolean) {
    setNameCheck((current) => {
      if (!current) return current;
      const register = new Set(current.register);
      if (checked) register.add(word);
      else register.delete(word);
      return { ...current, register };
    });
  }

  const allNamesAnswered =
    nameCheck !== null && nameCheck.candidates.every((word) => nameCheck.choices[word] !== undefined);

  async function handleConfirmNames() {
    if (!nameCheck || !allNamesAnswered || isConfirmingNames) return;
    setIsConfirmingNames(true);

    const masked = nameCheck.candidates.filter((word) => nameCheck.choices[word] === "mask");
    const allowed = nameCheck.candidates.filter((word) => nameCheck.choices[word] === "allow");

    // 「辞書にも登録」にチェックした名前は、次回から自動で伏せる。
    // 登録に失敗しても、今回の作成では伏せて送るので先へ進む。
    for (const word of masked.filter((name) => nameCheck.register.has(name))) {
      try {
        await fetch("/api/known-names", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category: "person", name: word }),
        });
      } catch {
        // 無視する
      }
    }

    const answers: NameAnswers = {
      mask: [...nameCheck.answers.mask, ...masked],
      allow: [...nameCheck.answers.allow, ...allowed],
    };
    const mode = nameCheck.mode;
    setNameCheck(null);
    setIsConfirmingNames(false);
    await handleGenerate(mode, answers);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
    } catch {
      setErrorMessage("コピーできませんでした。手動で選択してコピーしてください。");
    }
  }

  async function handleSave() {
    if (isSaving) return;

    setIsSaving(true);
    setSaveErrorMessage("");

    try {
      const response = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitDate, displayName, note, generatedText: result }),
      });

      const data: { id?: string; error?: string } = await response.json().catch(() => ({}));

      if (!response.ok || !data.id) {
        setSaveErrorMessage(data.error ?? "記録の保存に失敗しました。");
        return;
      }

      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // 削除できなくても保存自体は成功しているので無視する
      }

      // 一覧へは遷移せず、この画面のままフォームを空に戻して次の入力に備える
      setVisitDate(defaultVisitDate);
      setDisplayName("");
      setNote("");
      setResult("");
      setCopied(false);
      setDraftAvailable(false);
      setShowSavedToast(true);
    } catch {
      setSaveErrorMessage("通信に失敗しました。電波状況をご確認の上もう一度お試しください。");
    } finally {
      setIsSaving(false);
    }
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enterキーでの送信は既定モード（簡潔）で生成する。
    void handleGenerate("concise");
  }

  return (
    <form onSubmit={handleFormSubmit} className="flex flex-col gap-6">
      {showSavedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 top-4 z-50 mx-auto w-fit rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900"
        >
          ✅ 保存しました
        </div>
      )}

      {draftAvailable && !hasDraftableContent && (
        <button
          type="button"
          onClick={handleRestoreDraft}
          className="self-start text-sm font-medium text-teal-700 underline-offset-2 hover:underline dark:text-teal-400"
        >
          前回の下書きを復元
        </button>
      )}

      <NoRealNames />

      <div className="flex flex-col gap-2">
        <label htmlFor="visit-date" className={LABEL_CLASS}>
          訪問日
        </label>
        <input
          id="visit-date"
          name="visit_date"
          type="date"
          required
          disabled={isGenerating}
          value={visitDate}
          onChange={(event) => setVisitDate(event.target.value)}
          className={FIELD_CLASS}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="display-name" className={LABEL_CLASS}>
          利用者表示名
        </label>
        <input
          id="display-name"
          name="display_name"
          type="text"
          required
          autoComplete="off"
          placeholder="A様"
          disabled={isGenerating}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          className={FIELD_CLASS}
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          病院名も入れず、イニシャル等で入力してください。名前などはAIへの送信時に自動で伏せ字にしますが、すべてを拾えるとは限りません。
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="note" className={LABEL_CLASS}>
          訪問メモ
        </label>
        <textarea
          id="note"
          name="note"
          required
          rows={16}
          placeholder="訪問時の様子、本人・家族の発言、気づいたことなどを自由に入力してください。"
          disabled={isGenerating}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={`${FIELD_CLASS} min-h-[55vh] resize-y leading-relaxed sm:min-h-[24rem]`}
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          家族は「長女」「夫」など続柄で、他事業所の方は「デイの担当者」など役割で書くと安全です。
        </p>
      </div>

      {cannedPhrases.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className={LABEL_CLASS}>
            定型文を追加（チェックすると生成結果の末尾に追加されます）
          </p>
          <ul className="flex flex-col gap-1.5 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
            {cannedPhrases.map((phrase) => (
              <li key={phrase.id}>
                <label className="flex items-start gap-2.5 py-1 text-sm text-zinc-700 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={checkedPhraseIds.has(phrase.id)}
                    onChange={(event) => {
                      setCheckedPhraseIds((current) => {
                        const next = new Set(current);
                        if (event.target.checked) {
                          next.add(phrase.id);
                        } else {
                          next.delete(phrase.id);
                        }
                        return next;
                      });
                    }}
                    className="mt-0.5 size-5 shrink-0"
                  />
                  <span className="whitespace-pre-wrap">{phrase.body}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {errorMessage !== "" && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {errorMessage}
        </p>
      )}

      {nameCheck !== null && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="name-check-title"
            className="flex max-h-[85vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900"
          >
            <div className="flex flex-col gap-1">
              <h2 id="name-check-title" className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                次の言葉は人の名前ですか？
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                まだAIには送っていません。名前なら、記号に置き換えてから送ります。
              </p>
            </div>

            <ul className="flex flex-col gap-3">
              {nameCheck.candidates.map((word) => {
                const choice = nameCheck.choices[word];
                return (
                  <li
                    key={word}
                    className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700"
                  >
                    <p className="text-base font-semibold text-zinc-900 dark:text-zinc-50">「{word}」</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => chooseName(word, "mask")}
                        aria-pressed={choice === "mask"}
                        className={`flex-1 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                          choice === "mask"
                            ? "border-teal-700 bg-teal-700 text-white"
                            : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        }`}
                      >
                        名前なので伏せる
                      </button>
                      <button
                        type="button"
                        onClick={() => chooseName(word, "allow")}
                        aria-pressed={choice === "allow"}
                        className={`flex-1 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                          choice === "allow"
                            ? "border-zinc-700 bg-zinc-700 text-white dark:border-zinc-300 dark:bg-zinc-300 dark:text-zinc-900"
                            : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        }`}
                      >
                        名前ではない
                      </button>
                    </div>
                    {choice === "mask" && (
                      <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={nameCheck.register.has(word)}
                          onChange={(event) => toggleRegister(word, event.target.checked)}
                          className="size-5 shrink-0"
                        />
                        辞書にも登録して、次から自動で伏せる
                      </label>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNameCheck(null)}
                disabled={isConfirmingNames}
                className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                メモを直す
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmNames()}
                disabled={!allNamesAnswered || isConfirmingNames}
                className="flex-1 rounded-xl bg-teal-700 px-3 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600"
              >
                {isConfirmingNames ? "送信中..." : "この内容で作成"}
              </button>
            </div>
          </div>
        </div>
      )}

      {(result !== "" || isGenerating) && (
        <section ref={resultRef} className="flex flex-col gap-3 scroll-mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              第5表（居宅介護支援経過）
            </h2>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={isGenerating || isSaving || result === ""}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {isSaving ? "保存中..." : "💾 保存"}
              </button>
              <button
                type="button"
                onClick={handleCopy}
                disabled={isGenerating || result === ""}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  copied
                    ? "border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950 dark:text-teal-300"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                }`}
              >
                {copied ? "☑ コピーしました" : "📋 コピー"}
              </button>
            </div>
          </div>

          {saveErrorMessage !== "" && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
            >
              {saveErrorMessage}
            </p>
          )}

          <div
            aria-live="polite"
            aria-busy={isGenerating}
            className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
          >
            {result === "" ? (
              <p className="text-base text-zinc-500 dark:text-zinc-400">
                🤖 考えをまとめています...
              </p>
            ) : (
              <p className="text-base leading-relaxed whitespace-pre-wrap text-zinc-900 dark:text-zinc-100">
                {result}
                {isGenerating && (
                  <span
                    aria-hidden="true"
                    className="ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[0.2em] animate-pulse bg-teal-600 dark:bg-teal-400"
                  />
                )}
              </p>
            )}
          </div>
          {!isGenerating && result !== "" && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              AIが生成した下書きです。記録として使う前に必ず内容をご確認ください。
            </p>
          )}
        </section>
      )}

      {/* メモ欄が長いので、ボタンは常に親指の届く画面下端に留めておく */}
      <div className="sticky bottom-0 -mx-4 -mb-6 flex gap-2 border-t border-zinc-200 bg-zinc-50/80 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur dark:border-zinc-800 dark:bg-black/80">
        <button
          type="submit"
          disabled={!canSubmit}
          aria-busy={isGenerating}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 py-5 text-base font-bold text-white shadow-lg shadow-teal-700/20 transition-all hover:bg-teal-800 active:scale-[0.99] active:bg-teal-900 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 disabled:shadow-none dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600"
        >
          {isGenerating && mode === "concise" ? (
            <>
              <span
                aria-hidden="true"
                className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
              />
              作成中...
            </>
          ) : (
            "⚡ 簡潔"
          )}
        </button>
        <button
          type="button"
          onClick={() => void handleGenerate("detailed")}
          disabled={!canSubmit}
          aria-busy={isGenerating}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-teal-700 bg-white px-3 py-5 text-base font-bold text-teal-700 shadow-sm transition-all hover:bg-teal-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:border-zinc-300 disabled:text-zinc-400 dark:border-teal-500 dark:bg-zinc-950 dark:text-teal-400 dark:hover:bg-zinc-900 dark:disabled:border-zinc-700 dark:disabled:text-zinc-600"
        >
          {isGenerating && mode === "detailed" ? (
            <>
              <span
                aria-hidden="true"
                className="size-5 animate-spin rounded-full border-2 border-teal-700/40 border-t-teal-700 dark:border-teal-400/40 dark:border-t-teal-400"
              />
              作成中...
            </>
          ) : (
            "📄 詳細"
          )}
        </button>
      </div>
    </form>
  );
}
