/* ────────────────────────────────────────────
   Cloudflare Turnstile widget for /feedback.
   Loads the explicit-render script once, renders the
   challenge, and hands the token to the form. The
   secret key is never present here — only the public
   site key, which may be overridden via
   VITE_TURNSTILE_SITE_KEY.
   ──────────────────────────────────────────── */

import { useEffect, useRef } from "react";

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TURNSTILE_SITE_KEY =
  (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ||
  "0x4AAAAAAHOLxGmU-QIuJQj-";
const TURNSTILE_ACTION = "feedback";

interface TurnstileRenderOptions {
  sitekey: string;
  action: string;
  theme: "auto" | "light" | "dark";
  size: "normal" | "compact" | "flexible";
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
  "timeout-callback": () => void;
}

interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string;
  reset(widgetId?: string): void;
  remove(widgetId?: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_DATA_ATTR = "data-turnstile-script";
let turnstileScriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile requires a browser."));
  }
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[${SCRIPT_DATA_ATTR}="true"]`
    );
    const script = existing ?? document.createElement("script");
    script.addEventListener(
      "load",
      () => {
        if (window.turnstile) resolve(window.turnstile);
        else reject(new Error("Turnstile did not initialize."));
      },
      { once: true }
    );
    script.addEventListener(
      "error",
      () => reject(new Error("Failed to load Turnstile.")),
      { once: true }
    );
    if (!existing) {
      script.src = TURNSTILE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.setAttribute(SCRIPT_DATA_ATTR, "true");
      document.head.appendChild(script);
    }
  }).catch((err: unknown) => {
    turnstileScriptPromise = null;
    throw err;
  });

  return turnstileScriptPromise;
}

interface TurnstileWidgetProps {
  /** Increment to reset the challenge after a failed submission. */
  resetKey: number;
  onVerify: (token: string) => void;
  onExpire: () => void;
  onLoadError: () => void;
}

export default function TurnstileWidget({
  resetKey,
  onVerify,
  onExpire,
  onLoadError,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const resetKeyRef = useRef(resetKey);
  const callbacksRef = useRef({ onVerify, onExpire, onLoadError });

  useEffect(() => {
    callbacksRef.current = { onVerify, onExpire, onLoadError };
  }, [onVerify, onExpire, onLoadError]);

  useEffect(() => {
    let cancelled = false;
    void loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        const widgetId = api.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action: TURNSTILE_ACTION,
          theme: "auto",
          size: "flexible",
          callback: (token) => callbacksRef.current.onVerify(token),
          "expired-callback": () => callbacksRef.current.onExpire(),
          "error-callback": () => callbacksRef.current.onLoadError(),
          "timeout-callback": () => callbacksRef.current.onExpire(),
        });
        widgetIdRef.current = widgetId;
      })
      .catch(() => {
        if (!cancelled) callbacksRef.current.onLoadError();
      });

    return () => {
      cancelled = true;
      const widgetId = widgetIdRef.current;
      widgetIdRef.current = null;
      if (widgetId !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          /* Widget may already be gone after a strict-mode remount. */
        }
      }
    };
  }, []);

  useEffect(() => {
    if (resetKey === resetKeyRef.current) return;
    resetKeyRef.current = resetKey;
    const widgetId = widgetIdRef.current;
    if (widgetId !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetId);
      } catch {
        /* The next render will re-create the widget if needed. */
      }
    }
  }, [resetKey]);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Human verification"
      className="w-full min-h-[65px] flex items-center justify-center"
    />
  );
}
