"use client";

import { track } from "@vercel/analytics";
import Link from "next/link";
import type { ComponentProps } from "react";

import { ANALYTICS_EVENTS, type AnalyticsEventKey } from "@/lib/analytics";

/** 押された回数を数えるリンク */
export default function TrackedLink({ event, ...props }: ComponentProps<typeof Link> & { event: AnalyticsEventKey }) {
  return <Link {...props} onClick={() => track(ANALYTICS_EVENTS[event])} />;
}
