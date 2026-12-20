import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { EMAIL_HEADER } from "@/lib/access";
import { priceLabel, TRIAL_DAYS } from "@/lib/billing/plans";
import { billingEnabled } from "@/lib/billing/stripe";
import { DAILY_GENERATION_LIMIT, MONTHLY_GENERATION_LIMIT } from "@/lib/generation-limit";
import { logError } from "@/lib/log";
import { CONTACT_EMAIL } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "../../_components/app-header";
import NoRealNames from "../../_components/no-real-names";
import PlanSection from "../../_components/plan-section";
import StartTrial from "./_components/start-trial";

export const metadata: Metadata = {
  title: "経過記録プランのご案内 | Care Manager AI",
};

export const dynamic = "force-dynamic";

/**
 * 経過記録の権限がない人への、経過記録プランの案内と申し込み。
 * 振り分けは proxy.ts が行う（経過記録の権限がある人がここを開くと、トップへ戻される）。
 */
export default async function FifthSheetGuidePage() {
  const userEmail = (await headers()).get(EMAIL_HEADER);
  const enabled = billingEnabled();

  let trialEligible = true;
  if (enabled) {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("has_used_trial");
    if (error) logError("Failed to check has_used_trial", error);
    trialEligible = data !== true;
  }

  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <AppHeader
        title="経過記録プランのご案内"
        description={<span className="break-all">ログイン中：{userEmail}</span>}
        userEmail={userEmail}
      />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-6 text-base leading-relaxed text-zinc-700 dark:text-zinc-300">
        {/* 以前に申し込んだ人（支払いが止まった・解約した）だけに出る */}
        {enabled && <PlanSection />}

        <p>訪問のメモから、支援経過（第5表）の文章をAIが作ります。</p>
        <ul className="list-disc pl-6">
          <li>料金：{priceLabel("month")}、{priceLabel("half_year")}、または{priceLabel("year")}</li>
          <li>
            {trialEligible
              ? `初めての方は、最初の${TRIAL_DAYS}日間は無料です（お一人様1回限り）。無料期間中に解約すれば、料金はかかりません。`
              : "無料期間は、以前にご利用済みのためありません。"}
          </li>
          <li>文章の作成は、1日{DAILY_GENERATION_LIMIT}回、1か月{MONTHLY_GENERATION_LIMIT}回までです（作り直しも1回に数えます）。</li>
          <li>解約は「設定」画面の「プランの管理」から、いつでもできます。</li>
          <li>AIに送る前に、名前などを記号に置き換えます。作った記録は30日で自動で消えます。</li>
        </ul>

        <NoRealNames />

        {enabled ? (
          <StartTrial trialEligible={trialEligible} />
        ) : (
          <p className="rounded-lg border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
            お申し込みの受付は準備中です。
          </p>
        )}

        <p className="text-[15px]">
          お申し込みの前に、
          <Link href="/legal/terms" className="text-teal-700 underline dark:text-teal-400">
            利用規約
          </Link>
          ・
          <Link href="/legal/tokushoho" className="text-teal-700 underline dark:text-teal-400">
            特定商取引法に基づく表記
          </Link>
          ・
          <Link href="/legal/privacy" className="text-teal-700 underline dark:text-teal-400">
            プライバシーポリシー
          </Link>
          をご確認ください。
        </p>
        <p className="break-all text-[15px]">ご質問は、メール（{CONTACT_EMAIL}）でお問い合わせください。</p>
      </main>
    </div>
  );
}
