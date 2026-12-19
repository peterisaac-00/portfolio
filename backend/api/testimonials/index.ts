/* GET  /api/testimonials → ADMIN ONLY, all testimonials.
   POST /api/testimonials → public, creates a "pending" entry. */

import { createHash } from "crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  consumeSubmissionRateLimit,
  createTestimonial,
  hasRecentDuplicateTestimonial,
  listTestimonials,
} from "../../server/database.js";
import {
  getClientIp,
  isAdminRequest,
  methodNotAllowed,
  parseJsonBody,
  unauthorized,
} from "../../server/auth.js";
import { validateNewTestimonial } from "../../server/validation.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  try {
    if (req.method === "GET") {
      if (!isAdminRequest(req)) {
        unauthorized(res);
        return;
      }
      const items = await listTestimonials();
      res.status(200).json(items);
      return;
    }

    if (req.method === "POST") {
      // Durable per-IP throttle shared across all Vercel instances.
      const ip = getClientIp(req);
      const rateKey = createHash("sha256")
        .update("testimonial:" + ip)
        .digest("hex");
      const limit = await consumeSubmissionRateLimit(rateKey, 5, 60 * 60);
      if (!limit.allowed) {
        res.setHeader("Retry-After", String(limit.retryAfterSec));
        res
          .status(429)
          .json({ error: "Too many submissions. Please try again later." });
        return;
      }
      const result = validateNewTestimonial(parseJsonBody(req));
      if (result.ok === false) {
        res.status(400).json({ error: result.error });
        return;
      }
      if (await hasRecentDuplicateTestimonial(result.value)) {
        res.status(409).json({
          error: "This feedback was already submitted recently.",
        });
        return;
      }
      const item = await createTestimonial(result.value);
      res.status(201).json(item);
      return;
    }

    methodNotAllowed(res, ["GET", "POST"]);
  } catch (err) {
     
    console.error("api/testimonials error:", err);
    res.status(500).json({ error: "Internal server error." });
  }
}
