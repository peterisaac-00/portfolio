/* ────────────────────────────────────────────
   Postgres data access for testimonials.
   Reads the active PostgreSQL connection string from the
   environment. Neon integrations can expose a project-prefixed
   variable such as test_POSTGRES_URL, while manual setups use
   POSTGRES_URL or DATABASE_URL.

   Serverless notes:
   - The pool is cached on globalThis so warm invocations
     reuse connections instead of reconnecting every time.
   - max: 1 keeps a single client per function instance.
   - ensureSchema() runs CREATE TABLE IF NOT EXISTS lazily
     (cached promise), so the first deploy works without a
     separate migration step. The canonical schema also lives
     in db/schema.sql for review / local setup.
   ──────────────────────────────────────────── */

import { randomUUID } from "crypto";
import { Pool, type QueryResult } from "pg";
import type { TestimonialStatus, ValidTestimonialInput } from "./validation.js";

export interface DbTestimonial {
  id: string;
  name: string;
  company?: string;
  avatar: string;
  overallRating: number;
  professionalismRating: number;
  qualityRating: number;
  communicationRating: number;
  recommend: boolean;
  message: string;
  status: TestimonialStatus;
  createdAt: string;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS testimonials (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT,
  avatar TEXT NOT NULL,
  overall_rating SMALLINT NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  professionalism_rating SMALLINT NOT NULL CHECK (professionalism_rating BETWEEN 1 AND 5),
  quality_rating SMALLINT NOT NULL CHECK (quality_rating BETWEEN 1 AND 5),
  communication_rating SMALLINT NOT NULL CHECK (communication_rating BETWEEN 1 AND 5),
  recommend BOOLEAN NOT NULL,
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 1000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS testimonials_status_created_idx
  ON testimonials (status, created_at DESC);
ALTER TABLE testimonials
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
UPDATE testimonials
  SET approved_at = created_at
  WHERE status = 'approved' AND approved_at IS NULL;
CREATE INDEX IF NOT EXISTS testimonials_approved_order_idx
  ON testimonials (approved_at ASC, created_at ASC, id ASC)
  WHERE status = 'approved';
CREATE TABLE IF NOT EXISTS testimonial_submission_limits (
  rate_key TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  attempt_count INTEGER NOT NULL CHECK (attempt_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS admin_login_limits (
  rate_key TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  attempt_count INTEGER NOT NULL CHECK (attempt_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

declare global {
  var __portfolioPgPool: Pool | undefined;
}

/* Opportunistically prune old rate-limit rows (at most once per hour per
   instance) so the durable limit tables cannot grow without bound. Windows
   are at most one hour, so rows untouched for a day are safe to remove. */
const RATE_LIMIT_PRUNE_INTERVAL_MS = 60 * 60 * 1000;
const RATE_LIMIT_ROW_TTL_HOURS = 24;
let nextRateLimitPruneAt = 0;

async function pruneExpiredRateLimitRows(): Promise<void> {
  const now = Date.now();
  if (now < nextRateLimitPruneAt) return;
  nextRateLimitPruneAt = now + RATE_LIMIT_PRUNE_INTERVAL_MS;
  try {
    await getPool().query(
      `DELETE FROM testimonial_submission_limits
        WHERE updated_at < now() - ($1 * interval '1 hour')`,
      [RATE_LIMIT_ROW_TTL_HOURS]
    );
    await getPool().query(
      `DELETE FROM admin_login_limits
        WHERE updated_at < now() - ($1 * interval '1 hour')`,
      [RATE_LIMIT_ROW_TTL_HOURS]
    );
  } catch (err) {
    nextRateLimitPruneAt = 0;
    console.error("Rate-limit table prune error:", err);
  }
}

function getPool(): Pool {
  if (!globalThis.__portfolioPgPool) {
    // Vercel can retain a stale unprefixed POSTGRES_URL after a
    // Neon database is recreated. Prefer the active integration
    // variable so deleted tenants are never selected again.
    const connectionString =
      process.env.test_POSTGRES_URL ||
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.DATABASE_URL ||
      process.env.test_DATABASE_URL ||
      process.env.test_POSTGRES_PRISMA_URL;
    if (!connectionString) {
      throw new Error(
        "No PostgreSQL connection string is configured. Set POSTGRES_URL or connect a Neon database."
      );
    }
    const isProduction =
      process.env.VERCEL_ENV === "production" ||
      process.env.NODE_ENV === "production";
    const localTlsDisabled =
      process.env.POSTGRES_SSLMODE === "disable" && !isProduction;
    const postgresCa = process.env.POSTGRES_CA?.replace(/\\n/g, "\n");

    globalThis.__portfolioPgPool = new Pool({
      connectionString,
      max: 1,
      // Verify the server certificate by default. POSTGRES_CA may contain
      // a provider CA certificate; escaped newlines are accepted for Vercel
      // environment variables. Only local development may explicitly opt out.
      ssl: localTlsDisabled
        ? false
        : {
            rejectUnauthorized: true,
            ...(postgresCa ? { ca: postgresCa } : {}),
          },
    });
    // An idle-connection termination from the DB/pooler side emits
    // "error" on the pool — without a listener that is an uncaught
    // exception and crashes the whole serverless function.
    globalThis.__portfolioPgPool.on("error", (err: unknown) => {
      console.error("Unexpected pg pool error (idle client):", err);
    });
  }
  return globalThis.__portfolioPgPool;
}

let schemaPromise: Promise<void> | undefined;

export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = getPool()
      .query(SCHEMA_SQL)
      .then(
        () => undefined,
        (err: unknown) => {
          schemaPromise = undefined;
          throw err;
        }
      );
  }
  return schemaPromise;
}

function mapRow(row: QueryResult["rows"][number]): DbTestimonial {
  const item: DbTestimonial = {
    id: String(row.id),
    name: String(row.name),
    avatar: String(row.avatar),
    overallRating: Number(row.overall_rating),
    professionalismRating: Number(row.professionalism_rating),
    qualityRating: Number(row.quality_rating),
    communicationRating: Number(row.communication_rating),
    recommend: row.recommend === true,
    message: String(row.message),
    status: row.status as TestimonialStatus,
    createdAt: new Date(row.created_at).toISOString(),
  };
  if (row.company !== null && row.company !== undefined) {
    const company = String(row.company);
    if (company.length > 0) item.company = company;
  }
  return item;
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export async function createTestimonial(
  input: ValidTestimonialInput
): Promise<DbTestimonial> {
  await ensureSchema();
  const id =
    "t-" + Date.now().toString(36) + "-" + randomUUID().slice(0, 8);
  const result = await getPool().query(
    `INSERT INTO testimonials
       (id, name, company, avatar, overall_rating, professionalism_rating,
        quality_rating, communication_rating, recommend, message, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending')
     RETURNING *`,
    [
      id,
      input.name,
      input.company ?? null,
      initials(input.name),
      input.overallRating,
      input.professionalismRating,
      input.qualityRating,
      input.communicationRating,
      input.recommend,
      input.message,
    ]
  );
  return mapRow(result.rows[0]);
}

export async function consumeSubmissionRateLimit(
  rateKey: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  await ensureSchema();
  await pruneExpiredRateLimitRows();
  const result = await getPool().query(
    `INSERT INTO testimonial_submission_limits
       (rate_key, window_started_at, attempt_count)
     VALUES ($1, now(), 1)
     ON CONFLICT (rate_key) DO UPDATE SET
       attempt_count = CASE
         WHEN testimonial_submission_limits.window_started_at <= now() - ($2 * interval '1 second')
           THEN 1
         ELSE testimonial_submission_limits.attempt_count + 1
       END,
       window_started_at = CASE
         WHEN testimonial_submission_limits.window_started_at <= now() - ($2 * interval '1 second')
           THEN now()
         ELSE testimonial_submission_limits.window_started_at
       END,
       updated_at = now()
     RETURNING attempt_count,
       GREATEST(
         0,
         CEIL(EXTRACT(EPOCH FROM (window_started_at + ($2 * interval '1 second') - now())))
       )::INTEGER AS retry_after_sec`,
    [rateKey, windowSeconds]
  );
  const row = result.rows[0] as {
    attempt_count: number;
    retry_after_sec: number;
  };
  return {
    allowed: Number(row.attempt_count) <= maxAttempts,
    retryAfterSec: Number(row.retry_after_sec),
  };
}

/* Durable admin-login throttle shared across all serverless instances. */
export async function consumeLoginRateLimit(
  rateKey: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  await ensureSchema();
  await pruneExpiredRateLimitRows();
  const result = await getPool().query(
    `INSERT INTO admin_login_limits
       (rate_key, window_started_at, attempt_count)
     VALUES ($1, now(), 1)
     ON CONFLICT (rate_key) DO UPDATE SET
       attempt_count = CASE
         WHEN admin_login_limits.window_started_at <= now() - ($2 * interval '1 second')
           THEN 1
         ELSE admin_login_limits.attempt_count + 1
       END,
       window_started_at = CASE
         WHEN admin_login_limits.window_started_at <= now() - ($2 * interval '1 second')
           THEN now()
         ELSE admin_login_limits.window_started_at
       END,
       updated_at = now()
     RETURNING attempt_count,
       GREATEST(
         0,
         CEIL(EXTRACT(EPOCH FROM (window_started_at + ($2 * interval '1 second') - now())))
       )::INTEGER AS retry_after_sec`,
    [rateKey, windowSeconds]
  );
  const row = result.rows[0] as {
    attempt_count: number;
    retry_after_sec: number;
  };
  return {
    allowed: Number(row.attempt_count) <= maxAttempts,
    retryAfterSec: Number(row.retry_after_sec),
  };
}

export async function hasRecentDuplicateTestimonial(
  input: ValidTestimonialInput
): Promise<boolean> {
  await ensureSchema();
  const result = await getPool().query(
    `SELECT 1
       FROM testimonials
      WHERE lower(trim(name)) = lower(trim($1))
        AND lower(trim(coalesce(company, ''))) = lower(trim($2))
        AND lower(trim(message)) = lower(trim($3))
        AND created_at >= now() - interval '24 hours'
      LIMIT 1`,
    [input.name, input.company ?? "", input.message]
  );
  return result.rows.length > 0;
}

export async function listTestimonials(): Promise<DbTestimonial[]> {
  await ensureSchema();
  const result = await getPool().query(
    "SELECT * FROM testimonials ORDER BY created_at DESC"
  );
  return result.rows.map(mapRow);
}

export interface PublicDbTestimonial {
  id: string;
  name: string;
  company?: string;
  avatar: string;
  overallRating: number;
  recommend: boolean;
  message: string;
  status: TestimonialStatus;
  createdAt: string;
}

function mapPublicRow(row: QueryResult["rows"][number]): PublicDbTestimonial {
  const item: PublicDbTestimonial = {
    id: String(row.id),
    name: String(row.name),
    avatar: String(row.avatar),
    overallRating: Number(row.overall_rating),
    recommend: row.recommend === true,
    message: String(row.message),
    status: row.status as TestimonialStatus,
    createdAt: new Date(row.created_at).toISOString(),
  };
  if (row.company !== null && row.company !== undefined) {
    const company = String(row.company);
    if (company.length > 0) item.company = company;
  }
  return item;
}

export async function listApprovedTestimonials(): Promise<PublicDbTestimonial[]> {
  await ensureSchema();
  // Explicit public column list: never expose the private category ratings
  // or future internal columns on the unauthenticated endpoint.
  const result = await getPool().query(
    `SELECT id, name, company, avatar, overall_rating, recommend, message,
            status, created_at
       FROM testimonials
      WHERE status = 'approved'
      ORDER BY approved_at ASC NULLS LAST, created_at ASC, id ASC`
  );
  return result.rows.map(mapPublicRow);
}

export async function updateTestimonialStatus(
  id: string,
  status: TestimonialStatus
): Promise<DbTestimonial | null> {
  await ensureSchema();
  const result = await getPool().query(
    `UPDATE testimonials
     SET status = $2,
         approved_at = CASE
           WHEN $2 = 'approved' THEN COALESCE(approved_at, now())
           ELSE NULL
         END
     WHERE id = $1
     RETURNING *`,
    [id, status]
  );
  if (result.rows.length === 0) return null;
  return mapRow(result.rows[0]);
}

export async function deleteTestimonial(id: string): Promise<boolean> {
  await ensureSchema();
  const result = await getPool().query(
    "DELETE FROM testimonials WHERE id = $1",
    [id]
  );
  return (result.rowCount ?? 0) > 0;
}
