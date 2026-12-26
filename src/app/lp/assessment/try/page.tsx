import type { Metadata } from "next";
import Link from "next/link";

import { ASSESSMENT_GUIDE_PATH } from "@/lib/access";
import { ASSESSMENT_PRICE_LABEL } from "@/lib/billing/assessment";
import { assessmentSaleEnabled } from "@/lib/billing/stripe";
import PublicFooter from "../../../_components/public-footer";
import TrackedLink from "../../_components/tracked-link";
import TryForm from "./_components/try-form";

const TITLE = "選ぶだけでアセスメントの文章ができる・無料体験版 | ケアマネAI";
const DESCRIPTION = "「移動」と「入浴」の2項目を、登録なしで試せます。選んだ内容は送信も保存もしません。";

export const metadata: Metadata = {
  metadataBase: new URL("https://caremane-ai.com"),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/lp/assessment/try" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/lp/assessment/try", siteName: "ケアマネAI", locale: "ja_JP", type: "website" },
};

const LINK = "text-teal-700 underline underline-offset-2 dark:text-teal-400";

/** アセスメントの体験版。ログインなしで使える（proxy.ts の /lp 配下） */
export default function AssessmentTryPage() {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <header className="border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between">
          <span className="font-bold text-teal-700 dark:text-teal-400">ケアマネAI</span>
          <Link href="/lp/assessment" className={`inline-flex min-h-11 items-center ${LINK}`}>
            紹介ページへ
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6 text-base leading-relaxed text-zinc-700 dark:text-zinc-300">
        <section className="flex flex-col gap-2">
          <h1 className="text-2xl leading-snug font-bold text-zinc-900 dark:text-zinc-100">
            ポチポチ選ぶと、
            <br />
            文章ができます（体験版）
          </h1>
          <p>最近訪問した方を思い浮かべて、選んでみてください。画面の下に文章が出ます。</p>
          <p className="text-sm">選んだ内容は、送信も保存もしません。</p>
        </section>

        <TryForm />

        <section className="flex flex-col gap-3 rounded-lg border-2 border-teal-700 bg-white px-4 py-4 dark:border-teal-500 dark:bg-zinc-950">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">製品版でできること</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>食事・排泄・服薬・認知なども入れて、全部で10項目</li>
            <li>保存して、事務所のPCで開いてコピー</li>
            <li>「長女」「夫」などの続柄や、備考も書ける</li>
            <li>印刷もできる</li>
          </ul>
          {assessmentSaleEnabled() ? (
            <>
              <TrackedLink
                event="assessmentTryBuy"
                href={ASSESSMENT_GUIDE_PATH}
                className="flex min-h-14 items-center justify-center rounded-xl bg-teal-700 px-4 text-lg font-bold text-white hover:bg-teal-800"
              >
                購入する
              </TrackedLink>
              <p className="text-center text-sm">
                {ASSESSMENT_PRICE_LABEL}
                <br />
                メールアドレスでログインのあと、ご購入の画面に進みます。
              </p>
            </>
          ) : (
            <p className="text-center text-sm">ご購入の受付は準備中です。</p>
          )}
          <Link href="/lp/assessment" className={`text-center ${LINK}`}>
            くわしい紹介を見る
          </Link>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
