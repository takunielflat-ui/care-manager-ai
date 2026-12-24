/** 「実名を入れないで」の念押し。利用者の情報を入力する画面と、申し込み前の案内に出す */
export default function NoRealNames({
  exceptPrintName = false,
}: {
  /** 保存されない「印刷用の氏名」の欄がある画面（アセスメント）で、その欄は除くと書き添える */
  exceptPrintName?: boolean;
}) {
  return (
    <div
      role="note"
      className="rounded-lg border-2 border-amber-500 bg-amber-50 px-4 py-3 text-base leading-relaxed text-amber-950 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-100"
    >
      <p className="font-bold">⚠️ 利用者・ご家族の実名は、絶対に入力しないでください{exceptPrintName && "（印刷用の氏名の欄は除きます）"}</p>
      <p className="mt-1 text-[15px]">
        住所や電話番号など、個人が特定できる情報も入れないでください。利用者は「A様」などのイニシャル、ご家族は「長女」などの続柄で入力してください。入力する内容は、ご自身の責任で確認をお願いします。
      </p>
    </div>
  );
}
