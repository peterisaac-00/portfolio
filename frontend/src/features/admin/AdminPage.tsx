import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { motion, useReducedMotion } from "framer-motion";
import Footer from "../../components/Footer";
import {
  ApiError,
  adminLogin,
  adminLogout,
  checkAdminSession,
  deleteTestimonial,
  fetchTestimonials,
  formatDate,
  updateTestimonialStatus,
  type Testimonial,
  type TestimonialStatus,
} from "../../services/testimonials";

/* ────────────────────────────────────────────
   /admin — private testimonials control panel.
   Gated by real server-side authentication: without a
   valid session cookie the page shows a password form,
   never the dashboard. All reads/writes hit the shared
   Postgres-backed API; no admin decision happens in the
   browser. Deliberately reuses the portfolio's existing
   tokens: max-w-5xl mx-auto px-4 sm:px-6, "// ..." font-mono
   labels, rounded-full pills, rounded-2xl bordered cards,
   emerald primary and secondary actions.
   No sidebar, no charts, no dashboard chrome.
   NOT linked from the public navbar.
   ──────────────────────────────────────────── */

type Tab = TestimonialStatus;

const TABS: Tab[] = ["pending", "approved", "rejected"];

function Stars({ value, label }: { value: number; label: string }) {
  const safe = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span
      className="text-sm leading-none tracking-[0.15em]"
      role="img"
      aria-label={`${label}: ${safe} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          className={i < safe ? "text-green-800 dark:text-green-400" : "text-gray-200 dark:text-gray-700"}
        >
          ★
        </span>
      ))}
    </span>
  );
}

function StatusBadge({ status }: { status: TestimonialStatus }) {
  const styles =
    status === "approved"
      ? "text-green-700 dark:text-green-400 bg-green-50 dark:bg-gray-900 border-green-100 dark:border-green-900"
      : status === "pending"
        ? "text-[var(--warning)] bg-amber-50 dark:bg-amber-900/30 border-amber-100 dark:border-amber-900"
        : "text-slate-600 dark:text-slate-300 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-800";
  return (
    <span
      className={`inline-flex items-center text-[11px] font-mono uppercase tracking-widest px-3 py-1 rounded-full border ${styles}`}
    >
      {status}
    </span>
  );
}

function TopRow() {
  return (
    <div className="flex items-center justify-between gap-4 mb-8 sm:mb-10">
      <a
        href="/"
        className="inline-flex min-h-11 items-center rounded-full pr-3 text-xs font-mono text-muted hover:text-green-700 dark:hover:text-green-400 transition-colors"
      >
        ← Back to portfolio
      </a>
      <a
        href="/"
        className="inline-flex min-h-11 items-center rounded-full pl-3 font-mono text-lg tracking-tight"
      >
        <span className="text-green-800 dark:text-green-400">{"<"}</span>
        <span className="font-semibold text-gray-900 dark:text-gray-100">Peter</span>
        <span className="text-green-800 dark:text-green-400">{" />"}</span>
      </a>
    </div>
  );
}

export default function AdminPage() {
  const reduceMotion = useReducedMotion();
  // null = session still being checked; never render the
  // dashboard until the server confirms who we are.
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [items, setItems] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("pending");
  const [confirm, setConfirm] = useState<{
    id: string;
    action: "reject" | "delete";
  } | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState("");
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement>>>({});
  const confirmationButtonsRef = useRef(new Map<string, HTMLButtonElement>());
  const confirmationTargetRef = useRef<{
    id: string;
    action: "reject" | "delete";
  } | null>(null);
  const confirmationHeadingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (confirm) confirmationHeadingRef.current?.focus();
  }, [confirm]);

  const selectTab = (nextTab: Tab) => {
    setTab(nextTab);
    setConfirm(null);
    setActionError(null);
    setActionNotice("");
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentTab: Tab
  ) => {
    const currentIndex = TABS.indexOf(currentTab);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = TABS.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    selectTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const beginConfirmation = (
    id: string,
    action: "reject" | "delete"
  ) => {
    confirmationTargetRef.current = { id, action };
    setConfirm({ id, action });
  };

  const dismissConfirmation = () => {
    const target = confirmationTargetRef.current;
    setConfirm(null);
    window.requestAnimationFrame(() => {
      if (!target) return;
      confirmationButtonsRef.current
        .get(`${target.id}:${target.action}`)
        ?.focus();
    });
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTestimonials();
      setItems(data);
      setAuthed(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Session expired mid-visit — back to the login form.
        setAuthed(false);
        setItems([]);
      } else {
        setError("Couldn't load testimonials. Check your connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Initial gate: title + noindex, then ask the SERVER whether
  // the session cookie is valid before loading anything.
  useEffect(() => {
    const prev = document.title;
    document.title = "Admin";
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    let created = false;
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "robots");
      document.head.appendChild(meta);
      created = true;
    }
    const prevContent = meta.getAttribute("content");
    meta.setAttribute("content", "noindex, nofollow");

    let cancelled = false;
    void (async () => {
      try {
        const ok = await checkAdminSession();
        if (cancelled) return;
        if (!ok) {
          setAuthed(false);
          setLoading(false);
          return;
        }
        setAuthed(true);
        const data = await fetchTestimonials();
        if (!cancelled) setItems(data);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setAuthed(false);
        } else {
          setAuthed(null);
          setError("Couldn't load testimonials. Check your connection and try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      document.title = prev;
      if (created) {
        meta.remove();
      } else if (prevContent !== null) {
        meta.setAttribute("content", prevContent);
      } else {
        meta.removeAttribute("content");
      }
    };
  }, []);

  const counts = useMemo(
    () => ({
      pending: items.filter((t) => t.status === "pending").length,
      approved: items.filter((t) => t.status === "approved").length,
      rejected: items.filter((t) => t.status === "rejected").length,
    }),
    [items]
  );

  const visible = useMemo(
    () =>
      [...items]
        .filter((t) => t.status === tab)
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [items, tab]
  );

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    if (password.length === 0 || loginBusy) return;
    setLoginBusy(true);
    setLoginError(null);
    void (async () => {
      try {
        await adminLogin(password);
        setPassword("");
        setAuthed(true);
        await load();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setLoginError("Incorrect password. Please try again.");
        } else if (err instanceof ApiError && err.status === 429) {
          setLoginError("Too many attempts. Please wait a minute and try again.");
        } else {
          setLoginError("Couldn't sign in. Check your connection and try again.");
        }
      } finally {
        setLoginBusy(false);
      }
    })();
  };

  const handleLogout = () => {
    void (async () => {
      try {
        await adminLogout();
      } catch {
        // Cookie cleanup is best-effort; the gate below applies regardless.
      }
      setAuthed(false);
      setItems([]);
      setPassword("");
      setLoginError(null);
    })();
  };

  const runStatusChange = async (
    id: string,
    next: TestimonialStatus
  ) => {
    setActionId(id);
    setActionError(null);
    try {
      // Server verifies the admin session cookie before applying.
      const updated = await updateTestimonialStatus(id, next);
      setItems((prev) =>
        prev.map((t) => (t.id === id ? updated : t))
      );
      setConfirm(null);
      setActionNotice(
        next === "approved"
          ? "Testimonial approved."
          : next === "rejected"
            ? "Testimonial rejected."
            : "Testimonial updated."
      );
      window.requestAnimationFrame(() => tabRefs.current[tab]?.focus());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthed(false);
        setItems([]);
      } else if (err instanceof ApiError && err.status === 404) {
        setActionError("That testimonial no longer exists. Reloading…");
        await load();
      } else {
        setActionError("Couldn't save that change. Please try again.");
      }
    } finally {
      setActionId(null);
    }
  };

  const runDelete = async (id: string) => {
    setActionId(id);
    setActionError(null);
    try {
      // Server verifies the admin session cookie before deleting.
      await deleteTestimonial(id);
      setItems((prev) => prev.filter((t) => t.id !== id));
      setConfirm(null);
      setActionNotice("Testimonial deleted.");
      window.requestAnimationFrame(() => tabRefs.current[tab]?.focus());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthed(false);
        setItems([]);
      } else if (err instanceof ApiError && err.status === 404) {
        setActionError("That testimonial was already deleted. Reloading…");
        await load();
      } else {
        setActionError("Couldn't delete that testimonial. Please try again.");
      }
    } finally {
      setActionId(null);
    }
  };

  const emptyCopy: Record<Tab, { title: string; sub: string }> = {
    pending: {
      title: "No pending testimonials",
      sub: "New client feedback will appear here for review.",
    },
    approved: {
      title: "No approved testimonials",
      sub: "Approved feedback will appear here and become public.",
    },
    rejected: {
      title: "No rejected testimonials",
      sub: "Rejected feedback will appear here.",
    },
  };

  /* ── Not authenticated: password form, never the dashboard ── */
  if (authed === false) {
    return (
      <main className="bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 antialiased min-h-screen">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16 sm:pb-20">
          <TopRow />
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.4 }}
            className="max-w-sm mx-auto mt-10 sm:mt-16 p-5 sm:p-8 rounded-2xl bg-white dark:bg-gray-950 border border-green-100/80 dark:border-green-900"
          >
            <p className="text-xs font-mono text-green-800 dark:text-green-400 tracking-widest uppercase mb-2">
              {"// admin"}
            </p>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              Admin sign in
            </h1>
            <p className="text-muted text-sm leading-relaxed mb-6">
              This area is private. Enter the admin password to continue.
            </p>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl border border-green-200 dark:border-green-900 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-[15px] placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-100 dark:focus:ring-green-900 transition"
                />
              </div>
              {loginError && (
                <p className="text-xs font-mono text-red-500 dark:text-red-400" role="alert">
                  {loginError}
                </p>
              )}
              <button
                type="submit"
                disabled={loginBusy || password.length === 0}
                className="w-full min-h-11 px-5 py-3 rounded-full bg-green-700 dark:bg-green-700 text-white text-sm font-semibold hover:bg-green-800 dark:hover:bg-green-600 transition-colors duration-200 disabled:opacity-50"
              >
                {loginBusy ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </motion.div>
        </div>
        <Footer />
      </main>
    );
  }

  if (authed === null && !loading) {
    return (
      <main className="bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 antialiased min-h-screen">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16 sm:pb-20">
          <TopRow />
          <div className="max-w-xl mx-auto mt-10 sm:mt-16 p-6 sm:p-8 rounded-2xl bg-white dark:bg-gray-950 border border-green-100/80 dark:border-green-900">
            <p className="text-xs font-mono text-green-800 dark:text-green-400 tracking-widest uppercase mb-2">
              {"// error"}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              Couldn't load testimonials
            </h1>
            <p className="text-muted text-sm leading-relaxed mb-6">
              {error ?? "Couldn't load testimonials. Check your connection and try again."}
            </p>
            <button
              onClick={() => void load()}
              className="min-h-11 px-5 py-2.5 rounded-full border border-green-200 dark:border-green-900 text-green-700 dark:text-green-400 text-sm font-semibold hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
        <Footer />
      </main>
    );
  }

  return (
    <main className="bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 antialiased min-h-screen">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16 sm:pb-20">
        <TopRow />

        {/* Header */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.4 }}
          className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5 mb-8 sm:mb-9"
        >
          <div>
            <p className="text-xs font-mono text-green-800 dark:text-green-400 tracking-widest uppercase mb-2">
              {"// admin"}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 dark:text-gray-100 mb-2">
              Testimonials Admin
            </h1>
            <p className="text-muted text-[15px] leading-relaxed max-w-prose">
              Review and manage client feedback.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <span
              className="inline-flex min-h-9 items-center text-xs font-mono tabular-nums text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/50 px-3.5 py-1.5 rounded-full border border-green-100 dark:border-green-900/80"
              aria-live="polite"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 dark:bg-green-400 mr-2" aria-hidden="true" />
              {counts.pending} Pending
            </span>
            <button
              onClick={handleLogout}
              className="min-h-11 rounded-full px-3 text-xs font-mono text-muted hover:text-green-700 dark:hover:text-green-400 transition-colors"
            >
              Sign out
            </button>
          </div>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : 0.08 }}
          className="flex flex-wrap gap-2 mb-5"
          role="tablist"
          aria-label="Testimonial status"
          onKeyDown={(event) => {
            if (event.key === "Escape" && confirm) dismissConfirmation();
          }}
        >
          {TABS.map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                id={`testimonial-tab-${t}`}
                ref={(element) => {
                  if (element) tabRefs.current[t] = element;
                }}
                role="tab"
                aria-selected={active}
                aria-controls="testimonial-panel"
                tabIndex={active ? 0 : -1}
                onKeyDown={(event) => handleTabKeyDown(event, t)}
                onClick={() => selectTab(t)}
                className={`min-h-11 px-4 rounded-full text-sm font-medium border transition-colors duration-200 capitalize ${
                  active
                    ? "bg-green-700 dark:bg-green-500 text-white dark:text-gray-950 border-green-700 dark:border-green-500"
                    : "bg-white dark:bg-gray-950 text-slate-700 dark:text-slate-300 border-green-200 dark:border-green-900 hover:bg-green-50 dark:hover:bg-green-900/20 hover:border-green-400"
                }`}
              >
                {t}{" "}
                <span
                  className={`font-mono text-xs ${active ? "text-white" : "text-muted"}`}
                >
                  ({counts[t]})
                </span>
              </button>
            );
          })}
        </motion.div>

        <div
          id="testimonial-panel"
          role="tabpanel"
          aria-labelledby={`testimonial-tab-${tab}`}
          tabIndex={0}
          className="rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green-800 dark:focus-visible:outline-green-300"
        >
        {actionError && (
          <p className="text-xs font-mono text-red-500 dark:text-red-400 mb-4" role="alert">
            {actionError}
          </p>
        )}
        <p className="sr-only" role="status" aria-live="polite">
          {actionNotice}
        </p>

        {/* Body states */}
        {loading ? (
          <div className="space-y-4" aria-label="Loading testimonials" role="status">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-gray-950 border border-green-100/80 dark:border-green-900 animate-pulse"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full bg-green-50 dark:bg-gray-800" />
                  <div className="flex-1">
                    <div className="h-3 w-32 rounded bg-gray-100 dark:bg-gray-800 mb-2" />
                    <div className="h-2.5 w-24 rounded bg-gray-50 dark:bg-gray-800" />
                  </div>
                </div>
                <div className="h-2.5 w-full rounded bg-gray-50 dark:bg-gray-800 mb-2" />
                <div className="h-2.5 w-3/4 rounded bg-gray-50 dark:bg-gray-800" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-gray-950 border border-green-100/80 dark:border-green-900 text-center">
            <p className="text-gray-900 dark:text-gray-100 font-semibold mb-2">
              Couldn't load testimonials
            </p>
            <p className="text-muted text-sm mb-6">{error}</p>
            <button
              onClick={() => void load()}
              className="min-h-11 px-5 py-2.5 rounded-full border border-green-200 dark:border-green-900 text-green-700 dark:text-green-400 text-sm font-semibold hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors duration-200"
            >
              Try again
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="p-8 sm:p-12 rounded-2xl bg-white dark:bg-gray-950 border border-green-100/80 dark:border-green-900 text-center">
            <p className="text-gray-900 dark:text-gray-100 font-semibold mb-2">
              {emptyCopy[tab].title}
            </p>
            <p className="text-muted text-sm">{emptyCopy[tab].sub}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {visible.map((t, i) => {
              const isActing = actionId === t.id;
              const isConfirming = confirm?.id === t.id;
              return (
                <motion.article
                  key={t.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : Math.min(i * 0.05, 0.2) }}
                  className="rounded-2xl bg-white dark:bg-gray-950 border border-green-100/80 dark:border-emerald-900/80 transition-colors duration-200 hover:border-green-200 dark:hover:border-emerald-700/80"
                >
                  <div className="p-5 sm:p-7">
                    {/* Identity */}
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-6">
                      <span className="w-12 h-12 rounded-full bg-green-100 dark:bg-emerald-950 flex items-center justify-center text-green-800 dark:text-green-300 font-mono text-sm font-bold ring-1 ring-inset ring-green-200 dark:ring-emerald-800 shrink-0">
                        {t.avatar}
                      </span>
                      <div className="flex-1 min-w-[8rem]">
                        <p className="text-gray-900 dark:text-gray-100 font-semibold text-base leading-tight">
                          {t.name}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {[t.company, formatDate(t.createdAt)]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>

                    {/* Feedback */}
                    <section className="mb-6" aria-label="Client feedback">
                      <p className="text-[11px] font-mono text-green-800 dark:text-green-300 uppercase tracking-[0.12em] mb-3">
                        Client Feedback
                      </p>
                      <blockquote className="text-gray-800 dark:text-gray-100 text-lg sm:text-xl leading-relaxed font-medium break-words">
                        {t.message}
                      </blockquote>
                      <p className="mt-4 text-xs font-mono text-muted">
                        {t.recommend
                          ? "✓ Recommends working together"
                          : "○ Did not recommend"}
                      </p>
                    </section>

                    {/* Ratings */}
                    <section
                      aria-label="Testimonial ratings"
                      className="grid grid-cols-2 gap-x-4 gap-y-4 border-y border-gray-100 dark:border-gray-800 py-4 sm:py-5"
                    >
                      {[
                        { label: "Overall Experience", value: t.overallRating },
                        { label: "Professionalism", value: t.professionalismRating },
                        { label: "Work Quality", value: t.qualityRating },
                        { label: "Communication", value: t.communicationRating },
                      ].map((r) => (
                        <div key={r.label} className="min-w-0">
                          <span className="block min-h-8 text-[10px] sm:text-[11px] font-mono text-muted uppercase tracking-wider leading-snug">
                            {r.label}
                          </span>
                          <Stars value={r.value} label={r.label} />
                        </div>
                      ))}
                    </section>

                  {/* Actions */}
                  {t.status === "pending" && !isConfirming && (
                    <div className="flex flex-wrap gap-2.5 pt-5">
                      <button
                        disabled={isActing}
                        onClick={() => void runStatusChange(t.id, "approved")}
                        className="min-h-11 px-5 rounded-full bg-green-700 dark:bg-green-500 text-white dark:text-gray-950 text-sm font-semibold hover:bg-green-800 dark:hover:bg-green-400 transition-colors duration-200 disabled:opacity-50"
                      >
                        {isActing ? "Approving…" : "Approve"}
                      </button>
                      <button
                        disabled={isActing}
                        ref={(element) => {
                          const key = `${t.id}:reject`;
                          if (element) confirmationButtonsRef.current.set(key, element);
                          else confirmationButtonsRef.current.delete(key);
                        }}
                        onClick={() => beginConfirmation(t.id, "reject")}
                        className="min-h-11 px-5 rounded-full border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-sm font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors duration-200 disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        disabled={isActing}
                        aria-label={`Delete feedback from ${t.name}`}
                        ref={(element) => {
                          const key = `${t.id}:delete`;
                          if (element) confirmationButtonsRef.current.set(key, element);
                          else confirmationButtonsRef.current.delete(key);
                        }}
                        onClick={() => beginConfirmation(t.id, "delete")}
                        className="min-h-11 px-5 rounded-full border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors duration-200 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}

                  {t.status === "approved" && !isConfirming && (
                    <div className="flex flex-wrap gap-2.5 pt-5">
                      <button
                        disabled={isActing}
                        onClick={() => void runStatusChange(t.id, "rejected")}
                        className="min-h-11 px-5 rounded-full border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 text-sm font-semibold hover:bg-green-50 dark:hover:bg-green-950/50 transition-colors duration-200 disabled:opacity-50"
                      >
                        {isActing ? "Working…" : "Unpublish"}
                      </button>
                      <button
                        disabled={isActing}
                        aria-label={`Delete feedback from ${t.name}`}
                        ref={(element) => {
                          const key = `${t.id}:delete`;
                          if (element) confirmationButtonsRef.current.set(key, element);
                          else confirmationButtonsRef.current.delete(key);
                        }}
                        onClick={() => beginConfirmation(t.id, "delete")}
                        className="min-h-11 px-5 rounded-full border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors duration-200 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}

                  {t.status === "rejected" && !isConfirming && tab === "rejected" && (
                    <div className="pt-5 space-y-3">
                      <p className="text-xs font-mono text-muted">
                        {"Rejected — hidden from the public portfolio"}
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          disabled={isActing}
                          aria-label={`Delete feedback from ${t.name}`}
                          ref={(element) => {
                            const key = `${t.id}:delete`;
                            if (element) confirmationButtonsRef.current.set(key, element);
                            else confirmationButtonsRef.current.delete(key);
                          }}
                          onClick={() => beginConfirmation(t.id, "delete")}
                          className="min-h-11 px-5 rounded-full border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors duration-200 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}

                  {isConfirming && confirm && (
                    <div
                      role="dialog"
                      aria-modal="false"
                      aria-label={
                        confirm.action === "delete"
                          ? `Confirm deletion of feedback from ${t.name}`
                          : "Confirm rejection"
                      }
                      aria-describedby={confirm.action === "delete" ? `confirmation-description-${t.id}` : undefined}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.preventDefault();
                          dismissConfirmation();
                        }
                      }}
                      className="mt-5 p-4 sm:p-5 rounded-xl bg-gray-50 dark:bg-gray-900/80 border border-green-200 dark:border-emerald-800"
                    >
                      <h3
                        id={`confirmation-title-${t.id}`}
                        ref={confirmationHeadingRef}
                        tabIndex={-1}
                        className="text-sm text-slate-800 dark:text-slate-100 font-semibold mb-1 rounded-sm focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-green-800 dark:focus:outline-green-300"
                      >
                        {confirm.action === "reject" &&
                          "Reject this testimonial?"}
                        {confirm.action === "delete" &&
                          `Delete feedback from ${t.name}?`}
                      </h3>
                      {confirm.action === "delete" && (
                        <p id={`confirmation-description-${t.id}`} className="text-xs font-mono text-muted mb-3">
                          This cannot be undone.
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2.5 mt-4">
                        <button
                          onClick={dismissConfirmation}
                          disabled={isActing}
                          className="min-h-11 px-5 rounded-full border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 text-sm font-semibold hover:bg-white dark:hover:bg-gray-800 transition-colors duration-200 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        {confirm.action === "reject" && (
                          <button
                            onClick={() => void runStatusChange(t.id, "rejected")}
                            disabled={isActing}
                            className="min-h-11 px-5 rounded-full bg-amber-700 dark:bg-amber-500 text-white dark:text-gray-950 text-sm font-semibold hover:bg-amber-800 dark:hover:bg-amber-400 transition-colors duration-200 disabled:opacity-50"
                          >
                            {isActing ? "Rejecting…" : "Reject"}
                          </button>
                        )}
                        {confirm.action === "delete" && (
                          <button
                            aria-label={`Confirm delete feedback from ${t.name}`}
                            onClick={() => void runDelete(t.id)}
                            disabled={isActing}
                            aria-busy={isActing}
                            className="min-h-11 px-5 rounded-full bg-red-700 dark:bg-red-500 text-white dark:text-gray-950 text-sm font-semibold hover:bg-red-800 dark:hover:bg-red-400 transition-colors duration-200 disabled:opacity-50"
                          >
                            {isActing ? "Deleting…" : "Delete"}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
        </div>

        <p className="mt-10 sm:mt-12 pt-5 border-t border-gray-100 dark:border-gray-800 text-center text-[11px] leading-relaxed font-mono text-muted">
          {"/* private — admin session verified server-side on every request */"}
        </p>
      </div>
      <Footer />
    </main>
  );
}
