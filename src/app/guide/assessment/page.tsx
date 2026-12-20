import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { EMAIL_HEADER } from "@/lib/access";
import { ASSESSMENT_PRICE_LABEL } from "@/lib/billing/assessment";
import { assessmentSaleEnabled } from "@/lib/billing/stripe";
import { CONTACT_EMAIL } from "@/lib/sales";
import AppHeader from "../../_components/app-header";
import NoRealNames from "../../_components/no-real-names";
import BuyAssessment from "./_components/buy-assessment";

export const metadata: Metadata = {
  title: "アセスメント機能のご案内 | Care Manager AI",
};

export const dynamic = "force-dynamic";

const LINK = "text-teal-700 underline dark:text-teal-400";

/**
 * アセスメントの権限がない人への案内と購入。
 * 振り分けは proxy.ts が行う（アセスメントの権限がある人がここを開くと、アセスメント一覧へ戻される）。
 */
export default async function AssessmentGuidePage() {
  const userEmail = (await headers()).get(EMAIL_HEADER);

  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <AppHeader
        title="アセスメント機能のご案内"
        description={<span className="break-all">ログイン中：{userEmail}</span>}
        userEmail={userEmail}
      />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-6 text-base leading-relaxed text-zinc-700 dark:text-zinc-300">
        <p>
          選択肢を選ぶだけで、アセスメントの文章ができあがります。AI は使わず、介護ソフトの欄ごとにコピーして貼り付けられます。
        </p>
        <ul className="list-disc pl-6">
          <li>料金：{ASSESSMENT_PRICE_LABEL}。月額料金はありません。</li>
          <li>お支払いのあと、すぐに使えます。</li>
          <li>ご購入後の返金はお受けしていません。不具合で使えない場合は全額返金します。</li>
        </ul>
        <Link href="/lp/assessment" className={`self-start ${LINK}`}>
          詳しい内容を見る
        </Link>

        <NoRealNames />

        {assessmentSaleEnabled() ? (
          <BuyAssessment />
        ) : (
          <p className="rounded-lg border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
            ご購入の受付は準備中です。
          </p>
        )}

        <p className="text-[15px]">
          ご購入の前に、
          <Link href="/legal/terms" className={LINK}>
            利用規約
          </Link>
          ・
          <Link href="/legal/tokushoho" className={LINK}>
            特定商取引法に基づく表記
          </Link>
          ・
          <Link href="/legal/privacy" className={LINK}>
            プライバシーポリシー
          </Link>
          をご確認ください。
        </p>
        <p className="break-all text-[15px]">
          ご購入済みなのにこの画面が出る方・ご質問のある方は、メール（{CONTACT_EMAIL}）でお知らせください。もう一度購入する必要はありません。
        </p>
      </main>
    </div>
  );
}
