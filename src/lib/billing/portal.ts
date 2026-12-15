import "server-only";

import type Stripe from "stripe";

import { PLAN_INTERVALS } from "./plans";
import { PORTAL_KEY, portalConfigParams, portalKey } from "./portal-config";
import { getStripe, priceId } from "./stripe";

let cachedId: string | null = null;

/** ポータルの設定を探し、なければ作る（初めて「プランの管理」を開いた人のときに1回だけ作られる） */
async function portalConfigurationId(stripe: Stripe): Promise<string> {
  if (cachedId) return cachedId;

  const prices = PLAN_INTERVALS.map(priceId);
  const key = portalKey(prices);
  const existing = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
  const found = existing.data.find((c) => c.metadata?.[PORTAL_KEY] === key);
  if (found) return (cachedId = found.id);

  const { product } = await stripe.prices.retrieve(prices[0]);
  const productId = typeof product === "string" ? product : product.id;
  const created = await stripe.billingPortal.configurations.create(portalConfigParams(productId, prices));
  return (cachedId = created.id);
}

/** この顧客の「プランの管理」画面（Stripe）のURLを作る */
export async function createPortalUrl(customerId: string, returnUrl: string): Promise<string> {
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    configuration: await portalConfigurationId(stripe),
    return_url: returnUrl,
    locale: "ja",
  });
  return session.url;
}
