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
  checkRateLimit,
  getClientIp,
  isAdminRequest,
  methodNotAllowed,
  parseJsonBody,
  setNoStore,
  unauthorized,
} from "../../server/auth.js";
import { validateNewTestimonial } from "../../server/validation.js";
import {
  validateTurnstileToken,
  verifyTurnstileToken,
} from "../../server/turnstile.js";

const MAX_SUBMISSION_BODY_BYTES = 16 * 1024;
const PER_IP_SUBMISSIONS_PER_HOUR = 5;
const GLOBAL_SUBMISSIONS_PER_HOUR = 100;
const GLOBAL_SUBMISSION_RATE_KEY = createHash("sha256")
  .update("testimonial:global-submissions")
  .digest("hex");

function headerValue(
  value: string | string[] | undefined
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function hasJsonContentType(req: VercelRequest): boolean {
  const contentType = headerValue(req.headers["content-type"]);
  if (!contentType) return false;
  const mediaType = contentType.split(";")[0].trim().toLowerCase();
  return mediaType === "application/json";
}

/* Reject oversized bodies before JSON parsing. Also checks the already-parsed
   body when available (e.g. chunked requests without Content-Length). Any
   body-access error is left for parseJsonBody to turn into a 400. */
function isOversizedBody(req: VercelRequest): boolean {
  const rawLength = headerValue(req.headers["content-length"]);
  if (rawLength !== undefined) {
    const length = Number(rawLength);
    if (Number.isFinite(length) && length > MAX_SUBMISSION_BODY_BYTES) {
      return true;
    }
  }
  try {
    const body: unknown = req.body;
    if (typeof body === "string") {
      return Buffer.byteLength(body, "utf8") > MAX_SUBMISSION_BODY_BYTES;
    }
    if (Buffer.isBuffer(body)) {
      return body.length > MAX_SUBMISSION_BODY_BYTES;
    }
  } catch {
    return false;
  }
  return false;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  try {
    setNoStore(res);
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
      const ip = getClientIp(req);

      // Cheap per-instance burst throttle before touching the body or DB.
      const burstLimit = checkRateLimit("testimonial:" + ip, 10, 60 * 1000);
      if (!burstLimit.allowed) {
        res.setHeader("Retry-After", String(burstLimit.retryAfterSec));
        res
          .status(429)
          .json({ error: "Too many submissions. Please try again later." });
        return;
      }

      if (!hasJsonContentType(req)) {
        res.status(415).json({ error: "Content-Type must be application/json." });
        return;
      }
      if (isOversizedBody(req)) {
        res.status(413).json({ error: "Request body is too large." });
        return;
      }

      const parsed = parseJsonBody(req);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }
      const result = validateNewTestimonial(parsed.value);
      if (result.ok === false) {
        res.status(400).json({ error: result.error });
        return;
      }
      const rawBody =
        typeof parsed.value === "object" && parsed.value !== null
          ? (parsed.value as Record<string, unknown>)
          : undefined;
      const tokenResult = validateTurnstileToken(rawBody?.turnstileToken);
      if (!tokenResult.ok) {
        res.status(400).json({ error: tokenResult.error });
        return;
      }

      // Durable per-IP throttle shared across all Vercel instances. Applied
      // after validation so malformed/tiny forms do not burn the hourly quota.
      const rateKey = createHash("sha256")
        .update("testimonial:" + ip)
        .digest("hex");
      const limit = await consumeSubmissionRateLimit(
        rateKey,
        PER_IP_SUBMISSIONS_PER_HOUR,
        60 * 60
      );
      if (!limit.allowed) {
        res.setHeader("Retry-After", String(limit.retryAfterSec));
        res
          .status(429)
          .json({ error: "Too many submissions. Please try again later." });
        return;
      }

      const verified = await verifyTurnstileToken(tokenResult.token, ip);
      if (!verified) {
        res
          .status(403)
          .json({ error: "Verification failed. Please try again." });
        return;
      }

      if (await hasRecentDuplicateTestimonial(result.value)) {
        res.status(409).json({
          error: "This feedback was already submitted recently.",
        });
        return;
      }

      // Global ceiling: even a distributed botnet cannot flood the pending
      // queue or database beyond this hourly budget.
      const globalLimit = await consumeSubmissionRateLimit(
        GLOBAL_SUBMISSION_RATE_KEY,
        GLOBAL_SUBMISSIONS_PER_HOUR,
        60 * 60
      );
      if (!globalLimit.allowed) {
        res.setHeader("Retry-After", String(globalLimit.retryAfterSec));
        res.status(503).json({
          error: "Feedback submissions are temporarily paused. Please try again later.",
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
