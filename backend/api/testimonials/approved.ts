/* GET /api/testimonials/approved → public, only approved entries.
   Powers the main site's Testimonials section. Cached at the CDN edge
   for a short window with stale-while-revalidate so visitors avoid a
   cold serverless + Postgres round-trip while new approvals still
   appear within about a minute. The browser revalidates every time. */

import type { VercelRequest, VercelResponse } from "@vercel/node";
import { listApprovedTestimonials } from "../../server/database.js";
import { methodNotAllowed } from "../../server/auth.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  try {
    if (req.method !== "GET") {
      methodNotAllowed(res, ["GET"]);
      return;
    }
    const items = await listApprovedTestimonials();
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.setHeader(
      "CDN-Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=600"
    );
    res.setHeader(
      "Vercel-CDN-Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=600"
    );
    res.status(200).json(items);
  } catch (err) {
     
    console.error("api/testimonials/approved error:", err);
    res.status(500).json({ error: "Internal server error." });
  }
}
