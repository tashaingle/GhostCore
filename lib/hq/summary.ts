import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {Database} from "@/types/database";

/**
 * Headline numbers per organisation for Tasha's private HQ dashboard. Read-only, and only for the
 * organisations listed in HQ_SUMMARY_ORGANISATIONS: never any other customer's data. Credentials and
 * raw payloads are never included.
 */

type Db = SupabaseClient<Database>;
type Meta = Record<string, unknown>;

export interface OrganisationSummary {
  id: string;
  name: string;
  googleVisitors: {last7: number; previous7: number} | null;
  search: {clicks: number; impressions: number; position: number | null; from: string; to: string} | null;
  sales30: {currency: string; amountMinor: number; count: number}[];
  appDownloads30: {app: string; downloads: number}[];
  social: {platform: string; name: string; followers: number | null; date: string}[];
  alerts: {title: string; severity: string; date: string; source: string}[];
  connections: {provider: string; account: string | null; status: string; lastSync: string | null}[];
}

const GOOD_NEWS_SOURCES = new Set(["google_analytics", "stripe", "app_store", "google_play", "meta_social"]);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const day = (offset: number, now: Date) => new Date(now.getTime() - offset * 86_400_000).toISOString();

export function allowedOrganisations(): string[] {
  return (process.env.HQ_SUMMARY_ORGANISATIONS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[0-9a-f-]{36}$/i.test(s));
}

export async function organisationSummaries(db: Db, ids: string[], now = new Date()): Promise<OrganisationSummary[]> {
  if (!ids.length) return [];
  const since30 = day(30, now), since14 = day(14, now), since7 = day(7, now);

  const [orgs, integrations, metricEvents, alertEvents] = await Promise.all([
    db.from("organisations").select("id,name").in("id", ids),
    db.from("integrations")
      .select("organisation_id,provider,provider_account_name,status,last_sync_at")
      .in("organisation_id", ids)
      .neq("provider", "manual"),
    db.from("events")
      .select("organisation_id,event_type,occurred_at,metadata")
      .in("organisation_id", ids)
      .in("event_type", [
        "analytics.visits.daily_recorded",
        "google_search_console.performance_summary",
        "stripe.payment_succeeded",
        "app_store.downloads.daily_recorded",
        "meta_social.facebook.performance.daily_recorded",
        "meta_social.instagram.performance.daily_recorded",
      ])
      .gte("occurred_at", since30)
      .order("occurred_at", {ascending: false})
      .limit(5000),
    db.from("events")
      .select("organisation_id,title,severity,occurred_at,source")
      .in("organisation_id", ids)
      .in("severity", ["critical", "warning", "good"])
      // Metric Mage's own job notices and the Shopify test store are not about the business.
      .not("source", "in", "(ghost,shopify)")
      .gte("occurred_at", since14)
      .order("occurred_at", {ascending: false})
      .limit(300),
  ]);
  for (const r of [orgs, integrations, metricEvents, alertEvents]) if (r.error) throw new Error(r.error.message);

  return (orgs.data ?? []).map((org) => {
    const events = (metricEvents.data ?? []).filter((e) => e.organisation_id === org.id);
    const meta = (e: {metadata: unknown}) => (e.metadata ?? {}) as Meta;
    const ofType = (t: string) => events.filter((e) => e.event_type === t);

    const visits = ofType("analytics.visits.daily_recorded");
    const googleVisitors = visits.length
      ? {
          last7: visits.filter((e) => e.occurred_at >= since7).reduce((n, e) => n + num(meta(e).activeUsers), 0),
          previous7: visits
            .filter((e) => e.occurred_at < since7 && e.occurred_at >= since14)
            .reduce((n, e) => n + num(meta(e).activeUsers), 0),
        }
      : null;

    const latestSearch = ofType("google_search_console.performance_summary")[0];
    const search = latestSearch
      ? {
          clicks: num(meta(latestSearch).clicks),
          impressions: num(meta(latestSearch).impressions),
          position: meta(latestSearch).averagePosition == null ? null : num(meta(latestSearch).averagePosition),
          from: str(meta(latestSearch).currentStart).slice(0, 10),
          to: str(meta(latestSearch).currentEnd).slice(0, 10),
        }
      : null;

    const sales = new Map<string, {amountMinor: number; count: number}>();
    for (const e of ofType("stripe.payment_succeeded")) {
      const currency = (str(meta(e).currency) || "gbp").toUpperCase();
      const s = sales.get(currency) ?? {amountMinor: 0, count: 0};
      s.amountMinor += num(meta(e).amountMinor);
      s.count += 1;
      sales.set(currency, s);
    }

    const apps = new Map<string, number>();
    for (const e of ofType("app_store.downloads.daily_recorded")) {
      const app = str(meta(e).sourceEntityName) || "App";
      apps.set(app, (apps.get(app) ?? 0) + num(meta(e).downloads));
    }

    // Latest daily record per page/account (events are newest first).
    const social = new Map<string, OrganisationSummary["social"][number]>();
    for (const e of events.filter((x) => x.event_type.startsWith("meta_social."))) {
      const m = meta(e);
      const key = `${str(m.platform)}|${str(m.sourceEntityName)}`;
      if (social.has(key)) continue;
      const metrics = (m.metrics ?? {}) as Meta;
      social.set(key, {
        platform: str(m.platform) || "facebook",
        name: str(m.sourceEntityName),
        followers: metrics.followers == null ? null : num(metrics.followers),
        date: e.occurred_at.slice(0, 10),
      });
    }

    return {
      id: org.id,
      name: org.name,
      googleVisitors,
      search,
      sales30: [...sales].map(([currency, s]) => ({currency, ...s})),
      appDownloads30: [...apps].map(([app, downloads]) => ({app, downloads})),
      social: [...social.values()],
      alerts: (alertEvents.data ?? [])
        .filter((e) => e.organisation_id === org.id)
        // Good news only where it's meaningful (not every deploy, CI pass or indexed page).
        .filter((e) => e.severity !== "good" || GOOD_NEWS_SOURCES.has(e.source))
        // The same alert can repeat daily: keep only the newest of each.
        .filter((e, i, list) => list.findIndex((x) => x.organisation_id === e.organisation_id && x.title === e.title) === i)
        .slice(0, 8)
        .map((e) => ({title: e.title, severity: e.severity, date: e.occurred_at.slice(0, 10), source: e.source})),
      connections: (integrations.data ?? [])
        .filter((i) => i.organisation_id === org.id)
        .map((i) => ({provider: i.provider, account: i.provider_account_name, status: i.status, lastSync: i.last_sync_at})),
    };
  });
}
