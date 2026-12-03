import {beforeEach, describe, expect, it} from "vitest";
import {providerRegistry} from "@/lib/integrations/registry";
import {
  FB_PAGE_DAY_METRICS,
  META_SOCIAL_DEFAULT_VERSION,
  META_SOCIAL_PERMISSIONS_DEFAULT,
  META_SOCIAL_PERMISSIONS_WITH_INSTAGRAM,
  metaSocialPermissions,
} from "@/lib/integrations/meta-social/config";
import {authorisationUrl, stateMatches} from "@/lib/integrations/meta-social/oauth";
import {
  metaSocialFingerprint,
  translateMetaSocial,
} from "@/lib/integrations/meta-social/translator";
import type {SocialMetric} from "@/lib/integrations/meta-social/types";

beforeEach(() => {
  process.env.META_APP_ID = "app";
  process.env.META_APP_SECRET = "test-secret";
  process.env.META_SOCIAL_REDIRECT_URI =
    "http://localhost:3000/api/integrations/meta-social/callback";
  delete process.env.META_SOCIAL_GRAPH_API_VERSION;
  delete process.env.META_SOCIAL_SCOPES;
  delete process.env.META_SOCIAL_INCLUDE_INSTAGRAM;
});

const ctx = {
  organisationId: "org-a",
  integrationId: "integration-a",
  receivedAt: "2026-08-04T00:00:00Z",
};

const pageMetric: SocialMetric = {
  kind: "page_metric",
  platform: "facebook",
  assetId: "page-1",
  assetName: "Acme Page",
  entityId: "page-1",
  entityName: "Acme Page",
  date: "2026-08-03",
  metrics: {
    page_media_view: 1200,
    page_total_media_view_unique: 900,
    page_follows: 12,
    followers: 4400,
  },
};

const igMetric: SocialMetric = {
  kind: "instagram_metric",
  platform: "instagram",
  assetId: "ig-1",
  entityId: "ig-1",
  entityName: "acme",
  date: "2026-08-03",
  metrics: {reach: 500, impressions: 800, followers: 2100, profile_views: 40},
};

describe("Meta Social registration and OAuth", () => {
  it("is a real read-only marketing provider", () => {
    expect(providerRegistry.meta_social.connector).toBe("meta_social");
    expect(providerRegistry.meta_social.category).toBe("Marketing");
    expect(providerRegistry.meta_social.capabilities).toContain("read_only");
    expect(providerRegistry.meta_social.connectPath).toContain("meta-social");
  });

  it("defaults to Page scopes that work without Instagram product", () => {
    expect(META_SOCIAL_PERMISSIONS_DEFAULT).toContain("pages_read_engagement");
    expect(META_SOCIAL_PERMISSIONS_DEFAULT).toContain("pages_show_list");
    expect(META_SOCIAL_PERMISSIONS_DEFAULT).not.toContain("instagram_basic");
    expect(metaSocialPermissions().join()).not.toMatch(/ads_management|pages_manage_posts/i);
  });

  it("can opt into Instagram scopes when product is enabled", () => {
    expect(META_SOCIAL_PERMISSIONS_WITH_INSTAGRAM).toContain("instagram_basic");
    process.env.META_SOCIAL_INCLUDE_INSTAGRAM = "true";
    expect(metaSocialPermissions()).toContain("instagram_manage_insights");
  });

  it("uses configurable graph default", () => {
    expect(META_SOCIAL_DEFAULT_VERSION).toBe("v25.0");
  });

  it("builds OAuth without embedding secrets", () => {
    const url = authorisationUrl("state");
    expect(url).toContain("/v25.0/dialog/oauth");
    expect(url).not.toContain("secret");
    expect(url).toContain("pages_show_list");
    expect(url).not.toContain("instagram_basic");
  });

  it("validates state exactly", () => {
    expect(stateMatches("same", "same")).toBe(true);
    expect(stateMatches("same", "other")).toBe(false);
  });
});

describe("Meta Social deterministic events", () => {
  it("maps Facebook page daily performance", () => {
    const event = translateMetaSocial(pageMetric, ctx, metaSocialFingerprint(pageMetric));
    expect(event.source).toBe("meta_social");
    expect(event.eventType).toBe("meta_social.facebook.performance.daily_recorded");
    expect(event.metadata?.metrics).toMatchObject({page_media_view: 1200, followers: 4400});
    expect(event.metadata?.surface).toBe("organic_social");
  });

  it("maps Instagram account performance", () => {
    const event = translateMetaSocial(igMetric, ctx, metaSocialFingerprint(igMetric));
    expect(event.eventType).toBe("meta_social.instagram.performance.daily_recorded");
    expect(event.title).toContain("Instagram");
  });

  it("is organisation scoped and secret-free", () => {
    const revision = metaSocialFingerprint(pageMetric);
    expect(translateMetaSocial(pageMetric, ctx, revision).externalId).not.toBe(
      translateMetaSocial(pageMetric, {...ctx, organisationId: "org-b"}, revision).externalId,
    );
    const text = JSON.stringify(translateMetaSocial(pageMetric, ctx, revision));
    expect(text).not.toContain("access_token");
    expect(text).not.toContain("app_secret");
  });

  it("fingerprints media metrics separately", () => {
    const media: SocialMetric = {
      kind: "media_metric",
      platform: "instagram",
      assetId: "ig-1",
      entityId: "media-9",
      entityName: "Reel",
      date: "2026-08-01",
      mediaType: "VIDEO",
      metrics: {views: 9000, likes: 120, comments: 8},
    };
    const event = translateMetaSocial(media, ctx, metaSocialFingerprint(media));
    expect(event.eventType).toBe("meta_social.media.performance_recorded");
    expect(event.metadata?.metrics).toMatchObject({views: 9000});
  });
});

describe("Facebook Page metrics", () => {
  it("never requests metrics Meta has retired", () => {
    expect(FB_PAGE_DAY_METRICS).not.toContain("page_impressions");
    expect(FB_PAGE_DAY_METRICS).not.toContain("page_impressions_unique");
    expect(FB_PAGE_DAY_METRICS).toContain("page_media_view");
  });
  it("requests read_insights, without which Page Insights return no data", () => {
    expect(META_SOCIAL_PERMISSIONS_DEFAULT).toContain("read_insights");
  });
});

describe("Instagram and Page daily figures", () => {
  // A fake Graph API: answers each path with the given body (or a Meta error).
  const fakeGraph = (answers: Record<string, unknown>) => {
    const asked: URL[] = [];
    const request = (async (input: string | URL) => {
      const url = new URL(String(input));
      asked.push(url);
      const key = Object.keys(answers).find((k) => url.pathname.endsWith(k)) ?? "";
      const body = answers[key] ?? {error: {code: 100, message: "Unknown"}};
      return new Response(JSON.stringify(body), {status: (body as {error?: unknown}).error ? 400 : 200});
    }) as typeof fetch;
    return {request, asked};
  };

  it("never asks Instagram for the retired impressions metric", async () => {
    const {MetaSocialClient} = await import("@/lib/integrations/meta-social/client");
    const {request, asked} = fakeGraph({
      "/ig-1/insights": {data: [{name: "reach", period: "day", total_value: {value: 42}}]},
      "/ig-1": {id: "ig-1", username: "acme", followers_count: 185, media_count: 9},
    });
    const [day] = await new MetaSocialClient("user", request).instagramDayInsights("ig-1", "page-token", "2026-11-26", "2026-12-03");
    expect(asked[0].searchParams.get("metric")).not.toContain("impressions");
    expect(day).toMatchObject({date: "2026-12-02", metrics: {reach: 42, followers: 185, mediaCount: 9}});
  });

  it("still records followers when Meta refuses the activity figures", async () => {
    const {MetaSocialClient} = await import("@/lib/integrations/meta-social/client");
    const {request} = fakeGraph({
      "/ig-1/insights": {error: {code: 100, message: "(#100) metric[0] must be one of the following values"}},
      "/ig-1": {id: "ig-1", username: "acme", followers_count: 8},
    });
    const days = await new MetaSocialClient("user", request).instagramDayInsights("ig-1", "page-token", "2026-11-26", "2026-12-03");
    expect(days).toHaveLength(1);
    expect(days[0].metrics.followers).toBe(8);
  });

  it("records a quiet Facebook Page with no daily figures, so its followers count", async () => {
    const {MetaSocialClient} = await import("@/lib/integrations/meta-social/client");
    const {request} = fakeGraph({"/page-1/insights": {data: []}});
    const days = await new MetaSocialClient("user", request).pageDayInsights("page-1", "page-token", "2026-11-26", "2026-12-03");
    expect(days).toEqual([expect.objectContaining({kind: "page_metric", assetId: "page-1", date: "2026-12-03"})]);
  });
});
