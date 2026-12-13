"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { clearLocalDrafts } from "@/lib/drafts";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton({ className = "text-sm" }: { className?: string }) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    // 書きかけのメモ（利用者表示名を含む）を、ログアウトの成否にかかわらず先に消す
    clearLocalDrafts();

    const supabase = createClient();
    await supabase.auth.signOut();
    // ログアウト処理の間に、入力直後の自動保存（0.5秒後）が走っていても残らないようにもう一度消す
    clearLocalDrafts();

    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      // 入力中の画面（アセスメント）が「画面を離れます」の確認を出すための目印
      data-leaves-page
      disabled={isLoggingOut}
      className={`shrink-0 ${className} font-medium text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-400 dark:hover:text-zinc-100`}
    >
      {isLoggingOut ? "ログアウト中..." : "ログアウト"}
    </button>
  );
}
