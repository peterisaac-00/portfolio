import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ApiError, submitTestimonial } from "../../services/testimonials";

/* ────────────────────────────────────────────
   /feedback — private, unlisted client feedback page.
   NOT linked from the navbar, homepage, Testimonials
   section, or any other page. No public entry point:
   clients receive this URL directly as a private link.
   No site navbar/footer — just the entrance animation
   and the form card, centered on the page.

   Entrance: a small green dot fades/scales in, pulses
   once, then morphs (shared layoutId — the dot IS the
   card) into the full form card. Inner content fades in
   after the box is ~80% grown so text never squishes.
   prefers-reduced-motion skips the morph entirely.
   ──────────────────────────────────────────── */

const MESSAGE_MAX = 1000;
const MESSAGE_WARN_AT = 900;
/* Dot presence before morph (spec: ~600–800ms).
   Must outlast the 700ms dot entrance animation: switching while
   its scale/opacity is still animating makes Framer Motion measure
   the card mid-pulse and leave the whole card scaled/offset. */
const EXPAND_DELAY_MS = 750;
/* Inner content waits until the box is ~80% grown. */
const CONTENT_DELAY_S = 0.4;
/* Smooth, confident spring — high damping, low bounce. */
const MORPH_TRANSITION = {
  type: "spring" as const,
  stiffness: 260,
  damping: 32,
};

interface RatingQuestion {
  key: "overall" | "professionalism" | "quality" | "communication";
  title: string;
}

const RATING_QUESTIONS: RatingQuestion[] = [
  {
    key: "overall",
    title: "Overall Experience",
  },
  {
    key: "professionalism",
    title: "Professionalism",
  },
  {
    key: "quality",
    title: "Work Quality",
  },
  {
    key: "communication",
    title: "Communication",
  },
];

/* ────────────────────────────────────────────
   Reveal — inner content fade/slide. Staggered by the
   caller (~100ms steps) so nothing renders mid-morph.
   Renders statically when reduced motion is requested.
   ──────────────────────────────────────────── */
function Reveal({
  delay,
  children,
}: {
  delay: number;
  children: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <>{children}</>;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

/* ────────────────────────────────────────────
   BackToPortfolio — visible link back to the main site.
   The project uses a minimal pathname router (see
   main.tsx: plain <a href> navigation, no react-router),
   so a declarative anchor matches the existing Admin
   "Back to portfolio" pattern without adding deps.
   Semantic <a>, keyboard operable, visible focus ring,
   arrow flips in RTL via rtl:rotate-180.
   ──────────────────────────────────────────── */
function BackToPortfolio({ variant = "subtle" }: { variant?: "subtle" | "primary" }) {
  if (variant === "primary") {
    return (
      <a
        href="/"
        aria-label="Back to portfolio"
        className="inline-flex min-h-[44px] items-center justify-center gap-2 px-8 py-3 rounded-full text-sm font-semibold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          backgroundColor: "var(--accent-green)",
          color: "var(--surface)",
          outlineColor: "var(--accent-green)",
        }}
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4 rtl:rotate-180"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10 19l-7-7m0 0l7-7m-7 7h18"
          />
        </svg>
        Back to Portfolio
      </a>
    );
  }
  return (
    <a
      href="/"
      aria-label="Back to portfolio"
      className="inline-flex min-h-[44px] items-center gap-2 px-2 py-2 text-xs font-mono tracking-widest uppercase transition-colors duration-300 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{
        color: "var(--text-secondary)",
        outlineColor: "var(--accent-green)",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = "var(--accent-green)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = "var(--text-secondary)";
      }}
    >
      <svg
        aria-hidden="true"
        className="h-4 w-4 rtl:rotate-180"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10 19l-7-7m0 0l7-7m-7 7h18"
        />
      </svg>
      Back to portfolio
    </a>
  );
}

/* ────────────────────────────────────────────
   StarRating — reusable (one component, 4 instances).
   Interactive + keyboard accessible: Tab reaches the
   group (roving tabindex), Arrow keys change the rating
   and move focus, Enter/Space activates via the native
   button. Each star announces e.g.
   "Rate Professionalism 4 out of 5 stars".
   ──────────────────────────────────────────── */
function StarRating({
  value,
  onChange,
  label,
  invalid,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
  invalid: boolean;
}) {
  const [hover, setHover] = useState(0);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shown = hover || value;

  const focusStar = (s: number) => {
    btnRefs.current[s - 1]?.focus();
  };

  const handleGroupKeyDown = (e: React.KeyboardEvent) => {
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      next = value >= 5 ? 5 : value + 1;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      next = value <= 1 ? (value === 0 ? 0 : 1) : value - 1;
    } else if (e.key === "Home") {
      next = 1;
    } else if (e.key === "End") {
      next = 5;
    }
    if (next !== null && next !== 0) {
      e.preventDefault();
      onChange(next);
      focusStar(next);
    } else if (next === 0) {
      e.preventDefault();
    }
  };

  return (
    <div
      className="flex items-center gap-0 min-[360px]:gap-1"
      role="radiogroup"
      aria-label={label}
      aria-invalid={invalid}
      onMouseLeave={() => setHover(0)}
      onKeyDown={handleGroupKeyDown}
    >
      {[1, 2, 3, 4, 5].map((s) => {
        const filled = s <= shown;
        /* Roving tabindex: the selected star (or star 1 when
           unrated) is the single Tab stop; arrows move within. */
        const tabStop = value === 0 ? s === 1 : value === s;
        return (
          <button
            key={s}
            ref={(el) => {
              btnRefs.current[s - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === s}
            aria-label={`Rate ${label} ${s} out of 5 stars`}
            tabIndex={tabStop ? 0 : -1}
            onMouseEnter={() => setHover(s)}
            onFocus={() => setHover(s)}
            onBlur={() => setHover(0)}
            onClick={() => onChange(s)}
            className="w-10 h-11 min-[360px]:w-11 shrink-0 inline-grid place-items-center text-2xl leading-none transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ outlineColor: "var(--accent-green)" }}
          >
            <span
              aria-hidden="true"
              style={
                filled
                  ? { color: "var(--accent-green)" }
                  : { color: "var(--text-secondary)" }
              }
            >
              ★
            </span>
          </button>
        );
      })}
      {value > 0 && (
        <span
          className="ml-1 min-[360px]:ml-2 text-xs font-mono"
          style={{ color: "var(--text-secondary)" }}
        >
          {value}/5
        </span>
      )}
    </div>
  );
}

type Recommend = "yes" | "unsure" | null;

export default function FeedbackPage() {
  const reduceMotion = useReducedMotion();
  /* Entrance phase: false = green dot, true = full card.
     Reduced motion starts expanded (plain fade instead). */
  const [expanded, setExpanded] = useState(() => reduceMotion === true);
  const [submitted, setSubmitted] = useState(false);

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [ratings, setRatings] = useState<Record<RatingQuestion["key"], number>>({
    overall: 0,
    professionalism: 0,
    quality: 0,
    communication: 0,
  });
  const [recommend, setRecommend] = useState<Recommend>(null);
  const [message, setMessage] = useState("");
  const [permission, setPermission] = useState(false);
  const [website, setWebsite] = useState("");
  const formStartedAtRef = useRef<number | null>(null);
  const [touched, setTouched] = useState({
    name: false,
    ratings: false,
    recommend: false,
    message: false,
    permission: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const cardTitleRef = useRef<HTMLHeadingElement>(null);
  const successTitleRef = useRef<HTMLHeadingElement>(null);
  const recommendYesRef = useRef<HTMLButtonElement>(null);
  const recommendUnsureRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    formStartedAtRef.current = Date.now();
  }, []);

  /* Unlisted page: noindex/nofollow + descriptive title. */
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Share Your Experience — Peter Isaac";
    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    let created = false;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
      created = true;
    }
    const prevContent = meta.content;
    meta.content = "noindex, nofollow";
    return () => {
      document.title = prevTitle;
      if (created) meta.remove();
      else meta.content = prevContent;
    };
  }, []);

  /* Dot presence (~750ms incl. pulse) then morph to card.
     The timer only starts once fonts are ready AND the browser
     has committed an idle frame, so the morph never starts
     mid-font-swap or mid-paint on a fresh page load. */
  useEffect(() => {
    if (reduceMotion || expanded) return;
    let cancelled = false;
    let cleanupTimer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        if (cancelled) return;
        const t = setTimeout(
          () => !cancelled && setExpanded(true),
          EXPAND_DELAY_MS
        );
        cleanupTimer = t;
      });
    };
    if (document.fonts?.ready) {
      document.fonts.ready.then(start);
    } else {
      start();
    }
    return () => {
      cancelled = true;
      if (cleanupTimer) clearTimeout(cleanupTimer);
    };
  }, [reduceMotion, expanded]);

  /* Move focus into the card once the entrance completes. */
  useEffect(() => {
    if (!expanded) return;
    const delay = reduceMotion ? 150 : 650;
    const t = setTimeout(() => {
      (submitted ? successTitleRef : cardTitleRef).current?.focus({
        preventScroll: true,
      });
    }, delay);
    return () => clearTimeout(t);
  }, [expanded, submitted, reduceMotion]);

  /* Focus the success state when it replaces the form. */
  useEffect(() => {
    if (submitted) {
      const t = setTimeout(
        () => successTitleRef.current?.focus({ preventScroll: true }),
        reduceMotion ? 50 : 350
      );
      return () => clearTimeout(t);
    }
  }, [submitted, reduceMotion]);

  /* ── Validation (inline errors, no alert()) ── */
  const nameError =
    name.trim().length === 0 ? "Please enter your name." : null;
  const ratingsError = RATING_QUESTIONS.some((q) => ratings[q.key] === 0)
    ? "Please rate all four areas."
    : null;
  const recommendError =
    recommend === null ? "Please choose an option." : null;
  const messageError =
    message.trim().length === 0
      ? "Please share a few words about your experience."
      : null;
  const permissionError = !permission
    ? "Please confirm you're happy for your feedback to be displayed."
    : null;

  const isValid = !(
    nameError ||
    ratingsError ||
    recommendError ||
    messageError ||
    permissionError
  );

  const touch = (field: keyof typeof touched) =>
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));

  const setRating = (key: RatingQuestion["key"], v: number) => {
    setRatings((prev) => ({ ...prev, [key]: v }));
    touch("ratings");
  };

  const handleRecommendKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const next: Recommend = recommend === "yes" ? "unsure" : "yes";
      setRecommend(next);
      touch("recommend");
      (next === "yes" ? recommendYesRef : recommendUnsureRef).current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || submitting) {
      setTouched({
        name: true,
        ratings: true,
        recommend: true,
        message: true,
        permission: true,
      });
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    const formStartedAt = formStartedAtRef.current ?? Date.now();
    void (async () => {
      try {
        await submitTestimonial({
          name: name.trim(),
          company: company.trim(),
          overallRating: ratings.overall,
          professionalismRating: ratings.professionalism,
          qualityRating: ratings.quality,
          communicationRating: ratings.communication,
          recommend: recommend === "yes",
          message: message.trim(),
          website,
          formStartedAt,
        });
        setSubmitted(true);
      } catch (err) {
        setSubmitError(
          err instanceof ApiError && err.message
            ? err.message
            : "Couldn't submit your feedback. Please try again."
        );
      } finally {
        setSubmitting(false);
      }
    })();
  };

  const messageCount = message.length;
  const messageNearLimit = messageCount > MESSAGE_WARN_AT;

  const errorStyle = {
    color: "var(--error)",
  } as const;

  /* ── Card body (form or success) ── */
  const cardBody = submitted ? (
    <div className="text-center py-6">
      <Reveal delay={reduceMotion ? 0 : 0.1}>
        <motion.div
          className="mx-auto mb-6 flex items-center justify-center rounded-full"
          style={{
            width: 56,
            height: 56,
            backgroundColor: "var(--accent-green)",
          }}
          initial={reduceMotion ? { opacity: 0 } : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={
            reduceMotion
              ? { duration: 0.2 }
              : { type: "spring", stiffness: 300, damping: 20, delay: 0.1 }
          }
        >
          <svg
            className="h-7 w-7"
            style={{ color: "var(--surface)" }}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
            aria-hidden="true"
          >
            <motion.path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 13l4 4L19 7"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={
                reduceMotion ? { duration: 0 } : { duration: 0.4, delay: 0.3 }
              }
            />
          </svg>
        </motion.div>
      </Reveal>
      <Reveal delay={reduceMotion ? 0 : 0.2}>
        <h1
          ref={successTitleRef}
          tabIndex={-1}
          className="text-2xl sm:text-3xl font-bold outline-none"
          style={{ color: "var(--text-primary)" }}
        >
          Thanks for your feedback!
        </h1>
      </Reveal>
      <Reveal delay={reduceMotion ? 0 : 0.3}>
        <p
          className="mt-3 text-[15px] leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          Your feedback goes to review before appearing publicly.
        </p>
      </Reveal>
    </div>
  ) : (
    <form noValidate onSubmit={handleSubmit} aria-label="Feedback form">
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[10000px] h-px w-px overflow-hidden"
      />
      <Reveal delay={reduceMotion ? 0 : CONTENT_DELAY_S}>
        <div className="mb-6">
          <h1
            ref={cardTitleRef}
            tabIndex={-1}
            className="text-2xl sm:text-3xl font-bold mb-2 outline-none"
            style={{ color: "var(--text-primary)" }}
          >
            Share Your Experience
          </h1>
          <p
            className="text-sm sm:text-[15px] leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Tell Peter what worked, what could improve, and whether you&apos;d recommend him.
          </p>
        </div>
      </Reveal>

      <div className="space-y-6">
        {/* 1–2. Name + company */}
        <Reveal delay={reduceMotion ? 0 : CONTENT_DELAY_S + 0.1}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="fb-name"
                className="block text-sm font-semibold mb-2"
                style={{ color: "var(--text-primary)" }}
              >
                Your Name *
              </label>
              <input
                id="fb-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => touch("name")}
                placeholder="Enter your name"
                required
                aria-required="true"
                aria-invalid={touched.name && Boolean(nameError)}
                className="w-full min-w-0 px-3 min-[360px]:px-4 py-3 rounded-xl text-base sm:text-[15px] transition focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: "var(--input-bg)",
                  border: "1px solid var(--border)",
                  color: "var(--text-primary)",
                  ["--tw-ring-color" as string]: "var(--accent-green)",
                }}
              />
              {touched.name && nameError && (
                <p className="mt-2 text-xs font-mono" role="alert" style={errorStyle}>
                  {nameError}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="fb-company"
                className="block text-sm font-semibold mb-2"
                style={{ color: "var(--text-primary)" }}
              >
                Company / Project (optional)
              </label>
              <input
                id="fb-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Company or project name"
                className="w-full min-w-0 px-3 min-[360px]:px-4 py-3 rounded-xl text-base sm:text-[15px] transition focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: "var(--input-bg)",
                  border: "1px solid var(--border)",
                  color: "var(--text-primary)",
                  ["--tw-ring-color" as string]: "var(--accent-green)",
                }}
              />
            </div>
          </div>
        </Reveal>

        {/* 3. Ratings */}
        <Reveal delay={reduceMotion ? 0 : CONTENT_DELAY_S + 0.2}>
          <div>
            <h2
              className="text-sm font-semibold mb-3"
              style={{ color: "var(--text-primary)" }}
            >
              Your Ratings *
            </h2>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4"
            >
              {RATING_QUESTIONS.map((q) => (
                <div key={q.key}>
                  <p
                    className="text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {q.title}
                  </p>
                  <StarRating
                    value={ratings[q.key]}
                    onChange={(v) => setRating(q.key, v)}
                    label={q.title}
                    invalid={touched.ratings && ratings[q.key] === 0}
                  />
                </div>
              ))}
            </div>
            {touched.ratings && ratingsError && (
              <p className="mt-2 text-xs font-mono" role="alert" style={errorStyle}>
                {ratingsError}
              </p>
            )}
          </div>
        </Reveal>

        {/* 4. Recommend toggle */}
        <Reveal delay={reduceMotion ? 0 : CONTENT_DELAY_S + 0.3}>
          <div>
            <h2
              className="text-sm font-semibold mb-4"
              style={{ color: "var(--text-primary)" }}
              id="fb-recommend-label"
            >
              Would you recommend working with Peter? *
            </h2>
            <div
              className="p-1 rounded-xl flex gap-1"
              role="radiogroup"
              aria-labelledby="fb-recommend-label"
              aria-invalid={touched.recommend && Boolean(recommendError)}
              onKeyDown={handleRecommendKeyDown}
              style={{
                backgroundColor: "var(--input-bg)",
                border: "1px solid var(--border)",
              }}
            >
              {(
                [
                  { value: "yes", label: "Yes, definitely" },
                  { value: "unsure", label: "Not sure" },
                ] as const
              ).map((opt) => {
                const selected = recommend === opt.value;
                return (
                  <button
                    key={opt.value}
                    ref={opt.value === "yes" ? recommendYesRef : recommendUnsureRef}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setRecommend(opt.value);
                      touch("recommend");
                    }}
                    onBlur={() => touch("recommend")}
                    className="flex-1 min-w-0 min-h-11 px-2 min-[360px]:px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center text-center leading-snug whitespace-normal min-[320px]:whitespace-nowrap transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={
                      selected
                        ? {
                            backgroundColor: "var(--accent-green)",
                            color: "var(--surface)",
                            outlineColor: "var(--accent-green)",
                          }
                        : {
                            color: "var(--text-secondary)",
                            outlineColor: "var(--accent-green)",
                          }
                    }
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {touched.recommend && recommendError && (
              <p className="mt-2 text-xs font-mono" role="alert" style={errorStyle}>
                {recommendError}
              </p>
            )}
          </div>
        </Reveal>

        {/* 5. Written feedback */}
        <Reveal delay={reduceMotion ? 0 : CONTENT_DELAY_S + 0.4}>
          <div>
            <div className="flex items-baseline justify-between gap-3 mb-2">
              <label
                htmlFor="fb-message"
                className="text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Tell me about your experience *
              </label>
              <span
                className="text-xs font-mono shrink-0"
                aria-live="polite"
                style={{
                  color: messageNearLimit
                    ? "var(--warning)"
                    : "var(--text-secondary)",
                }}
              >
                {messageCount}/{MESSAGE_MAX}
              </span>
            </div>
            <textarea
              id="fb-message"
              value={message}
              onChange={(e) =>
                setMessage(e.target.value.slice(0, MESSAGE_MAX))
              }
              onBlur={() => touch("message")}
              placeholder="What did you enjoy about working with me? How was the process or final result?"
              rows={3}
              maxLength={MESSAGE_MAX}
              required
              aria-required="true"
              aria-invalid={touched.message && Boolean(messageError)}
              aria-describedby="fb-message-count"
              className="w-full min-w-0 px-3 min-[360px]:px-4 py-3 rounded-xl text-base sm:text-[15px] leading-relaxed transition resize-y min-h-32 min-[360px]:min-h-28 focus:outline-none focus:ring-2"
              style={{
                backgroundColor: "var(--input-bg)",
                border: "1px solid var(--border)",
                color: "var(--text-primary)",
                ["--tw-ring-color" as string]: "var(--accent-green)",
              }}
            />
            <span id="fb-message-count" className="sr-only">
              {messageCount} out of {MESSAGE_MAX} characters used
            </span>
            {touched.message && messageError && (
              <p className="mt-2 text-xs font-mono" role="alert" style={errorStyle}>
                {messageError}
              </p>
            )}
          </div>
        </Reveal>

        {/* 6. Permission */}
        <Reveal delay={reduceMotion ? 0 : CONTENT_DELAY_S + 0.5}>
          <div>
            <label htmlFor="fb-permission" className="min-h-11 flex items-start gap-3 cursor-pointer">
              <input
                id="fb-permission"
                type="checkbox"
                checked={permission}
                onChange={(e) => {
                  setPermission(e.target.checked);
                  touch("permission");
                }}
                onBlur={() => touch("permission")}
                required
                aria-required="true"
                aria-invalid={touched.permission && Boolean(permissionError)}
                className="mt-0.5 w-6 h-6 shrink-0 cursor-pointer"
                style={{ accentColor: "var(--accent-green)" }}
              />
              <span
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                I agree to have my feedback displayed on Peter&apos;s portfolio.
              </span>
            </label>
            {touched.permission && permissionError && (
              <p className="mt-2 text-xs font-mono" role="alert" style={errorStyle}>
                {permissionError}
              </p>
            )}
          </div>
        </Reveal>

        {/* 7–8. Submit + helper */}
        <Reveal delay={reduceMotion ? 0 : CONTENT_DELAY_S + 0.6}>
          <div className="pt-2">
            <button
              type="submit"
              disabled={!isValid || submitting}
              aria-busy={submitting}
              className="w-full min-h-11 sm:w-auto px-8 py-3 rounded-full text-sm font-semibold transition-colors duration-300 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                backgroundColor: "var(--accent-green)",
                color: "var(--surface)",
                opacity: !isValid || submitting ? 0.55 : 1,
                outlineColor: "var(--accent-green)",
              }}
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-block w-4 h-4 rounded-full border-2 border-t-transparent animate-spin"
                    style={{ borderColor: "var(--surface)", borderTopColor: "transparent" }}
                  />
                  Submitting…
                </span>
              ) : (
                "Submit Feedback"
              )}
            </button>
            {submitError && (
              <p className="mt-2 text-xs font-mono" role="alert" style={errorStyle}>
                {submitError}
              </p>
            )}
          </div>
        </Reveal>
      </div>
    </form>
  );

  return (
    <main
      className="relative min-h-screen flex items-center justify-center antialiased overflow-x-clip"
      style={{ backgroundColor: "var(--page-bg)", minHeight: "100dvh" }}
    >
      {/* Mobile: tighter side padding below 360px gives the card enough
          room for full-size touch targets; 390px+ keeps the original
          24px gutter. */}
      <div className="relative z-10 w-full min-w-0 flex flex-col items-center px-3 min-[320px]:px-4 min-[360px]:px-5 min-[390px]:px-6 py-6 min-[360px]:py-8 sm:px-6 sm:py-12">
        {/* Back navigation sits above the card so it never
            interferes with the dot-morph layoutId animation.
            The row reserves its height from first paint
            (min-h) so the dot/card never shifts; the link
            itself only mounts after `expanded` and fades in.
            Conditional rendering keeps it unfocusable and
            unclickable until visible. Reduced motion: static. */}
        {!submitted && (
          <div
            className="w-full flex justify-start mb-4 min-h-[44px]"
            style={{ maxWidth: 640 }}
          >
            {expanded ? (
              reduceMotion ? (
                <BackToPortfolio />
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.3, ease: "easeOut" }}
                >
                  <BackToPortfolio />
                </motion.div>
              )
            ) : null}
          </div>
        )}
        {!expanded ? (
          /* Phase 1 — the dot. Fades/scales in, pulses once
             (~300ms), then morphs via the shared layoutId. */
          <motion.div
            layoutId="feedback-morph-card"
            role="status"
            aria-label="Loading feedback form"
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: [0, 1, 1.25, 1] }}
            transition={{ duration: 0.7, times: [0, 0.4, 0.7, 1], ease: "easeOut" }}
            style={{
              willChange: "transform, border-radius, background-color",
              width: 12,
              height: 12,
              borderRadius: "50%",
              backgroundColor: "var(--accent-green)",
              boxShadow: "0 0 24px color-mix(in srgb, var(--accent-green) 55%, transparent)",
            }}
          />
        ) : reduceMotion ? (
          /* Reduced motion — skip the morph, fade the card in. */
          <motion.div
            role="region"
            aria-label={submitted ? "Feedback submitted" : "Feedback form"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
            className="w-full min-w-0 p-3.5 min-[360px]:p-5 sm:p-8"
            style={{
              maxWidth: 640,
              borderRadius: 16,
              backgroundColor: "var(--surface)",
              border: "1px solid var(--border)",
              boxShadow:
                "0 4px 6px -1px rgb(0 0 0 / 0.06), 0 12px 32px -8px rgb(0 0 0 / 0.12)",
            }}
          >
            {cardBody}
          </motion.div>
        ) : (
          /* Phase 2 — the same element, morphed: 12px circle →
             full card. Geometry via layoutId, surface + radius
             via explicit animation on the same spring. */
          <motion.div
            layoutId="feedback-morph-card"
            role="region"
            aria-label={submitted ? "Feedback submitted" : "Feedback form"}
            initial={{
              borderRadius: "50%",
              backgroundColor: "var(--accent-green)",
            }}
            animate={{
              borderRadius: 16,
              backgroundColor: "var(--surface)",
            }}
            transition={MORPH_TRANSITION}
            className="w-full min-w-0 p-3.5 min-[360px]:p-5 sm:p-8"
            style={{
              willChange: "transform, border-radius, background-color",
              maxWidth: 640,
              border: "1px solid var(--border)",
              boxShadow:
                "0 4px 6px -1px rgb(0 0 0 / 0.06), 0 12px 32px -8px rgb(0 0 0 / 0.12)",
            }}
          >
            {/* Form ↔ thank-you swap: keyed + AnimatePresence
                mode="wait" so the form exits before the success
                enters. Without this the ternary unmounted the form
                instantly and the success mount animation was cut
                off (thank-you never appeared animated). */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={submitted ? "feedback-success" : "feedback-form"}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              >
                {cardBody}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </main>
  );
}
