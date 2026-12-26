import type { Metadata } from "next";
import Link from "next/link";

import { ASSESSMENT_GUIDE_PATH, FIFTH_SHEET_GUIDE_PATH } from "@/lib/access";
import { ASSESSMENT_PRICE_LABEL } from "@/lib/billing/assessment";
import { priceLabel, TRIAL_DAYS } from "@/lib/billing/plans";
import { assessmentSaleEnabled, billingEnabled } from "@/lib/billing/stripe";
import PublicFooter from "../../_components/public-footer";
import TrackedLink from "../_components/tracked-link";

export const metadata: Metadata = {
  title: "訪問中に、選ぶだけ。アセスメントの文章ができる。 | ケアマネAI",
  description: "スマホでポチポチ選んで、事務所のPCでコピー。あとは介護ソフトに貼るだけ。現場のケアマネが自分用に作ったアセスメント作成ツールです。",
};

const PROBLEMS = [
  "訪問メモを見返しながら、アセスメントを一から書いている",
  "「自立」「見守り」の書き方が、人や日によってばらばら",
  "事務所に戻ってから思い出せず、書く手が止まる",
];

const STEPS = [
  { title: "訪問中に選ぶ", body: "スマホで、移動・食事・排泄などの項目をボタンで選ぶ" },
  { title: "保存する", body: "選んだ内容から、短い文章が自動でできる" },
  { title: "事務所でコピー", body: "PCで一覧から開いて、介護ソフトに貼り付ける" },
];

/** 架空の方の例。src/lib/assessment/build.ts で実際に作った文章（手を加えない）。便通はわざと選んでいない */
const SAMPLE_SECTIONS = [
  {
    title: "移動",
    text: "屋内は伝い歩き（家具・壁）で自立。屋外はシルバーカーで見守り。外出は週に数回。外出時は通所サービスの送迎・家族の送迎。最近、転びそうになることがある。",
  },
  {
    title: "排泄",
    text: "尿意・便意あり。日中・夜間ともトイレ。日中は布の下着を使用。夜間は尿とりパッドを使用。排泄動作は自立。尿失禁がときどきある。夜間のトイレは3回以上。【便通：未確認】トイレは洋式で手すりを使用。",
  },
  {
    title: "入浴",
    text: "通所サービスで週2回入浴。入浴動作は一部介助。浴槽の出入り・洗身（背中・足先）に介助。シャワーチェアを使用。入浴を希望する様子。",
  },
];
const UNCONFIRMED = "【便通：未確認】";

const FEATURES = [
  "基本動作・移動・食事・口腔・排泄・入浴・更衣・服薬・家事・認知の10項目",
  "屋内と屋外で違う補助具も、それぞれ選べる",
  "住宅型有料・サ高住の方にも使える選択肢",
  "家族は「長女」「夫」など続柄で書ける",
  "まだ確認していない項目が一目で分かる",
  "選択肢にないことは備考に書ける",
  "前回の内容を開いて、直して保存できる（上書き保存）",
];

const REASONS = [
  { title: "外部のAIに送りません", body: "選んだ内容から、決まったルールで文章を作ります" },
  { title: "いつでも自分で削除できます", body: "削除したものは、約30日後にサーバーからも消えます" },
  { title: "自分の分しか見られません", body: "ほかの人の入力内容は見えない仕組みです" },
  { title: "利用者名はイニシャルで", body: "氏名を入れなくても使えます" },
];

const PRICE_NOTES = [
  "一度の購入で、ずっと使えます（サービス提供期間中）",
  "選択肢の追加や制度改正への対応も、追加料金なし",
];

const FAQS = [
  { q: "買う前に試せますか？", a: "はい。「移動」と「入浴」の2項目を、登録なしで試せる体験版があります。" },
  { q: "アセスメントに月額料金はかかりますか？", a: "かかりません。買い切りです。" },
  { q: "どの介護ソフトで使えますか？", a: "文章をコピーして貼り付けるので、介護ソフトの種類を問いません。" },
  { q: "パソコンだけでも使えますか？", a: "使えます。スマホとパソコンのどちらでも、同じアカウントで使えます。" },
  { q: "購入後、すぐに使えますか？", a: "はい。お支払いが終わると、そのまま使い始められます。" },
  { q: "返金はできますか？", a: "デジタルサービスのため、購入後の返金はお受けしていません。不具合で使えない場合は全額返金します。" },
  { q: "ログインのメールが届きません。", a: "迷惑メールフォルダもご確認ください。それでも届かない場合は、お問い合わせください。" },
];

const HEADING = "text-lg font-bold text-zinc-900 dark:text-zinc-100";
const CARD = "rounded-lg border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950";

/** 購入ボタン */
function BuyButton() {
  if (!assessmentSaleEnabled()) {
    return <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">ご購入の受付は準備中です。</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <TrackedLink
        event="assessmentBuy"
        href={ASSESSMENT_GUIDE_PATH}
        className="flex min-h-14 items-center justify-center rounded-xl bg-teal-700 px-4 text-lg font-bold text-white hover:bg-teal-800"
      >
        購入する
      </TrackedLink>
      <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
        {ASSESSMENT_PRICE_LABEL}
        <br />
        メールアドレスでログインのあと、ご購入の画面に進みます。お支払いのあと、すぐに使えます。
      </p>
    </div>
  );
}

/** 体験版へのボタン。購入より先に触ってもらうため、ページの上では購入ボタンより目立たせる */
function TryButton() {
  return (
    <div className="flex flex-col gap-2">
      <TrackedLink
        event="assessmentTry"
        href="/lp/assessment/try"
        className="flex min-h-14 items-center justify-center rounded-xl bg-teal-700 px-4 text-lg font-bold text-white hover:bg-teal-800"
      >
        無料で試してみる
      </TrackedLink>
      <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">登録なし・メールアドレスも不要です</p>
    </div>
  );
}

/** 見本の文章。未確認の部分だけ色を変えて見せる */
function SampleText({ text }: { text: string }) {
  const [before, after] = text.split(UNCONFIRMED);
  if (after === undefined) return <p className="mt-1">{text}</p>;
  return (
    <p className="mt-1">
      {before}
      <mark className="rounded bg-amber-100 px-0.5 text-amber-900 dark:bg-amber-900 dark:text-amber-100">{UNCONFIRMED}</mark>
      {after}
    </p>
  );
}

/** アセスメント機能の紹介ページ。ログインなしで見られる（proxy.ts） */
export default function AssessmentLandingPage() {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <header className="border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between">
          <span className="font-bold text-teal-700 dark:text-teal-400">ケアマネAI</span>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-lg border border-teal-700 px-4 font-bold text-teal-700 dark:border-teal-500 dark:text-teal-400"
          >
            ログイン
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-10 px-4 py-8 text-base leading-relaxed text-zinc-700 dark:text-zinc-300">
        <section className="flex flex-col gap-3">
          <h1 className="text-2xl leading-snug font-bold text-zinc-900 dark:text-zinc-100">
            訪問中に、選ぶだけ。
            <br />
            アセスメントの文章ができる。
          </h1>
          <p>スマホでポチポチ選んで、事務所のPCでコピー。あとは介護ソフトに貼るだけ。</p>
          <TryButton />
          <p className="text-center">
            <Link href="#price" className="text-teal-700 underline underline-offset-2 dark:text-teal-400">
              {ASSESSMENT_PRICE_LABEL}・購入はこちら
            </Link>
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>こんなことありませんか？</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            {PROBLEMS.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>選ぶと、こんな文章になります</h2>
          <div className="flex flex-col gap-3 rounded-lg border-2 border-teal-700 bg-white px-4 py-3 dark:border-teal-500 dark:bg-zinc-950">
            {SAMPLE_SECTIONS.map((section) => (
              <div key={section.title}>
                <p className="font-bold text-teal-700 dark:text-teal-400">【{section.title}】</p>
                <SampleText text={section.text} />
              </div>
            ))}
          </div>
          <p>
            まだ聞いていない項目は、<span className="font-bold">{UNCONFIRMED}</span>
            のように残ります。推測で埋めないので、次の訪問で何を聞けばいいかが分かります。
          </p>
          <p className="text-sm">架空の方の例です。文章は、このアプリで実際に作ったものです（10項目のうち3項目）。</p>
          <TryButton />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>使い方は3ステップ</h2>
          <ol className="flex flex-col gap-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className={CARD}>
                <p className="font-bold text-teal-700 dark:text-teal-400">
                  {index + 1}. {step.title}
                </p>
                <p className="mt-1">{step.body}</p>
              </li>
            ))}
          </ol>
          {/* デモ動画（public/lp/ に置く。/lp 配下はログインなしで見られる） */}
          <video
            src="/lp/assessment-demo.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="アセスメントの項目を選ぶと文章ができ、コピーするまでの操作の様子"
            className="mx-auto w-full max-w-xs rounded-lg border border-zinc-200 dark:border-zinc-800"
          />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>できること</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            {FEATURES.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>安心して使える理由</h2>
          <ul className="flex flex-col gap-3">
            {REASONS.map((reason) => (
              <li key={reason.title} className={CARD}>
                <p className="font-bold text-zinc-900 dark:text-zinc-100">{reason.title}</p>
                <p className="mt-1">{reason.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>自分が楽したくて作りました</h2>
          <p>作ったのは、現場で働くケアマネです。「書く時間を減らしたい」と思って作りました。使う人の声を聞いて、選択肢を増やしていきます。</p>
        </section>

        <section id="price" className="flex scroll-mt-4 flex-col gap-3">
          <h2 className={HEADING}>料金</h2>
          <div className="flex flex-col gap-3 rounded-lg border-2 border-teal-700 bg-white px-4 py-4 dark:border-teal-500 dark:bg-zinc-950">
            <p className="text-xl font-bold text-zinc-900 dark:text-zinc-100">{ASSESSMENT_PRICE_LABEL}</p>
            <ul className="flex list-disc flex-col gap-1.5 pl-5">
              {PRICE_NOTES.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <BuyButton />
          </div>
        </section>

        {billingEnabled() && (
          <section id="keikakiroku" className="flex scroll-mt-4 flex-col gap-3">
            <h2 className={HEADING}>経過記録プラン（AIで支援経過を作成）</h2>
            <div className="flex flex-col gap-3 rounded-lg border border-zinc-300 bg-white px-4 py-4 dark:border-zinc-700 dark:bg-zinc-950">
              <p>訪問のメモから、支援経過（第5表）の文章をAIが作ります。</p>
              <p className="font-bold text-zinc-900 dark:text-zinc-100">
                {priceLabel("month")}／{priceLabel("half_year")}／{priceLabel("year")}
              </p>
              <p>初めての方は、最初の{TRIAL_DAYS}日間は無料です（お一人様1回限り）。</p>
              <TrackedLink
                event="recordsTrial"
                href={FIFTH_SHEET_GUIDE_PATH}
                className="flex min-h-14 items-center justify-center rounded-xl border-2 border-teal-700 px-4 text-lg font-bold text-teal-700 dark:text-teal-400"
              >
                {TRIAL_DAYS}日間無料で試す
              </TrackedLink>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">ログインのあと、お申し込みの画面に進みます。</p>
              <Link href="/lp/keikakiroku" className="text-center text-teal-700 underline underline-offset-2 dark:text-teal-400">
                使い方の動画と、文章の例を見る
              </Link>
            </div>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>よくある質問（アセスメント）</h2>
          <dl className="flex flex-col gap-3">
            {FAQS.map((faq) => (
              <div key={faq.q} className={CARD}>
                <dt className="font-bold text-zinc-900 dark:text-zinc-100">Q. {faq.q}</dt>
                <dd className="mt-1">A. {faq.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
