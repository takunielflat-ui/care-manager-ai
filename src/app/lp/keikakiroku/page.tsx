import type { Metadata } from "next";
import Link from "next/link";

import { FIFTH_SHEET_GUIDE_PATH } from "@/lib/access";
import { PLANS, priceLabel, TRIAL_DAYS, type PlanInterval } from "@/lib/billing/plans";
import { billingEnabled } from "@/lib/billing/stripe";
import { DAILY_GENERATION_LIMIT, MONTHLY_GENERATION_LIMIT } from "@/lib/generation-limit";
import PublicFooter from "../../_components/public-footer";
import TrackedLink from "../_components/tracked-link";

const TITLE = "訪問のあと、スマホに話すだけ。支援経過の文章ができる。 | ケアマネAI";
const DESCRIPTION = `話し言葉のメモを、AIが支援経過（第5表）の文章に整えます。初めての方は${TRIAL_DAYS}日間無料です。`;

// SNSに貼ったときのカード画像は、同じフォルダの opengraph-image.png
export const metadata: Metadata = {
  metadataBase: new URL("https://caremane-ai.com"),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/lp/keikakiroku" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/lp/keikakiroku", siteName: "ケアマネAI", locale: "ja_JP", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const PROBLEMS = [
  "事務所に戻るころには、1件目の話があやしい",
  "メモはあるのに、文章にするところで手が止まる",
  "支援経過がたまって、月末にまとめて書いている",
];

const STEPS = [
  { title: "話す", body: "訪問のあと、車を停めてスマホに話す。キーボードのマイク（音声入力）を使います。文字で打ってもOK" },
  { title: "ボタンを押す", body: "「簡潔」か「詳細」を選ぶと、AIが第5表の文章に整える" },
  { title: "確認してコピー", body: "内容を確認して、介護ソフトに貼り付ける" },
];

/** 使い方動画と同じ見本。SAMPLE_RESULT はアプリで実際に作った文章（手を加えない） */
const SAMPLE_MEMO = [
  "えーっと、定期訪問ね。居間でテレビ見てて、うん、元気そうだった",
  "デイは週2回行けてて、お風呂が気持ちいいって言ってたな",
  "あ、そうそう、最近夜トイレで2、3回起きるみたいで、先週廊下でふらっとして手すりつかまったって。転んではないって言ってた",
  "で、夜中のトイレがちょっと怖いんだって",
  "長女さんもいて、夜は見れないから心配だって。仕事で帰りが7時過ぎるとか",
  "ポータブルどうですかって聞いたら、いや、まだ自分で歩いて行きたいって",
  "えっと、あとは福祉用具の人に廊下の手すりと足元灯の相談しなきゃ。デイにも様子聞いとく",
];
const SAMPLE_RESULT =
  "定期訪問。居間でテレビを視聴しており、表情は穏やかであった。デイサービスは週2回利用できており、入浴について「気持ちいい」と話す。一方、最近は夜間トイレで2、3回起きることがあり、先週は廊下でふらついて手すりをつかんだとのこと。本人は「転んではない」と話すが、「夜中のトイレがちょっと怖い」との発言があった。同席した長女より「夜は見れないから心配」「仕事で帰りが7時過ぎる」との発言あり。ポータブルトイレの利用について確認したところ、本人は「まだ自分で歩いて行きたい」と希望された。夜間の転倒リスクが懸念されるため、福祉用具事業所へ廊下の手すりと足元灯の設置について相談するとともに、デイサービスへ日中の様子を確認する予定である。";

const FEATURES = [
  "「簡潔」は200〜350字くらい。いつもの訪問に",
  "「詳細」は内容・アセスメント・対応の3項目。状態の変化や、サービスの変更があったときに",
  "保存した文章は、あとから直せる",
  "「コピー済み」の印で、介護ソフトへの貼り忘れを防げる",
  "書きかけのメモは自動で一時保存",
];

const REASONS = [
  { title: "名前などは、記号に置き換えてから送ります", body: "人名・病院名・地名などを置き換えてからAIに送ります。名前らしい言葉が残っていれば、送る前に確認画面が出ます" },
  { title: "AIの学習には使われません", body: "文章の作成には、Anthropic社のAIを使っています" },
  { title: "作った記録は30日で自動で消えます", body: "ため込まない仕組みです。介護ソフトへの貼り付けは、お早めにお願いします" },
];

const PLAN_NOTES: Record<PlanInterval, string | null> = {
  month: null,
  half_year: "1か月あたり1,900円",
  year: "11か月分の料金で12か月",
};

const FAQS = [
  { q: "無料期間だけでやめられますか？", a: "やめられます。無料期間中に解約すれば、料金はかかりません。解約しない場合は、無料期間のあと自動で有料になります。終わる7日前にメールでお知らせします。" },
  { q: "無料でも、カードの登録は必要ですか？", a: "必要です。お申し込みのときに登録していただきます。" },
  { q: "解約はどこからできますか？", a: "「設定」画面の「プランの管理」から、いつでもできます。解約後も、お支払い済みの期間の終わりまで使えます。返金や日割りはありません。" },
  { q: "申し込んだら、すぐに使えますか？", a: "はい。お申し込みが終わると、そのまま使い始められます。" },
  { q: "何回でも使えますか？", a: `文章の作成は、1日${DAILY_GENERATION_LIMIT}回、1か月${MONTHLY_GENERATION_LIMIT}回までです。作り直しも1回に数えます。` },
  { q: "どの介護ソフトで使えますか？", a: "文章をコピーして貼り付けるので、介護ソフトの種類を問いません。" },
  { q: "できた文章は、そのまま使えますか？", a: "AIが作る下書きです。間違いが入ることもあるので、必ずご自身で確認してからお使いください。" },
  { q: "アセスメント機能も使えますか？", a: "アセスメント機能は別の商品（買い切り）です。このプランには含まれません。" },
];

const HEADING = "text-lg font-bold text-zinc-900 dark:text-zinc-100";
const CARD = "rounded-lg border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950";
const LINK = "text-teal-700 underline underline-offset-2 dark:text-teal-400";

function ApplyButton() {
  if (!billingEnabled()) return <p className={CARD}>お申し込みの受付は準備中です。</p>;
  return (
    <div className="flex flex-col gap-2">
      <TrackedLink
        event="recordsTrial"
        href={FIFTH_SHEET_GUIDE_PATH}
        className="flex min-h-14 items-center justify-center rounded-xl bg-teal-700 px-4 text-lg font-bold text-white hover:bg-teal-800"
      >
        {TRIAL_DAYS}日間無料で試す
      </TrackedLink>
      <p className="text-center text-sm">
        初めての方が対象です。
        <br />
        その後は{priceLabel("month")}・自動更新
      </p>
    </div>
  );
}

/** 経過記録プランの紹介ページ。ログインなしで見られる（proxy.ts） */
export default function FifthSheetLandingPage() {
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
        <section className="flex flex-col gap-4">
          <h1 className="text-2xl leading-snug font-bold text-zinc-900 dark:text-zinc-100">
            訪問のあと、スマホに話すだけ。
            <br />
            支援経過の文章ができる。
          </h1>
          <p>話し言葉のメモを、AIが支援経過（第5表）の文章に整えます。</p>
          <ApplyButton />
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
          <h2 className={HEADING}>話したメモが、こうなります</h2>
          <div className={CARD}>
            <p className="font-bold text-zinc-900 dark:text-zinc-100">話したメモ</p>
            <div className="mt-1 flex flex-col gap-1">
              {SAMPLE_MEMO.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          </div>
          <p aria-hidden="true" className="text-center text-xl text-teal-700 dark:text-teal-400">
            ▼
          </p>
          <div className="rounded-lg border-2 border-teal-700 bg-white px-4 py-3 dark:border-teal-500 dark:bg-zinc-950">
            <p className="font-bold text-teal-700 dark:text-teal-400">AIが作った文章（簡潔）</p>
            <p className="mt-1">{SAMPLE_RESULT}</p>
          </div>
          <p className="text-sm">架空の方の例です。文章は、このアプリで実際に作ったものです。</p>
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
          {/* 使い方動画（音声なし・字幕つき）。押すまで読み込まない */}
          <video
            src="/lp/keikakiroku-demo.mp4"
            poster="/lp/keikakiroku-demo.jpg"
            controls
            muted
            playsInline
            preload="none"
            width={720}
            height={1280}
            aria-label="訪問のメモを話して、AIが文章にし、コピーするまでの操作の様子"
            className="mx-auto h-auto w-full max-w-xs rounded-lg border border-zinc-200 dark:border-zinc-800"
          />
          <p className="text-center text-sm">使い方の動画（約1分・音は出ません）</p>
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
          <h2 className={HEADING}>個人情報について</h2>
          <ul className="flex flex-col gap-3">
            {REASONS.map((reason) => (
              <li key={reason.title} className={CARD}>
                <p className="font-bold text-zinc-900 dark:text-zinc-100">{reason.title}</p>
                <p className="mt-1">{reason.body}</p>
              </li>
            ))}
          </ul>
          <p>
            すべての名前を自動で見つけられるわけではありません。実名は入れずに、利用者は「A様」、ご家族は「長女」のように入力してください。くわしくは
            <Link href="/legal/privacy" className={LINK}>
              プライバシーポリシー
            </Link>
            をご覧ください。
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>自分が楽したくて作りました</h2>
          <p>作ったのは、現場で働くケアマネです。使う人の声を聞きながら、直していきます。</p>
        </section>

        <section id="price" className="flex scroll-mt-4 flex-col gap-3">
          <h2 className={HEADING}>料金</h2>
          <div className="flex flex-col gap-3 rounded-lg border-2 border-teal-700 bg-white px-4 py-4 dark:border-teal-500 dark:bg-zinc-950">
            <p className="text-xl font-bold text-zinc-900 dark:text-zinc-100">初めての方は、{TRIAL_DAYS}日間無料</p>
            <ul className="flex flex-col gap-1.5">
              {(Object.keys(PLANS) as PlanInterval[]).map((key) => (
                <li key={key}>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">{priceLabel(key)}</span>
                  {PLAN_NOTES[key] && <span className="ml-2 text-sm text-teal-700 dark:text-teal-400">{PLAN_NOTES[key]}</span>}
                </li>
              ))}
            </ul>
            <p className="text-sm">
              無料期間はお一人様1回限りです。無料期間のあとは、解約されるまで自動で更新されます。無料期間中に解約すれば、料金はかかりません。
            </p>
            <ApplyButton />
            <p className="text-sm">
              メールアドレスでログインのあと、お申し込みの画面に進みます。
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className={HEADING}>よくある質問</h2>
          <dl className="flex flex-col gap-3">
            {FAQS.map((faq) => (
              <div key={faq.q} className={CARD}>
                <dt className="font-bold text-zinc-900 dark:text-zinc-100">Q. {faq.q}</dt>
                <dd className="mt-1">A. {faq.a}</dd>
              </div>
            ))}
          </dl>
          <p>
            <Link href="/lp/assessment" className={LINK}>
              アセスメント機能の紹介はこちら
            </Link>
          </p>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
