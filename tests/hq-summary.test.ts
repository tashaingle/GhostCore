import {afterEach, describe, expect, it} from "vitest";
import {allowedOrganisations, organisationSummaries} from "@/lib/hq/summary";

const ORG = "11111111-1111-4111-8111-111111111111";
const OTHER = "33333333-3333-4333-8333-333333333333";
const now = new Date("2026-12-02T12:00:00.000Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();

/** Minimal stand-in for the Supabase query builder: records filters and resolves canned rows. */
function fakeDb(tables: Record<string, Record<string, unknown>[]>) {
  const calls: {table: string; ins: Record<string, unknown[]>}[] = [];
  return {
    calls,
    from(table: string) {
      const call = {table, ins: {} as Record<string, unknown[]>};
      calls.push(call);
      let select = "";
      const builder = {
        select(s: string) { select = s; return builder; },
        in(col: string, vals: unknown[]) { call.ins[col] = vals; return builder; },
        neq() { return builder; },
        not() { return builder; },
        gte() { return builder; },
        order() { return builder; },
        limit() { return builder; },
        range() { return builder; },
        then(resolve: (r: {data: unknown[]; error: null}) => void) {
          let rows = tables[table] ?? [];
          if (table === "events") rows = rows.filter((r) => (select.includes("title") ? "title" in r : !("title" in r)));
          for (const [col, vals] of Object.entries(call.ins)) rows = rows.filter((r) => vals.includes(r[col]));
          resolve({data: rows, error: null});
        },
      };
      return builder;
    },
  };
}

describe("HQ summary", () => {
  afterEach(() => { delete process.env.HQ_SUMMARY_ORGANISATIONS; });

  it("only accepts well-formed organisation ids from the allowlist", () => {
    process.env.HQ_SUMMARY_ORGANISATIONS = ` ${ORG}, not-an-id ,,${OTHER}`;
    expect(allowedOrganisations()).toEqual([ORG, OTHER]);
    delete process.env.HQ_SUMMARY_ORGANISATIONS;
    expect(allowedOrganisations()).toEqual([]);
  });

  it("returns nothing without an allowlist", async () => {
    const db = fakeDb({});
    expect(await organisationSummaries(db as never, [], now)).toEqual([]);
    expect(db.calls).toHaveLength(0);
  });

  it("totals visitors, sales, downloads and followers, and never returns credentials", async () => {
    const db = fakeDb({
      organisations: [{id: ORG, name: "Rabbit Care"}, {id: OTHER, name: "Someone else"}],
      integrations: [
        {organisation_id: ORG, provider: "stripe", provider_account_name: "Rabbit Care", status: "expired", last_sync_at: daysAgo(3), access_token_encrypted: "secret"},
      ],
      events: [
        {organisation_id: ORG, event_type: "analytics.visits.daily_recorded", occurred_at: daysAgo(1), metadata: {activeUsers: 10}},
        {organisation_id: ORG, event_type: "analytics.visits.daily_recorded", occurred_at: daysAgo(2), metadata: {activeUsers: 5}},
        {organisation_id: ORG, event_type: "analytics.visits.daily_recorded", occurred_at: daysAgo(9), metadata: {activeUsers: 4}},
        {organisation_id: ORG, event_type: "stripe.payment_succeeded", occurred_at: daysAgo(4), metadata: {currency: "gbp", amountMinor: 5289}},
        {organisation_id: ORG, event_type: "app_store.downloads.daily_recorded", occurred_at: daysAgo(2), metadata: {sourceEntityName: "Plotly", appId: "6765840050", downloads: 3}},
        {organisation_id: ORG, event_type: "app_store.sales.daily_recorded", occurred_at: daysAgo(2), metadata: {sourceEntityName: "Plotly", appId: "6765840050", units: 2, subscriptions: 1, proceeds: [{currency: "GBP", amountMinor: 300}, {currency: "USD", amountMinor: 120}]}},
        {organisation_id: ORG, event_type: "app_store.sales.daily_recorded", occurred_at: daysAgo(3), metadata: {sourceEntityName: "Plotly", appId: "6765840050", units: 1, subscriptions: 1, proceeds: [{currency: "GBP", amountMinor: 249}]}},
        {organisation_id: ORG, event_type: "meta_social.facebook.performance.daily_recorded", occurred_at: daysAgo(0), metadata: {platform: "facebook", sourceEntityName: "RabbitCare.co.uk", metrics: {followers: 734}}},
        {organisation_id: ORG, event_type: "meta_social.facebook.performance.daily_recorded", occurred_at: daysAgo(1), metadata: {platform: "facebook", sourceEntityName: "RabbitCare.co.uk", metrics: {followers: 731}}},
        {organisation_id: OTHER, event_type: "analytics.visits.daily_recorded", occurred_at: daysAgo(1), metadata: {activeUsers: 999}},
        {organisation_id: ORG, title: "Website traffic fell 36% last week", severity: "warning", occurred_at: daysAgo(1), source: "google_analytics"},
      ],
    });

    const [rc, ...rest] = await organisationSummaries(db as never, [ORG], now);
    expect(rest).toHaveLength(0);
    expect(rc.name).toBe("Rabbit Care");
    expect(rc.googleVisitors).toEqual({last7: 15, previous7: 4});
    expect(rc.sales30).toEqual([{currency: "GBP", amountMinor: 5289, count: 1}]);
    expect(rc.appDownloads30).toEqual([{app: "Plotly", appId: "6765840050", downloads: 3}]);
    expect(rc.appSales30).toEqual([
      {app: "Plotly", appId: "6765840050", currency: "GBP", amountMinor: 549, units: 3, subscriptions: 2},
      {app: "Plotly", appId: "6765840050", currency: "USD", amountMinor: 120, units: 0, subscriptions: 0},
    ]);
    // Daily sales for the trend chart: Stripe by London day, App Store by Apple's report day.
    const ld = (iso: string) => new Intl.DateTimeFormat("en-CA", {timeZone: "Europe/London"}).format(new Date(iso));
    expect(rc.salesDaily).toEqual(expect.arrayContaining([
      {day: ld(daysAgo(4)), source: "stripe", appId: null, currency: "GBP", amountMinor: 5289},
      {day: daysAgo(2).slice(0, 10), source: "app_store", appId: "6765840050", currency: "GBP", amountMinor: 300},
      {day: daysAgo(2).slice(0, 10), source: "app_store", appId: "6765840050", currency: "USD", amountMinor: 120},
      {day: daysAgo(3).slice(0, 10), source: "app_store", appId: "6765840050", currency: "GBP", amountMinor: 249},
    ]));
    expect(rc.salesDaily).toHaveLength(4);
    expect(rc.social).toEqual([{platform: "facebook", name: "RabbitCare.co.uk", followers: 734, date: daysAgo(0).slice(0, 10)}]);
    expect(rc.alerts[0].title).toContain("traffic fell");
    expect(rc.connections).toEqual([{provider: "stripe", account: "Rabbit Care", status: "expired", lastSync: daysAgo(3)}]);
    expect(JSON.stringify(rc)).not.toContain("secret");
    expect(db.calls.every((c) => c.table === "organisations" ? c.ins.id?.join() === ORG : c.ins.organisation_id?.join() === ORG)).toBe(true);
  });
});
