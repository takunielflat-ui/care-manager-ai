"use client";

import { Analytics } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";

import { cleanAnalyticsEvent, isTrackedPath } from "@/lib/analytics";

/** アクセス解析。数えるページ（src/lib/analytics.ts）を開いたときだけ動かす */
export default function SiteAnalytics() {
  const pathname = usePathname();
  if (!isTrackedPath(pathname)) return null;
  return <Analytics beforeSend={cleanAnalyticsEvent} />;
}
