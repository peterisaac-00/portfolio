/* GET /api/testimonials/approved → public, only approved entries.
   Powers the main site's Testimonials section. Always read fresh
   from Postgres so approving or unpublishing a testimonial is
   reflected as soon as the next request arrives. */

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
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("CDN-Cache-Control", "no-store");
    res.setHeader("Vercel-CDN-Cache-Control", "no-store");
    res.status(200).json(items);
  } catch (err) {
     
    console.error("api/testimonials/approved error:", err);
    res.status(500).json({ error: "Internal server error." });
  }
}
