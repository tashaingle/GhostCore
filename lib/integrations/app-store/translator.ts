import type {TranslationContext} from "../connector";
import type {NormalisedEventInput} from "@/types/events";
import type {AppStoreReview, DownloadDay, SalesDay} from "./types";

const clean = (value: string, max: number) =>
  value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

export function translateAppStoreReview(
  review: AppStoreReview,
  app: {appId: string; name: string},
  context: TranslationContext,
): NormalisedEventInput | null {
  const name = clean(app.name || app.appId, 80),
    stars = review.rating;
  if (!name || stars < 1 || stars > 5) return null;
  const title = clean(review.title, 80),
    body = clean(review.body, 160),
    excerpt = title && body ? `${title}: ${body}` : title || body;
  return {
    organisationId: context.organisationId,
    integrationId: context.integrationId,
    source: "app_store",
    category: "customer",
    eventType: "app_store.review.received",
    title: `${stars === 1 ? "1-star review" : `${stars}-star review`} on ${name}`.slice(0, 200),
    description: excerpt.slice(0, 200) || null,
    severity: stars <= 2 ? "warning" : stars >= 4 ? "good" : "info",
    occurredAt: new Date(review.seconds * 1000).toISOString(),
    externalId: `app_store:review:${app.appId}:${review.reviewId}`,
    rawPayload: {},
    metadata: {
      appId: app.appId,
      reviewId: review.reviewId,
      starRating: stars,
      replied: Boolean(review.replied),
      ...(review.territory ? {territory: review.territory} : {}),
      privacy: "excerpt_only",
    },
  };
}

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

/** One app's downloads for one day. Days with nothing at all are skipped. */
export function translateAppStoreDownloads(
  input: DownloadDay,
  app: {appId: string; name: string},
  context: TranslationContext,
): NormalisedEventInput | null {
  const name = clean(app.name || app.appId, 80);
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(input.day)) return null;
  if (!input.downloads && !input.redownloads && !input.updates) return null;
  return {
    organisationId: context.organisationId,
    integrationId: context.integrationId,
    source: "app_store",
    category: "marketing",
    eventType: "app_store.downloads.daily_recorded",
    title: `App Store · ${name} · ${count(input.downloads, "download", "downloads")}`.slice(0, 200),
    description: input.redownloads
      ? `Plus ${count(input.redownloads, "redownload", "redownloads")} by people who had it before.`
      : null,
    severity: "info",
    occurredAt: `${input.day}T12:00:00.000Z`,
    externalId: `app_store:downloads:${app.appId}:${input.day}`,
    rawPayload: {reportingDate: input.day},
    metadata: {
      appId: app.appId,
      sourceEntityName: name,
      reportingDate: input.day,
      downloads: input.downloads,
      redownloads: input.redownloads,
      updates: input.updates,
    },
  };
}

const money = (p: {currency: string; amountMinor: number}) =>
  new Intl.NumberFormat("en-GB", {style: "currency", currency: p.currency}).format(p.amountMinor / 100);

/** One app's App Store money for one day. Proceeds are after Apple's cut, in the currencies Apple pays. */
export function translateAppStoreSales(
  input: SalesDay,
  app: {appId: string; name: string},
  context: TranslationContext,
): NormalisedEventInput | null {
  const name = clean(app.name || app.appId, 80);
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(input.day)) return null;
  const proceeds = input.proceeds.filter((p) => /^[A-Z]{3}$/.test(p.currency) && p.amountMinor);
  if (!proceeds.length && !input.units) return null;
  const total = proceeds.map(money).join(" + ") || "no proceeds";
  return {
    organisationId: context.organisationId,
    integrationId: context.integrationId,
    source: "app_store",
    category: "finance",
    eventType: "app_store.sales.daily_recorded",
    title: `App Store · ${name} · ${total}`.slice(0, 200),
    description: `${count(input.units, "paid purchase", "paid purchases")}${input.subscriptions ? `, ${count(input.subscriptions, "of them a subscription", "of them subscriptions")}` : ""}. Proceeds after Apple's cut.`,
    severity: "info",
    occurredAt: `${input.day}T12:00:00.000Z`,
    externalId: `app_store:sales:${app.appId}:${input.day}`,
    rawPayload: {reportingDate: input.day},
    metadata: {
      appId: app.appId,
      sourceEntityName: name,
      reportingDate: input.day,
      units: input.units,
      subscriptions: input.subscriptions,
      proceeds,
    },
  };
}
