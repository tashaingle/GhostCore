import {describe, expect, it} from "vitest";
import {parseSalesReport, parseSalesSummary} from "@/lib/integrations/app-store/client";
import {translateAppStoreSales} from "@/lib/integrations/app-store/translator";

// Apple's daily SALES SUMMARY (version 1_1) columns, in Apple's order.
const COLUMNS = [
  "Provider", "Provider Country", "SKU", "Developer", "Title", "Version", "Product Type Identifier",
  "Units", "Developer Proceeds", "Begin Date", "End Date", "Customer Currency", "Country Code",
  "Currency of Proceeds", "Apple Identifier", "Customer Price", "Promo Code", "Parent Identifier",
  "Subscription", "Period",
];
const row = (r: {type: string; units: number; id: string; proceeds?: string; currency?: string; parent?: string; sku?: string}) => {
  const cells: Record<string, string | number> = {
    Provider: "APPLE", "Provider Country": "US", SKU: r.sku ?? "unseen-app", Developer: "Natasha Card",
    Title: "Unseen Earth", Version: "1.1", "Product Type Identifier": r.type, Units: r.units,
    "Developer Proceeds": r.proceeds ?? "0", "Begin Date": "11/30/2026", "End Date": "11/30/2026",
    "Customer Currency": "GBP", "Country Code": "GB", "Currency of Proceeds": r.currency ?? "GBP",
    "Apple Identifier": r.id, "Customer Price": "0", "Promo Code": "", "Parent Identifier": r.parent ?? "",
    Subscription: "", Period: "",
  };
  return COLUMNS.map((c) => cells[c]).join("\t");
};
const report = (...rows: string[]) => [COLUMNS.join("\t"), ...rows].join("\n");
const DAY = "2026-11-30";
const UNSEEN = "6840418555", WEATHER = "6806768462";
const skus = new Map([["unseen-app", UNSEEN], ["weather-app", WEATHER]]);

describe("App Store sales", () => {
  it("credits paid downloads to the app and in-app purchases to their parent app by SKU", () => {
    const text = report(
      row({type: "1F", units: 20, id: UNSEEN}), // free downloads: no money
      row({type: "IAY", units: 3, id: "6840419001", proceeds: "2.49", parent: "unseen-app"}),
      row({type: "IAY", units: 1, id: "6840419001", proceeds: "3.50", currency: "USD", parent: "unseen-app"}),
      row({type: "IA1", units: 2, id: "6840419002", proceeds: "0.70", parent: "unseen-app"}),
      row({type: "IAY", units: -1, id: "6840419001", proceeds: "2.49", parent: "unseen-app"}), // a refund
      row({type: "1F", units: 4, id: WEATHER, proceeds: "0.59", sku: "weather-app"}), // paid app
      row({type: "IA1", units: 5, id: "9999999999", proceeds: "1.00", parent: "someone-elses-app"}),
    );
    const {downloads, sales} = parseSalesReport(text, DAY, skus);
    expect(downloads).toEqual([
      {appId: UNSEEN, day: DAY, downloads: 20, redownloads: 0, updates: 0},
      {appId: WEATHER, day: DAY, downloads: 4, redownloads: 0, updates: 0},
    ]);
    expect(sales).toEqual([
      {
        appId: UNSEEN, day: DAY, units: 5, subscriptions: 3,
        // 3 × 2.49 + 2 × 0.70 − 1 × 2.49 = 6.38 GBP; 1 × 3.50 USD
        proceeds: [{currency: "GBP", amountMinor: 638}, {currency: "USD", amountMinor: 350}],
      },
      {appId: WEATHER, day: DAY, units: 4, subscriptions: 0, proceeds: [{currency: "GBP", amountMinor: 236}]},
    ]);
  });

  it("leaves in-app purchases out when the app's SKU isn't known, and keeps downloads unchanged", () => {
    const text = report(
      row({type: "1F", units: 2, id: UNSEEN}),
      row({type: "IAY", units: 3, id: "6840419001", proceeds: "2.49", parent: "unseen-app"}),
    );
    expect(parseSalesReport(text, DAY).sales).toEqual([]);
    expect(parseSalesSummary(text, DAY)).toEqual([{appId: UNSEEN, day: DAY, downloads: 2, redownloads: 0, updates: 0}]);
  });

  it("turns a day's sales into one event per app and day", () => {
    const context = {organisationId: "11111111-1111-4111-8111-111111111111", integrationId: "22222222-2222-4222-8222-222222222222", receivedAt: "2026-12-01T06:00:00.000Z"};
    const event = translateAppStoreSales(
      {appId: UNSEEN, day: DAY, units: 5, subscriptions: 3, proceeds: [{currency: "GBP", amountMinor: 638}]},
      {appId: UNSEEN, name: "Unseen Earth"},
      context,
    );
    expect(event).toMatchObject({
      eventType: "app_store.sales.daily_recorded",
      category: "finance",
      externalId: `app_store:sales:${UNSEEN}:${DAY}`,
      title: "App Store · Unseen Earth · £6.38",
      metadata: {appId: UNSEEN, units: 5, subscriptions: 3, proceeds: [{currency: "GBP", amountMinor: 638}]},
    });
    expect(translateAppStoreSales({appId: UNSEEN, day: DAY, units: 0, subscriptions: 0, proceeds: []}, {appId: UNSEEN, name: "Unseen Earth"}, context)).toBeNull();
  });
});
