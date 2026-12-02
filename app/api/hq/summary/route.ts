import {timingSafeEqual} from "node:crypto";
import {createServiceClient} from "@/lib/supabase/service";
import {allowedOrganisations, organisationSummaries} from "@/lib/hq/summary";

/**
 * Read-only headline numbers for Tasha's private HQ dashboard.
 * Auth: Authorization: Bearer <HQ_SUMMARY_SECRET>. Only organisations in HQ_SUMMARY_ORGANISATIONS are returned.
 */
export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const configured = process.env.HQ_SUMMARY_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!configured || configured.length < 32 || !supplied) return false;
  const a = Buffer.from(supplied), b = Buffer.from(configured);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({error: "Unauthorized"}, {status: 401});
  try {
    const organisations = await organisationSummaries(createServiceClient(), allowedOrganisations());
    return Response.json(
      {generatedAt: new Date().toISOString(), organisations},
      {headers: {"Cache-Control": "private, no-store"}},
    );
  } catch (error) {
    console.error("HQ summary failed", error instanceof Error ? error.message : error);
    return Response.json({error: "Summary unavailable"}, {status: 500});
  }
}
