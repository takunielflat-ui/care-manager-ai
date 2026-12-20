import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { EMAIL_HEADER, getFeatures } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "../../../_components/app-header";
import WaitForAccess from "../_components/wait-for-access";

export const metadata: Metadata = {
  title: "ご購入ありがとうございます | Care Manager AI",
};

export const dynamic = "force-dynamic";

/** アセスメント機能の決済のあとに戻ってくるページ。権限が付いたら「使い始める」を出す */
export default async function AssessmentThanksPage() {
  const userEmail = (await headers()).get(EMAIL_HEADER);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const ready = user ? (await getFeatures(supabase, user)).has("assessment") : false;

  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <AppHeader title="ご購入ありがとうございます" userEmail={userEmail} />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-6 text-base leading-relaxed text-zinc-700 dark:text-zinc-300">
        {ready ? (
          <>
            <p>アセスメント機能のご購入が完了しました。すぐにご利用いただけます。</p>
            <Link
              href="/assessment"
              className="self-start rounded-lg bg-teal-700 px-4 py-3 font-bold text-white hover:bg-teal-800"
            >
              アセスメントを使い始める
            </Link>
          </>
        ) : (
          <WaitForAccess />
        )}
      </main>
    </div>
  );
}
