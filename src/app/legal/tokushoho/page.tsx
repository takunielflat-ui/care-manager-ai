import type { Metadata } from "next";

import { CONTACT_EMAIL } from "@/lib/sales";

export const metadata: Metadata = {
  title: "特定商取引法に基づく表記 | ケアマネAI",
};

/** ★経過記録プランの公開日に合わせて「◯」を実際の日付にする（③-B は④と同時に公開） */
const REVISED = "2026年12月◯日 改定";

const ON_REQUEST = "請求があった場合には遅滞なく開示いたします";

const ROWS: { label: string; value: string }[] = [
  { label: "販売事業者", value: ON_REQUEST },
  { label: "運営統括責任者", value: ON_REQUEST },
  { label: "所在地", value: "東京都港区北青山1-3-3　三橋ビル　3階" },
  { label: "電話番号", value: ON_REQUEST },
  { label: "メールアドレス", value: CONTACT_EMAIL },
  {
    label: "販売価格",
    value: "アセスメント機能：1,980円（税込・買い切り）／経過記録プラン：月額1,980円（税込）、6か月11,400円（税込）、年額21,780円（税込）",
  },
  {
    label: "無料期間",
    value:
      "経過記録プランは、初回お申し込みから30日間無料です（お一人様1回限り）。無料期間が終わると、自動で有料（月額1,980円、6か月11,400円、年額21,780円のうち、お申し込みのプラン）に切り替わります。無料期間中に解約すれば、料金はかかりません。終了の7日前にメールでお知らせします",
  },
  { label: "商品代金以外の必要料金", value: "インターネット接続料金、通信料金はお客様のご負担となります" },
  { label: "お支払い方法", value: "クレジットカード（決済代行：Stripe）" },
  {
    label: "お支払い時期",
    value:
      "買い切り：ご購入手続きの完了時。月額・6か月・年額プラン：無料期間の終了日に初回分を課金し、以後は毎月（6か月プランは6か月ごと、年額は毎年）同じ日に自動で課金されます",
  },
  {
    label: "商品の提供時期",
    value:
      "経過記録プラン：決済完了後、すぐにご利用いただけます。アセスメント機能：決済完了後、24時間以内にご利用いただけるようにいたします（初回ログインが必要です）",
  },
  { label: "契約期間・自動更新", value: "月額・6か月・年額プランは、解約のお手続きをされるまで自動で更新されます" },
  {
    label: "解約方法",
    value:
      "本サービスの「設定」画面の「プランの管理」から、いつでも解約できます。次回の更新日の前日までに解約すると、次回以降の課金は発生しません",
  },
  {
    label: "返品・キャンセル",
    value:
      "デジタルサービスの性質上、お支払い済みの料金は返金いたしません（日割りでの返金もありません）。月額・6か月・年額プランは、解約後も、お支払い済みの期間の終わりまでご利用いただけます。当方の不具合によりご利用いただけない場合は、全額を返金いたします",
  },
  { label: "動作環境", value: "最新版の Google Chrome、Safari、Microsoft Edge（スマートフォン・パソコン）" },
];

export default function TokushohoPage() {
  return (
    <>
      <h1>特定商取引法に基づく表記</h1>
      <dl className="flex flex-col divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {ROWS.map((row) => (
          <div key={row.label} className="py-3">
            <dt className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{row.label}</dt>
            <dd className="mt-1 break-words">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8">{REVISED}</p>
    </>
  );
}
