import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  fetchApprovedTestimonials,
  getApprovedTestimonials,
  type Testimonial,
} from "../../../services/testimonials";

/* ────────────────────────────────────────────
   Client testimonial carousel — public display cards
   on the main single-scrolling page, between Projects
   and Contact.

   Data comes from the shared backend (GET
   /api/testimonials/approved) — only entries Peter has
   approved are ever shown.    The section distinguishes loading, empty, error, and approved
   content while preserving a stable, reserved display area.
   Read-only: overall rating only (the
   four category ratings stay private for Peter's review),
   recommend badge when applicable, no buttons/links/CTAs.

   It uses the same surface tokens, radius, and restrained
   shadow depth as the private /feedback card.
   Passive content: never steals keyboard focus.
   ──────────────────────────────────────────── */

export interface ClientTestimonial {
  id: string;
  name: string;
  /** Company / role, e.g. "Product Manager, TechFlow". */
  company: string;
  overall: number;
  recommend: boolean;
  message: string;
}

/* Display model → API model mapping. */
function toClientTestimonial(t: Testimonial): ClientTestimonial {
  return {
    id: t.id,
    name: t.name,
    company: t.company ?? "",
    overall: t.overallRating,
    recommend: t.recommend,
    message: t.message,
  };
}

async function loadApprovedTestimonials(): Promise<ClientTestimonial[]> {
  const items = await fetchApprovedTestimonials();
  return getApprovedTestimonials(items).map(toClientTestimonial);
}

/* Read-only overall-rating stars (public card shows only
   the Overall Experience rating — keep it simple). */
function OverallStars({ value }: { value: number }) {
  const safe = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span
      role="img"
      aria-label={`Rated ${safe} out of 5 stars`}
      className="text-xl leading-none tracking-[0.2em]"
      style={{ color: "var(--accent-green)" }}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          style={i < safe ? undefined : { opacity: 0.3 }}
        >
          ★
        </span>
      ))}
    </span>
  );
}

function TestimonialCard({ t }: { t: ClientTestimonial }) {
  return (
    <div className="grid w-full grid-cols-1 items-center gap-8 text-left sm:grid-cols-[minmax(0,1fr)_205px] sm:gap-9">
      <blockquote className="min-w-0">
        <span
          aria-hidden="true"
          className="block h-11 font-serif leading-none select-none"
          style={{
            fontSize: 64,
            color: "var(--accent-green)",
            opacity: 0.85,
          }}
        >
          &ldquo;
        </span>
        <p
          className="mt-3 text-lg font-medium italic leading-relaxed sm:text-xl"
          style={{ color: "var(--text-primary)" }}
        >
          {t.message}
        </p>
      </blockquote>
      <aside
        aria-label="Client details"
        className="flex flex-col items-start justify-center border-t pt-6 sm:min-h-[210px] sm:border-l sm:border-t-0 sm:pt-0 sm:pl-7"
        style={{ borderColor: "var(--border)" }}
      >
        <p
          className="font-semibold text-[15px]"
          style={{ color: "var(--text-primary)" }}
        >
          {t.name}
        </p>
        {t.company.length > 0 && (
          <p
            className="mt-1 text-sm"
            style={{ color: "var(--text-secondary)" }}
          >
            {t.company}
          </p>
        )}
        <div className="mt-6">
          <OverallStars value={t.overall} />
        </div>
        {t.recommend && (
          <div
            className="mt-5 inline-flex items-center gap-2 text-xs font-semibold leading-relaxed"
            style={{ color: "var(--accent-green)" }}
          >
            <svg
              aria-hidden="true"
              className="h-[18px] w-[18px] shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <circle cx="12" cy="12" r="10" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m8 12 2.5 2.5L16.5 8.5"
              />
            </svg>
            <span>Recommends working with Peter</span>
          </div>
        )}
      </aside>
    </div>
  );
}

function TestimonialCarousel({
  testimonials,
  activeIndex,
  onSelect,
}: {
  testimonials: ClientTestimonial[];
  activeIndex: number;
  onSelect: (id: string) => void;
}) {
  const active = testimonials[activeIndex];
  if (!active) return null;

  const selectOffset = (offset: number, focus = false) => {
    const nextIndex =
      (activeIndex + offset + testimonials.length) % testimonials.length;
    onSelect(testimonials[nextIndex].id);
    if (focus) {
      const buttons = document.querySelectorAll<HTMLButtonElement>(
        '[data-testimonial-dot="true"]'
      );
      buttons[nextIndex]?.focus();
    }
  };

  const onDotKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      selectOffset(1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      selectOffset(-1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectOffset(-activeIndex, true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectOffset(testimonials.length - 1 - activeIndex, true);
    }
  };

  return (
    <div className="w-full">
      <div className="relative w-full pb-3">
        {testimonials.length > 1 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-3 top-3 -bottom-4 rounded-2xl border opacity-50"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--accent-green)",
            }}
          />
        )}
        {testimonials.length > 2 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-1.5 top-1 -bottom-2 rounded-2xl border opacity-70"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--accent-green)",
            }}
          />
        )}
        <article
          id="testimonial-active-slide"
          aria-label={`Feedback ${activeIndex + 1} of ${testimonials.length}`}
          aria-roledescription="slide"
          className="relative z-10 flex min-h-[420px] w-full items-center rounded-2xl border px-7 py-9 sm:px-14"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <TestimonialCard t={active} />
        </article>
      </div>
      {testimonials.length > 1 && (
        <div
          role="group"
          aria-label="Choose feedback"
          className="mt-4 flex justify-center"
        >
          {testimonials.map((testimonial, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={testimonial.id}
                type="button"
                data-testimonial-dot="true"
                aria-label={`Show feedback ${index + 1} of ${testimonials.length}`}
                aria-pressed={isActive}
                aria-controls="testimonial-active-slide"
                onClick={() => onSelect(testimonial.id)}
                onKeyDown={onDotKeyDown}
                className="grid min-h-11 min-w-11 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 rounded-full transition-all duration-200 motion-reduce:transition-none ${
                    isActive ? "w-6" : "w-2.5"
                  }`}
                  style={{
                    backgroundColor: isActive
                      ? "var(--accent-green)"
                      : "var(--border)",
                  }}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* Background refreshes (window focus / tab visibility / bfcache) are
   throttled so rapid tab switching does not hammer the API. The CDN
   edge caches approved responses for 60s anyway. */
const BACKGROUND_REFRESH_MS = 2 * 60 * 1000;

export default function Testimonials() {
  const [loadState, setLoadState] = useState<
    "loading" | "success" | "empty" | "error"
  >("loading");
  const [testimonials, setTestimonials] = useState<ClientTestimonial[]>([]);
  const [activeTestimonialId, setActiveTestimonialId] = useState<string | null>(
    null
  );
  const [retryAttempt, setRetryAttempt] = useState(0);
  const lastLoadedAtRef = useRef(0);
  const foundActiveIndex = testimonials.findIndex(
    (testimonial) => testimonial.id === activeTestimonialId
  );
  const activeIndex = foundActiveIndex >= 0 ? foundActiveIndex : 0;

  /* Initial load (or explicit retry): show loading/error states. */
  useEffect(() => {
    let cancelled = false;

    loadApprovedTestimonials()
      .then((result) => {
        if (cancelled) return;
        lastLoadedAtRef.current = Date.now();
        setTestimonials(result);
        setActiveTestimonialId(result[0]?.id ?? null);
        setLoadState(result.length > 0 ? "success" : "empty");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [retryAttempt]);

  /* Returning to the portfolio tab/window (or restoring it from the
     back/forward cache) silently checks for newly approved feedback.
     A transient failure keeps the last visible state. */
  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    const refresh = (force = false) => {
      if (inFlight || document.visibilityState !== "visible") return;
      if (
        !force &&
        Date.now() - lastLoadedAtRef.current < BACKGROUND_REFRESH_MS
      ) {
        return;
      }
      inFlight = true;
      loadApprovedTestimonials()
        .then((result) => {
          if (cancelled) return;
          lastLoadedAtRef.current = Date.now();
          setTestimonials(result);
          setActiveTestimonialId((current) =>
            current && result.some((item) => item.id === current)
              ? current
              : (result[0]?.id ?? null)
          );
          setLoadState(result.length > 0 ? "success" : "empty");
        })
        .catch(() => {
          /* Keep existing content on a background refresh failure. */
        })
        .finally(() => {
          inFlight = false;
        });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) refresh(true);
    };
    const onFocus = () => refresh();

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onPageShow);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="relative py-28 overflow-hidden"
      style={{ backgroundColor: "var(--page-bg)", scrollMarginTop: "72px" }}
    >
      <h2 id="testimonials-heading" className="sr-only">
        Client testimonials
      </h2>

      <div className="relative z-10 flex justify-center px-6">
        <div
          aria-busy={loadState === "loading"}
          aria-live="polite"
          className="w-full"
          style={{ maxWidth: 810 }}
        >
          {loadState === "success" && testimonials.length > 0 ? (
            <TestimonialCarousel
              testimonials={testimonials}
              activeIndex={activeIndex}
              onSelect={setActiveTestimonialId}
            />
          ) : (
            <div
              className="flex min-h-[420px] w-full flex-col items-center justify-center rounded-2xl border px-7 py-9 text-center sm:px-14"
              style={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--border)",
              }}
            >
              {loadState === "loading" && (
                <p role="status" className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
                  Loading testimonials…
                </p>
              )}
              {loadState === "empty" && (
                <>
                  <p className="text-lg sm:text-xl font-semibold" style={{ color: "var(--text-primary)" }}>
                    Testimonials coming soon
                  </p>
                  <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                    Approved client feedback will appear here.
                  </p>
                </>
              )}
              {loadState === "error" && (
                <>
                  <p role="alert" className="text-lg sm:text-xl font-semibold" style={{ color: "var(--text-primary)" }}>
                    Testimonials are temporarily unavailable.
                  </p>
                  <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                    Please try again.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTestimonials([]);
                      setActiveTestimonialId(null);
                      setLoadState("loading");
                      setRetryAttempt((current) => current + 1);
                    }}
                    className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-green-200 px-5 font-semibold text-green-800 hover:bg-green-50 dark:border-green-900 dark:text-green-400 dark:hover:bg-green-900/20"
                  >
                    Try again
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
