import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { EMAIL_HEADER, getFeatures } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "../../_components/app-header";
import WaitForAccess from "./_components/wait-for-access";

export const metadata: Metadata = {
  title: "お申し込みありがとうございます | Care Manager AI",
};

export const dynamic = "force-dynamic";

/** 経過記録プランの決済のあとに戻ってくるページ。権限が付いたら「使い始める」を出す */
export default async function BillingThanksPage() {
  const userEmail = (await headers()).get(EMAIL_HEADER);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const ready = user ? (await getFeatures(supabase, user)).has("fifth_sheet") : false;

  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <AppHeader title="お申し込みありがとうございます" userEmail={userEmail} />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-6 text-base leading-relaxed text-zinc-700 dark:text-zinc-300">
        {ready ? (
          <>
            <p>経過記録プランのお申し込みが完了しました。すぐにご利用いただけます。</p>
            <Link
              href="/"
              className="self-start rounded-lg bg-teal-700 px-4 py-3 font-bold text-white hover:bg-teal-800"
            >
              経過記録を使い始める
            </Link>
            <p className="text-[15px]">
              プランの確認・解約・カードの変更は、「設定」画面の「プランの管理」からできます。
            </p>
          </>
        ) : (
          <WaitForAccess />
        )}
      </main>
    </div>
  );
}
