"use client";
import {Analytics} from "@vercel/analytics/next";

// Only public marketing pages: never inside the app, and not the sign-in pages.
const PUBLIC_PAGES = new Set(["/", "/privacy", "/terms", "/data-deletion"]);

/** Cookie-free visit counts (Vercel Web Analytics) for the public pages. */
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const path = new URL(event.url).pathname.replace(/\/$/, "") || "/";
        return PUBLIC_PAGES.has(path) ? event : null;
      }}
    />
  );
}
