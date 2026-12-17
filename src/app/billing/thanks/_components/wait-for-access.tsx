"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * 決済のあと、Stripe の知らせ（Webhook）で権限が付くまで数秒かかることがある。
 * 2秒ごとに画面を読み直して待つ（最大1分）。
 */
export default function WaitForAccess() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const gaveUp = tries >= 30;

  useEffect(() => {
    if (gaveUp) return;
    const timer = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, 2000);
    return () => clearTimeout(timer);
  }, [tries, gaveUp, router]);

  return gaveUp ? (
    <p>
      準備に時間がかかっています。少し時間をおいて、このページを開き直してください。それでも使えない場合は、お問い合わせください。
    </p>
  ) : (
    <p>ご利用の準備をしています。このままお待ちください…</p>
  );
}
