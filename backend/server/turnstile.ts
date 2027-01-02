/* ────────────────────────────────────────────
   Cloudflare Turnstile server-side verification.
   The widget runs on /feedback and sends a short-lived
   token with the form; we verify it against Cloudflare
   before accepting any submission. Fails closed when
   the secret is missing, the request errors, or the
   token is invalid.
   ──────────────────────────────────────────── */

const VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const VERIFY_TIMEOUT_MS = 5000;
const TOKEN_MAX_LENGTH = 2048;
const EXPECTED_ACTION = "feedback";

export type TurnstileTokenResult =
  | { ok: true; token: string }
  | { ok: false; error: string };

export function validateTurnstileToken(
  value: unknown
): TurnstileTokenResult {
  if (typeof value !== "string") {
    return {
      ok: false,
      error: "Please complete the verification and try again.",
    };
  }
  const token = value.trim();
  if (token.length === 0 || token.length > TOKEN_MAX_LENGTH) {
    return {
      ok: false,
      error: "Please complete the verification and try again.",
    };
  }
  return { ok: true, token };
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.error(
      "TURNSTILE_SECRET_KEY is not configured; rejecting submission."
    );
    return false;
  }

  const body = new URLSearchParams({
    secret,
    response: token,
  });
  if (remoteIp && remoteIp !== "unknown") {
    body.set("remoteip", remoteIp);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), VERIFY_TIMEOUT_MS);
  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error("Turnstile siteverify HTTP error:", res.status);
      return false;
    }
    const data: unknown = await res.json();
    if (typeof data !== "object" || data === null) return false;
    const record = data as Record<string, unknown>;
    return record.success === true && record.action === EXPECTED_ACTION;
  } catch (err) {
    console.error("Turnstile siteverify error:", err);
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
