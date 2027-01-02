import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  type CSSProperties,
} from "react";
import { useInView } from "../../hooks/useInView";
import ScrollHint from "../../components/ScrollHint";
import Footer, { socials } from "../../components/Footer";
import HeroActions from "./components/HeroActions";
import Testimonials from "./components/Testimonials";
import { useTextScramble } from "../../hooks/useTextScramble";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { webhookImage, type ResponsiveImage } from "./projectImages";

/* useLayoutEffect warns during server prerendering; fall back to
   useEffect on the server and keep the synchronous measurement in the
   browser. */
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/* ────────────────────────────────────────────
   NETWORK CANVAS BACKGROUND
   Floating nodes + thin connection lines that
   resemble a backend network topology.
   Very subtle — almost like a watermark.
   ──────────────────────────────────────────── */
function NetworkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useReducedMotion();
  // Tracks whether the rAF loop is currently scheduled, so the resize
  // handler and observers never restart a paused loop by accident.
  const runningRef = useRef(false);
  const inViewRef = useRef(true);

  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;

    const LINK = 140;

    type P = { x: number; y: number; vx: number; vy: number };
    let particles: P[] = [];
    let raf: number | undefined;
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    let lastPaint = 0;

    const resize = () => {
      // Cap DPR (3x phones otherwise clear/paint a huge backing store).
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cvs.width = Math.round(cvs.offsetWidth * dpr);
      cvs.height = Math.round(cvs.offsetHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seed = () => {
      resize();
      const w = cvs.offsetWidth;
      const h = cvs.offsetHeight;
      const count = w < 768 ? 28 : 45;
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
      }));
    };

    // `step` advances positions by a normalized number of 60fps frames so
    // throttling the paint rate does not slow the motion down.
    const paint = (step: number) => {
      const w = cvs.offsetWidth;
      const h = cvs.offsetHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx * step;
        p.y += p.vy * step;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(34,197,94,0.18)";
        ctx.fill();
      }

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < LINK) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(34,197,94,${0.08 * (1 - d / LINK)})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }
    };

    const draw = (time: number) => {
      if (!runningRef.current) return;
      // ~30fps: the watermark is ambient, and halving paints keeps the main
      // thread free during scrolling and interactions.
      const delta = lastPaint === 0 ? 16.67 : time - lastPaint;
      if (delta >= 32) {
        lastPaint = time;
        paint(Math.min(delta / 16.67, 2));
      }
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (runningRef.current || reduceMotion) return;
      if (!inViewRef.current || document.hidden) return;
      runningRef.current = true;
      lastPaint = 0;
      raf = requestAnimationFrame(draw);
    };

    const stop = () => {
      runningRef.current = false;
      if (raf !== undefined) cancelAnimationFrame(raf);
      raf = undefined;
    };

    seed();
    // Paint one static frame synchronously so the hero never looks empty,
    // then defer the animation loop until the main thread is idle.
    paint(0);

    if (!reduceMotion) {
      const begin = () => start();
      const requestIdle = (
        window as Window & {
          requestIdleCallback?: (
            callback: () => void,
            options?: { timeout: number }
          ) => number;
        }
      ).requestIdleCallback;
      if (typeof requestIdle === "function") {
        idleId = requestIdle.call(window, begin, { timeout: 1500 });
      } else {
        timeoutId = window.setTimeout(begin, 200);
      }
    }

    const onResize = () => {
      // Re-fit the backing store + re-seed positions only.
      // Deliberately does NOT restart the loop when paused.
      seed();
      paint(0);
    };

    // Pause when the hero scrolls out of view; resume on return.
    const target = cvs.closest("section") ?? cvs.parentElement ?? cvs;
    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true;
        if (inViewRef.current) start();
        else stop();
      },
      { threshold: 0 }
    );
    io.observe(target);

    // Safety net: whole tab backgrounded while canvas still "visible".
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);
    return () => {
      stop();
      if (idleId !== undefined) {
        (
          window as Window & { cancelIdleCallback?: (handle: number) => void }
        ).cancelIdleCallback?.(idleId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
    };
  }, [reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

/* ────────────────────────────────────────────
   RANDOM GREEN LINES BACKGROUND
   Thin, faded decorative lines scattered across
   the hero section — like faint circuit traces.
   ──────────────────────────────────────────── */
/* Deterministic PRNG so the prerendered markup and the first client
   render produce identical line coordinates (no hydration mismatch)
   while still looking randomly scattered on every page load. */
function createSeededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const greenLines = (() => {
  const random = createSeededRandom(0x9e3779b9);
  return Array.from({ length: 18 }, () => ({
    x1: random() * 100,
    y1: random() * 100,
    x2: random() * 100,
    y2: random() * 100,
    opacity: 0.04 + random() * 0.06,
    strokeWidth: 0.5 + random() * 1.2,
  }));
})();

function GreenLines() {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
      preserveAspectRatio="none"
      viewBox="0 0 100 100"
    >
      {greenLines.map((l, i) => (
        <line
          key={i}
          x1={`${l.x1}%`}
          y1={`${l.y1}%`}
          x2={`${l.x2}%`}
          y2={`${l.y2}%`}
          stroke="#22c55e"
          strokeWidth={l.strokeWidth}
          opacity={l.opacity}
        />
      ))}
    </svg>
  );
}

/* ────────────────────────────────────────────
   NAVIGATION
   Minimal top bar. Logo looks like a code tag.
   Active section tracked via IntersectionObserver.
   ──────────────────────────────────────────── */
function Navigation() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const desktopNavRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  // rAF-throttled scroll state; only re-renders when crossing the 60px line.
  useEffect(() => {
    let ticking = false;
    let last = false;
    const update = () => {
      ticking = false;
      const next = window.scrollY > 60;
      if (next !== last) {
        last = next;
        setScrolled(next);
      }
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sections = document.querySelectorAll("section[id]");
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(e.target.id);
        }
      },
      { threshold: 0.35 }
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  // Close the mobile menu on Escape and restore focus to the toggle.
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  // Measure the active link so the underline can slide with the same
  // spring as before without pulling in Framer's layout-projection bundle.
  useIsomorphicLayoutEffect(() => {
    let cancelled = false;
    const measure = () => {
      const link = linkRefs.current[active];
      const container = desktopNavRef.current;
      if (!link || !container) {
        setPill(null);
        return;
      }
      const linkRect = link.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      setPill({
        left: linkRect.left - containerRect.left,
        width: linkRect.width,
      });
    };
    measure();
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(() => {
      if (!cancelled) measure();
    });
    return () => {
      cancelled = true;
      window.removeEventListener("resize", measure);
    };
  }, [active]);

  const links = [
    "home",
    "about",
    "skills",
    "projects",
    "testimonials",
    "contact",
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className={`nav-enter fixed top-0 w-full z-50 transition-all duration-500 ${
        scrolled
          ? "bg-white/80 dark:bg-gray-950/80 backdrop-blur-lg shadow-[0_1px_0_rgba(34,197,94,0.08)]"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-5xl mx-auto px-6 py-4 flex justify-between items-center">
        {/* Logo */}
        <a href="#home" className="inline-flex min-h-11 items-center font-mono text-lg tracking-tight group">
          <span className="text-green-700 dark:text-green-400 group-hover:text-green-800 dark:group-hover:text-green-300 transition-colors">
            {"<"}
          </span>
          <span className="font-semibold text-gray-900 dark:text-gray-100">Peter</span>
          <span className="text-green-700 dark:text-green-400 group-hover:text-green-800 dark:group-hover:text-green-300 transition-colors">
            {" />"}
          </span>
        </a>

        {/* Desktop links + sliding underline */}
        <div ref={desktopNavRef} className="relative hidden md:flex items-center gap-8">
          {links.map((l) => (
            <a
              key={l}
              ref={(node) => {
                linkRefs.current[l] = node;
              }}
              href={`#${l}`}
              aria-current={active === l ? "location" : undefined}
              className={`relative flex min-h-11 items-center text-[13px] uppercase tracking-widest font-medium transition-colors duration-300 ${
                active === l
                  ? "text-green-700 dark:text-green-400"
                  : "text-slate-600 dark:text-slate-300 hover:text-green-700 dark:hover:text-green-400"
              }`}
            >
              {l}
            </a>
          ))}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-0 h-[2px] rounded-full bg-green-500 transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1.35,0.36,1)]"
            style={{
              transform: `translateX(${pill ? pill.left : 0}px)`,
              width: pill ? pill.width : 0,
              opacity: pill ? 1 : 0,
            }}
          />
        </div>

        {/* Mobile hamburger */}
        <button
          ref={menuButtonRef}
          type="button"
          className="md:hidden flex h-11 w-11 flex-col items-center justify-center gap-[5px] rounded-full"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-primary-navigation"
        >
          <span
            className={`block w-5 h-[2px] bg-gray-700 dark:bg-gray-200 transition-transform duration-300 ${
              menuOpen ? "rotate-45 translate-y-[7px]" : ""
            }`}
          />
          <span
            className={`block w-5 h-[2px] bg-gray-700 dark:bg-gray-200 transition-opacity duration-300 ${
              menuOpen ? "opacity-0" : ""
            }`}
          />
          <span
            className={`block w-5 h-[2px] bg-gray-700 dark:bg-gray-200 transition-transform duration-300 ${
              menuOpen ? "-rotate-45 -translate-y-[7px]" : ""
            }`}
          />
        </button>
      </div>

      {/* Mobile menu — grid-rows 0fr→1fr avoids expensive "auto" height
          measurement; same 0.3s timing. */}
      <div
        id="mobile-primary-navigation"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        style={{
          gridTemplateRows: menuOpen ? "1fr" : "0fr",
          opacity: menuOpen ? 1 : 0,
        }}
        className={`md:hidden grid overflow-hidden bg-white/95 dark:bg-gray-950/95 transition-[grid-template-rows,opacity] duration-300 ease-out ${
          menuOpen
            ? "border-t border-green-100 dark:border-green-900 backdrop-blur-lg"
            : ""
        }`}
      >
        <div className="overflow-hidden min-h-0">
          <div className="flex flex-col gap-1 px-6 py-4">
            {links.map((l) => (
              <a
                key={l}
                href={`#${l}`}
                onClick={() => setMenuOpen(false)}
                className={`flex min-h-11 items-center text-sm uppercase tracking-widest font-medium ${
                  active === l
                    ? "text-green-700 dark:text-green-400"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {l}
              </a>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
}

/* ────────────────────────────────────────────
   HERO
   Full viewport. Text-scramble name. Typing cursor.
   Green gradient line draws itself under the name.
   ──────────────────────────────────────────── */
function Hero() {
  const reduceMotion = useReducedMotion();
  const [nameReady, setNameReady] = useState(false);
  const [titleReady, setTitleReady] = useState(false);
  const nameRef = useTextScramble("Peter Isaac", nameReady, reduceMotion);
  const titleRef = useTextScramble("Backend Developer", titleReady, reduceMotion);

  useEffect(() => {
    if (reduceMotion) return;

    const t1 = setTimeout(() => setNameReady(true), 80);
    const t2 = setTimeout(() => setTitleReady(true), 250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [reduceMotion]);

  return (
    <section
      id="home"
      className="relative min-h-screen flex items-center justify-center overflow-hidden"
    >
      {/* Subtle network background */}
      <NetworkCanvas />

      {/* Random faded green lines */}
      <GreenLines />

      {/* Faint green glow */}
      <div
        aria-hidden="true"
        className="absolute w-[500px] h-[500px] rounded-full bg-green-400/[0.04] blur-[100px] pointer-events-none"
      />

      <div className="relative z-10 text-center px-6">
        {/* Greeting line (CSS entrance — animates without waiting for JS) */}
        <p className="hero-greeting text-sm font-mono text-green-800 dark:text-green-400 mb-6 tracking-wider">
          hello, I'm
        </p>

        {/* Name with scramble */}
        <h1 className="hero-name text-5xl sm:text-6xl md:text-8xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">
          <span ref={nameRef} aria-hidden="true">Peter Isaac</span>
          <span className="sr-only">Peter Isaac</span>
        </h1>

        {/* Title with scramble */}
        <div className="hero-title mt-4 flex items-center justify-center gap-1 text-lg sm:text-xl md:text-2xl font-mono">
          <span aria-hidden="true" className="text-gray-300 select-none">{">"}</span>
          <span ref={titleRef} aria-hidden="true" className="text-green-700 dark:text-green-400 font-semibold">
            Backend Developer
          </span>
          <span className="sr-only">Backend Developer</span>
        </div>

        {/* CTA Buttons */}
        <div className="mt-8">
          <HeroActions />
        </div>
      </div>

    </section>
  );
}

/* ────────────────────────────────────────────
   ABOUT
   Two-column layout with animated stats.
   ──────────────────────────────────────────── */
function About() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const reducedMotion = useReducedMotion();
  const visible = inView || reducedMotion;

  const stats = [
    { value: "20", label: "Years Old" },
    { value: "1+", label: "Experience" },
    { value: "∞", label: "Curiosity" },
  ];

  return (
    <section id="about" ref={ref} className="py-28 bg-gradient-to-b from-green-50/60 to-white dark:from-gray-900 dark:to-gray-950">
      <div className="max-w-5xl mx-auto px-6">
        <div className="reveal" data-visible={visible}>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100 mb-12">
            About Me
          </h2>
        </div>

        <div className="grid md:grid-cols-5 gap-12 items-start">
          {/* Text */}
          <div
            className="reveal md:col-span-3 space-y-5 text-slate-600 dark:text-slate-300 leading-relaxed text-[15px]"
            data-visible={visible}
            style={{ transitionDelay: reducedMotion ? "0ms" : "150ms" }}
          >
            <p>
              Behind every product that “just works” is a backend that had to get a hundred decisions right before anyone noticed it existed.
            </p>
            <p>
              I aim to build reliable, maintainable systems that are ready for more users, data, and complexity. That means making sound architectural decisions, keeping data consistent, handling edge cases, and building software that stays predictable as requirements change.
            </p>
            <p>
              If your product has reached the point where “it works” isn’t enough anymore, that’s where I come in.
            </p>
          </div>

          {/* Stats cards */}
          <div className="md:col-span-2 space-y-4">
            {stats.map((s, i) => (
                <div
                  key={s.label}
                  className="reveal reveal-x stat-card p-5 rounded-2xl bg-white dark:bg-gray-950 shadow-sm border border-green-100/80 dark:border-slate-800 dark:hover:border-emerald-500/50"
                  data-visible={visible}
                  style={{
                    "--reveal-x": "-60px",
                    "--reveal-duration": "0.5s",
                    "--reveal-ease": "ease-out",
                    "--reveal-delay": reducedMotion ? "0ms" : `${i * 150}ms`,
                  } as CSSProperties}
                >
                  <div className="text-3xl font-extrabold text-green-700 dark:text-green-400">
                    {s.value}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 uppercase tracking-wider">
                    {s.label}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────
   SKILLS
   Grouped tags that stagger in. Hover lift effect.
   ──────────────────────────────────────────── */
const skillGroups = [
  {
    title: "Programming Languages",
    items: ["Python", "JavaScript", "TypeScript"],
  },
  {
    title: "Frameworks & Libraries",
    items: ["React", "Node.js", "Flask (Python)", "Django (Python)"],
  },
  {
    title: "Databases",
    items: ["SQL", "MySQL", "PostgreSQL", "SQLite"],
  },
  {
    title: "Infrastructure",
    items: ["Docker", "Vercel", "Railway"],
  },
  {
    title: "Development Tools",
    items: ["Git", "GitHub", "Postman"],
  },
];

const skillDetails: Record<string, { usedIn: string[]; experience: string }> = {
  Python: { usedIn: ["Fodci AI", "Backend API"], experience: "1+ years" },
  JavaScript: { usedIn: ["Webhook Delivery System", "Portfolio Website"], experience: "1+ years" },
  TypeScript: { usedIn: ["Webhook Delivery System"], experience: "1+ years" },
  SQL: { usedIn: ["Webhook Delivery System", "Backend API"], experience: "1+ years" },
  "Flask (Python)": { usedIn: ["Backend API"], experience: "1+ years" },
  "Django (Python)": { usedIn: ["Backend API"], experience: "1+ years" },
  React: { usedIn: ["Portfolio Website"], experience: "1+ years" },
  "Node.js": { usedIn: ["Portfolio Website", "Backend API"], experience: "1+ years" },
  MySQL: { usedIn: ["Backend API"], experience: "1+ years" },
  PostgreSQL: { usedIn: ["Backend API", "Portfolio Website"], experience: "1+ years" },
  SQLite: { usedIn: ["FlowEngine"], experience: "1+ years" },
  Docker: { usedIn: ["Fodci AI", "Global4IT"], experience: "1+ years" },
  Vercel: { usedIn: ["Portfolio Website"], experience: "1+ years" },
  Railway: { usedIn: ["Backend API"], experience: "1+ years" },
  Git: { usedIn: ["All Projects"], experience: "1+ years" },
  GitHub: { usedIn: ["All Projects"], experience: "1+ years" },
  Postman: { usedIn: ["API Testing"], experience: "1+ years" },
};

function SkillPill({
  name,
  active,
  visible,
  delayMs,
  onHoverChange,
  onSelect,
  onToggle,
}: {
  name: string;
  // Single shared state (owned by `Skills`): only one pill's details
  // are visible at a time. Tapping a pill selects it and it stays
  // visible until a different pill is tapped — no auto-hide timer.
  active: boolean;
  visible: boolean;
  delayMs: number;
  onHoverChange: (hovering: boolean) => void;
  onSelect: () => void;
  onToggle: () => void;
}) {
  const details = skillDetails[name];
  const detailsId = `skill-details-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  // Horizontal shift so a centered tooltip never paints past the viewport edges.
  // Root cause: whitespace-nowrap + left-1/2 -translate-x-1/2 tooltips overflow on
  // edge pills; html/body overflow-x:hidden then clips them (looks like the section is cut off).
  const [shiftX, setShiftX] = useState(0);
  const tipRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    if (!active || !tipRef.current) {
      setShiftX(0);
      return;
    }
    const tip = tipRef.current;
    const tipWidth = tip.offsetWidth;
    const pill = tip.offsetParent as HTMLElement | null;
    if (!pill) return;
    const pillRect = pill.getBoundingClientRect();
    const center = pillRect.left + pillRect.width / 2;
    const pad = 12;
    const half = tipWidth / 2;
    let dx = 0;
    if (center - half < pad) dx = pad - (center - half);
    else if (center + half > window.innerWidth - pad)
      dx = window.innerWidth - pad - (center + half);
    setShiftX(dx);
  }, [active, name]);

  return (
    <div
      className="reveal relative inline-flex"
      data-visible={visible}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      style={{
        "--reveal-y": "15px",
        "--reveal-duration": "0.35s",
        "--reveal-ease": "ease-out",
        transitionDelay: `${delayMs}ms`,
      } as CSSProperties}
    >
      <button
        type="button"
        aria-label={`${name} details`}
        aria-expanded={active}
        aria-controls={detailsId}
        aria-describedby={active ? detailsId : undefined}
        onFocus={onSelect}
        onBlur={() => onHoverChange(false)}
        onClick={onSelect}
        onKeyDown={(event) => {
          if (event.key === "Escape" && active) onToggle();
        }}
        className="min-h-11 rounded-full bg-green-50 dark:bg-gray-900 px-4 text-sm font-medium text-green-700 dark:text-green-400 border border-green-100 dark:border-green-900 hover:bg-green-100 dark:hover:bg-green-900/40 hover:border-green-300 dark:hover:border-green-700 cursor-pointer select-none transition-[transform,background-color,border-color] duration-200 ease-out hover:-translate-y-[3px] hover:scale-[1.08]"
      >
        {name}
      </button>
      {details && (
        <div
          ref={tipRef}
          id={detailsId}
          role="tooltip"
          hidden={!active}
          className="absolute bottom-full left-1/2 mb-2 z-50 w-max max-w-[min(16rem,calc(100vw-1.5rem))]"
          style={{ transform: `translateX(calc(-50% + ${shiftX}px))` }}
        >
          <div className="relative px-3 py-2 rounded-xl bg-slate-50 dark:bg-gray-800 border border-emerald-200 dark:border-gray-700 shadow-sm shadow-emerald-100 dark:shadow-none">
            <div className="text-xs font-mono text-green-700 dark:text-green-400 font-semibold mb-1">
              {name}
            </div>
            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
              Used in: {details.usedIn.join(", ")}
            </div>
            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
              Experience:{" "}
              <span className="text-[var(--warning)] font-semibold">
                {details.experience}
              </span>
            </div>
            {/* Counter-shift arrow so it still points at the pill center */}
            <div
              className="absolute bottom-[-5px] w-2.5 h-2.5 bg-slate-50 dark:bg-gray-800 border-r border-b border-emerald-200 dark:border-gray-700 rotate-45"
              style={{
                left: `calc(50% - ${shiftX}px)`,
                transform: "translateX(-50%)",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Skills() {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const visible = inView || reducedMotion;
  // Which pill's details are visible (null = none). Shared so that
  // tapping a different skill moves the selection there instead of
  // stacking tooltips, and nothing auto-hides on a timer.
  const [activeSkill, setActiveSkill] = useState<string | null>(null);

  return (
    <section id="skills" ref={ref} className="py-28 bg-white dark:bg-gray-950">
      <div className="max-w-5xl mx-auto px-6">
        <div className="reveal" data-visible={visible}>
          {/* Heading + hint share a shrink-wrapped flex row (w-fit, no
              justify-between) so the hint always sits directly next to
              the heading text; it wraps below only if both truly don't
              fit on one line. */}
          <div className="mb-14 flex w-fit max-w-full flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100 max-w-full break-words">
              Skills & Tools
            </h2>
            <ScrollHint
              text="Tap on a skill to view details"
              color="#000"
            />
          </div>
        </div>

        <div className="space-y-10">
          {skillGroups.map((group, groupIndex) => (
            <div
              key={group.title}
              className="reveal"
              data-visible={visible}
              style={{
                "--reveal-y": "20px",
                "--reveal-duration": "0.45s",
                "--reveal-ease": "ease-out",
                transitionDelay: reducedMotion
                  ? "0ms"
                  : `${groupIndex * 150}ms`,
              } as CSSProperties}
            >
              <h3
                className="reveal text-xs font-mono text-slate-600 dark:text-slate-300 uppercase tracking-widest mb-4 max-w-full break-words"
                data-visible={visible}
                style={{
                  "--reveal-y": "-10px",
                  "--reveal-duration": "0.4s",
                  transitionDelay: reducedMotion
                    ? "0ms"
                    : `${groupIndex * 150}ms`,
                } as CSSProperties}
              >
                {group.title}
              </h3>
              <div className="flex flex-wrap gap-2.5">
                {group.items.map((item, itemIndex) => (
                  <SkillPill
                    key={item}
                    name={item}
                    active={activeSkill === item}
                    visible={visible}
                    delayMs={
                      reducedMotion
                        ? 0
                        : groupIndex * 150 + 60 + itemIndex * 60
                    }
                    onHoverChange={(hovering) =>
                      setActiveSkill(hovering ? item : null)
                    }
                    onSelect={() => setActiveSkill(item)}
                    onToggle={() =>
                      setActiveSkill((cur) => (cur === item ? null : item))
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────
   PROJECTS DATA (expanded)
   ──────────────────────────────────────────── */
interface Project {
  name: string;
  desc: string;
  fullDesc: string;
  tech: string[];
  github: string;
  demo: string;
  category: string;
  image: string | ResponsiveImage;
  paragraphs?: string[];
}

/* Card + modal share the same sizes string so the browser selects the same
   responsive file in both places and the modal reuses the cached/decoded
   card image instead of downloading another candidate on open. */
const PROJECT_PREVIEW_SIZES = "(max-width: 640px) 100vw, 620px";

function ProjectPicture({
  image,
  alt,
  sizes,
  className,
  loading = "lazy",
  decoding = "async",
  fetchPriority,
}: {
  image: string | ResponsiveImage;
  alt: string;
  sizes: string;
  className: string;
  loading?: "lazy" | "eager";
  decoding?: "async" | "sync" | "auto";
  fetchPriority?: "high" | "low" | "auto";
}) {
  if (typeof image === "string") {
    return (
      <img
        src={image}
        alt={alt}
        className={className}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
      />
    );
  }

  return (
    <picture className="contents">
      <source type="image/avif" srcSet={image.avif} sizes={sizes} />
      <source type="image/webp" srcSet={image.webp} sizes={sizes} />
      <img
        src={image.fallback}
        srcSet={image.jpg}
        sizes={sizes}
        width={image.width}
        height={image.height}
        alt={alt}
        className={className}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
      />
    </picture>
  );
}

const projects: Project[] = [
  {
    name: "Webhook Delivery System",
    desc: "A reliable webhook delivery system with a dedicated frontend for monitoring delivery attempts, retries, and webhook status.",
    fullDesc:
      "Webhook Delivery System is a production-oriented platform designed to make webhook delivery reliable, observable, and easy to manage. It provides a complete flow for accepting webhook events, processing delivery jobs, sending requests to external endpoints, and tracking the outcome of every attempt from a single focused dashboard. The system is built with a clear separation between its frontend and backend, allowing delivery activity, request status, failures, and retry behavior to be monitored without losing visibility into what happened at each stage. Redis is used to support fast, dependable job processing, while PostgreSQL provides persistent storage for webhook data and delivery history. The architecture is containerized with Docker and deployed across Railway and Vercel, creating a practical foundation for running the application in a modern production environment. This project demonstrates a thoughtful approach to asynchronous processing, failure handling, backend API design, and building a clean operational experience around a technically complex workflow.",
    tech: [
      "React",
      "TypeScript",
      "Node.js",
      "Express",
      "PostgreSQL",
      "Redis",
      "Docker",
      "Railway",
      "Vercel",
    ],
    github: "https://github.com/peterisaac-00/Webhook-Delivery-System",
    demo: "https://webhook-delivery-frontend-nu.vercel.app/",
    category: "",
    image: webhookImage,
    paragraphs: [
      "A production-oriented webhook platform built to make event delivery reliable, observable, and easy to manage.",
      "The application accepts webhook events, queues delivery jobs, sends requests to external endpoints, and records every attempt from acceptance to final outcome.",
      "A dedicated frontend gives visibility into delivery activity, request status, failures, and retry behavior without losing track of what happened at each stage.",
      "Redis supports fast asynchronous processing, PostgreSQL stores webhook data and delivery history, and Docker provides a consistent deployment setup across Railway and Vercel.",
    ],
  },
  {
    name: "DataPipeline",
    desc: "Real-time data processing pipeline capable of ingesting and transforming millions of events per second with exactly-once delivery semantics.",
    fullDesc:
      "DataPipeline is a high-throughput, real-time data processing system built in Python that can ingest, transform, and route millions of events per second. It implements exactly-once delivery semantics using idempotent producers and transactional consumers backed by Kafka. The pipeline supports pluggable transformation stages, schema evolution with backward compatibility, and automatic scaling based on consumer lag metrics. Deployed on AWS with Terraform-managed infrastructure, it includes comprehensive monitoring dashboards and automated alerting for production reliability.",
    tech: ["Python", "MySQL", "Docker", "GitHub"],
    github: "https://github.com/peterisaac/datapipeline",
    demo: "https://datapipeline.demo.dev",
    category: "Data platform",
    image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=88",
  },
  {
    name: "CloudVault",
    desc: "A secure distributed key-value store implementing Raft consensus for strong consistency guarantees across multi-region deployments.",
    fullDesc:
      "CloudVault is a distributed, fault-tolerant key-value store implemented in Rust that provides strong consistency guarantees through the Raft consensus algorithm. It supports multi-region deployments with automatic leader election, log replication, and split-brain prevention. The storage engine uses an LSM-tree architecture optimized for write-heavy workloads with automatic compaction and bloom filters for fast lookups. CloudVault exposes both a gRPC and REST API, supports ACID transactions within a partition, and includes a comprehensive CLI tool for cluster management and monitoring.",
    tech: ["Flask (Python)", "SQLite", "Postman", "Git"],
    github: "https://github.com/peterisaac/cloudvault",
    demo: "https://cloudvault.demo.dev",
    category: "Distributed system",
    image: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=88",
  },
  {
    name: "NetGuard",
    desc: "An intelligent API gateway with adaptive rate limiting, request caching, circuit breaking, and a real-time analytics dashboard.",
    fullDesc:
      "NetGuard is an intelligent API gateway built in Node.js that acts as a protective shield for backend services. It features adaptive rate limiting that adjusts thresholds based on traffic patterns, multi-tier caching with cache invalidation strategies, and circuit breaker patterns that prevent cascade failures. The gateway supports request/response transformation, authentication middleware, and traffic shadowing for safe testing. Its real-time analytics dashboard provides visibility into request latencies, error rates, and throughput metrics, enabling proactive performance optimization and incident response.",
    tech: ["React", "Django (Python)", "Postman", "Docker"],
    github: "https://github.com/peterisaac/netguard",
    demo: "https://netguard.demo.dev",
    category: "API infrastructure",
    image: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1200&q=88",
  },
];

/* ────────────────────────────────────────────
   PROJECT DETAIL MODAL
   Covers 75% of the screen. Shows full project
   details, images, GitHub & demo links.
   ──────────────────────────────────────────── */
function ProjectModal({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    // Fallback in case animationend does not fire (e.g. interrupted styles).
    closeTimerRef.current = window.setTimeout(onClose, 400);
  }, [onClose]);

  useEffect(
    () => () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    },
    []
  );

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [requestClose]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const handlePanelAnimationEnd = (
    e: React.AnimationEvent<HTMLDivElement>
  ) => {
    if (!closing || e.target !== e.currentTarget) return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    onClose();
  };

  return (
    <div
      className={`${closing ? "modal-fade-exit" : "modal-fade-enter"} fixed inset-0 z-[100] flex items-center justify-center p-4`}
    >
      {/* Backdrop: solid translucent tint instead of a full-screen
          backdrop-filter, which forced the compositor to re-blur the whole
          page every frame while the panel animated. */}
      <div
        className="absolute inset-0 bg-black/70"
        onClick={requestClose}
      />

      {/* On phones the preview leads the reading flow; at desktop widths the
          modal returns to its deliberate side-by-side composition. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        onAnimationEnd={handlePanelAnimationEnd}
        className={`${closing ? "modal-panel-exit" : "modal-panel-enter"} relative z-10 grid h-[min(780px,calc(100vh-32px))] w-[94vw] max-w-[1180px] grid-cols-1 grid-rows-[42%_58%] overflow-hidden rounded-[24px] border border-white/10 bg-[#064e3b] shadow-2xl shadow-black/30 sm:h-[min(780px,86vh)] sm:grid-cols-[minmax(0,1.12fr)_minmax(320px,.88fr)] sm:grid-rows-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(380px,.88fr)]`}
      >
        <div className="relative min-w-0 overflow-hidden bg-[#031c15] p-3 sm:p-4 lg:p-5">
          <ProjectPicture
            image={project.image}
            alt={`${project.name} project preview`}
            sizes={PROJECT_PREVIEW_SIZES}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            className="block h-full w-full rounded-xl object-contain shadow-[0_20px_50px_rgba(0,0,0,0.28)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-emerald-950/25"
          />
        </div>

        <div className="relative flex min-h-0 min-w-0 flex-col overflow-y-auto p-5 text-[#f3f4f6] sm:p-8 lg:p-10"
          style={{ background: "linear-gradient(145deg, #064e3b, #022c22)" }}
        >
          <button
            ref={closeButtonRef}
            onClick={requestClose}
            className="absolute z-20 right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-white/[0.12] bg-white/[0.06] text-[#f3f4f6] transition-colors hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-green-400 lg:right-[18px] lg:top-[18px]"
            aria-label="Close project details"
          >
            <svg
              aria-hidden="true"
              className="h-[18px] w-[18px]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>

          <p className="mb-4 mr-[52px] text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-green-200 lg:mb-[18px]">
            {project.category}
          </p>
          <h2
            id="project-modal-title"
            className="mb-4 max-w-[11ch] text-[32px] font-extrabold leading-[0.98] tracking-[-0.04em] sm:text-[38px] lg:mb-[18px] lg:text-[54px]"
          >
            {project.name}
          </h2>

          {project.paragraphs ? (
            <div className="text-[13px] leading-[1.72] text-[#d1d5db] lg:text-[15px]">
              {project.paragraphs.map((paragraph, index) => (
                <p
                  key={paragraph}
                  className="m-0"
                  style={{
                    marginBottom:
                      index < project.paragraphs!.length - 1 ? "20px" : "0",
                  }}
                >
                  {paragraph}
                </p>
              ))}
            </div>
          ) : (
            <p className="m-0 text-[13px] leading-[1.72] text-[#d1d5db] lg:text-[15px]">
              {project.fullDesc}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2 lg:mt-[26px]">
            {project.tech.map((t) => (
              <span
                key={t}
                className="rounded-md border border-green-200/[0.18] bg-green-400/[0.08] px-[9px] py-[7px] font-mono text-[11px] font-semibold leading-none text-green-200"
              >
                {t}
              </span>
            ))}
          </div>

          <div className="mt-auto flex flex-wrap gap-2.5 pt-5 lg:pt-7">
            <a
              href={project.demo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#22c55e] bg-[#22c55e] px-[17px] text-[13px] font-bold text-[#052e16] transition-colors hover:bg-[#16a34a]"
            >
              Live Demo
            </a>
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/[0.12] px-[17px] text-[13px] font-bold text-white transition-colors hover:bg-white/[0.08]"
            >
              View code
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────
   PROJECTS SECTION
   Theme-aware atmospheric surface. Frosted-glass cards
   with project images. Click opens detail modal.
   ──────────────────────────────────────────── */
function Projects() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const reducedMotion = useReducedMotion();
  const visible = inView || reducedMotion;
  const [selected, setSelected] = useState<Project | null>(null);
  const handleCloseModal = useCallback(() => setSelected(null), []);

  return (
    <>
      <section
        id="projects"
        ref={ref}
        className="py-28 ambient-section-surface text-gray-900 dark:text-white"
      >
        <div className="max-w-5xl mx-auto px-6">
          <div className="reveal" data-visible={visible}>
            <p className="text-xs font-mono text-emerald-800 dark:text-green-400 tracking-widest uppercase mb-2">
              {"// projects"}
            </p>
            {/* Same shrink-wrapped heading + hint row as Skills, so the
                white hint sits directly next to the heading text. */}
            <div className="mb-14 flex w-fit max-w-full flex-wrap items-center gap-x-3 gap-y-2">
              <h2 className="text-3xl sm:text-4xl font-bold max-w-full break-words">
                Featured Work
              </h2>
              <ScrollHint
                text="Tap on a project to view details"
                color="#166534"
                darkColor="#fff"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            {projects.map((p, i) => {
              const locked = i > 0;
              const cardBody = (
                <>
                  {/* The image is the card's left visual panel, not a second card inside it. */}
                  <div
                    aria-hidden="true"
                    className={
                      locked
                        ? "relative w-[34%] min-w-[116px] flex-shrink-0 self-stretch overflow-hidden bg-emerald-950/[0.07] sm:w-[42%]"
                        : "relative h-[190px] w-full min-w-0 flex-shrink-0 overflow-hidden bg-emerald-950/[0.07] sm:h-auto sm:w-[42%] sm:min-w-[116px] sm:self-stretch"
                    }
                  >
                    {!locked && (
                      <ProjectPicture
                        image={p.image}
                        alt=""
                        sizes={PROJECT_PREVIEW_SIZES}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

                  {/* Text content */}
                  <div
                    className={
                      locked
                        ? "flex min-w-0 flex-1 flex-col p-5 sm:p-6"
                        : "flex min-w-0 flex-1 flex-col p-5 pt-11 sm:p-6"
                    }
                  >
                    {/* Status dot + name */}
                    <div className="mb-2">
                      <h3 className="text-lg font-bold text-emerald-800 dark:text-green-300">
                        {p.name}
                      </h3>
                    </div>

                    <p className="mb-4 text-sm leading-relaxed text-slate-700 line-clamp-3 dark:text-gray-300">
                      {p.desc}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {p.tech.map((t) => (
                        <span
                          key={t}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-50/90 dark:bg-green-900/40 text-emerald-800 dark:text-green-300/80 border border-emerald-200 dark:border-green-800/30 font-mono"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              );

              return (
                <article
                  key={p.name}
                  data-visible={visible}
                  style={{
                    "--reveal-duration": "0.6s",
                    transitionDelay: reducedMotion ? "0ms" : `${i * 120}ms`,
                  } as CSSProperties}
                  className={
                    locked
                      ? "reveal group relative overflow-hidden rounded-[22px] border border-emerald-900/10 bg-white/70 shadow-[0_10px_30px_-24px_rgba(6,78,59,0.45)] dark:border-white/[0.07] dark:bg-white/[0.04] cursor-default pointer-events-none select-none"
                      : "reveal group relative overflow-hidden rounded-[22px] border border-emerald-900/10 bg-white/70 shadow-[0_10px_30px_-24px_rgba(6,78,59,0.45)] dark:border-white/[0.07] dark:bg-white/[0.04] cursor-pointer"
                  }
                >
                  {locked ? (
                    <div
                      aria-hidden="true"
                      className="flex min-h-[220px] gap-0"
                      style={{
                        filter: "blur(var(--lock-blur, 2.5px))",
                        opacity: "var(--lock-opacity, 0.75)",
                        userSelect: "none",
                        pointerEvents: "none",
                      }}
                    >
                      {cardBody}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelected(p)}
                      aria-haspopup="dialog"
                      aria-label={`${p.name} — view project details`}
                      className="flex min-h-[220px] w-full appearance-none flex-col gap-0 border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600 dark:focus-visible:outline-green-400 sm:flex-row"
                    >
                      {cardBody}

                      {/* On phones the image leads the card and dissolves downward;
                          from tablet width upward it returns to a left-to-right
                          hand-off. In both cases the preview is what spills into
                          the content, never the other way around. */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 top-[190px] z-[1] h-14 w-full bg-gradient-to-b from-white/90 via-white/35 to-transparent dark:from-emerald-50/20 dark:via-emerald-50/[0.07] sm:inset-y-0 sm:left-[42%] sm:top-auto sm:h-auto sm:w-14 sm:bg-gradient-to-r"
                      />

                      <span
                        aria-hidden="true"
                        className="absolute bottom-4 right-4 z-10 grid h-[38px] w-[38px] place-items-center rounded-full border border-emerald-900/15 bg-emerald-950/[0.06] text-emerald-800/75 opacity-0 group-hover:opacity-90 dark:border-green-400/15 dark:bg-white/[0.06] dark:text-green-200/80"
                      >
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M7 17L17 7" />
                          <path d="M8 7h9v9" />
                        </svg>
                      </span>
                    </button>
                  )}

                  {/* Keep future projects visibly locked until their details are ready. */}
                  {locked && (
                    <div
                      className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl pointer-events-none"
                      style={{
                        background: "var(--lock-overlay-bg, rgba(10, 25, 20, 0.15))",
                        border: "1px solid var(--lock-overlay-border, rgba(255,255,255,0.08))",
                      }}
                    >
                      <span
                        role="status"
                        aria-label="Coming soon"
                        className="coming-soon-chip font-mono"
                      >
                        <span aria-hidden="true">&gt; coming_soon</span>
                        <span aria-hidden="true" className="coming-soon-cursor">_</span>
                      </span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Project detail modal */}
      {selected && (
        <ProjectModal
          project={selected}
          onClose={handleCloseModal}
        />
      )}
    </>
  );
}

/* ────────────────────────────────────────────
   CONTACT
   Clean footer with social links.
   ──────────────────────────────────────────── */
function Contact() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const reducedMotion = useReducedMotion();
  const visible = inView || reducedMotion;

  return (
    <section id="contact" ref={ref} className="pt-28 pb-20 bg-white dark:bg-gray-950">
      <div className="max-w-5xl mx-auto px-6 text-center">
        <div className="reveal" data-visible={visible}>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            Let's Connect
          </h2>
          <p className="text-slate-600 dark:text-slate-300 max-w-md mx-auto text-[15px] leading-relaxed mb-14">
            I'm always open to discussing new projects, creative ideas, or
            opportunities to be part of something great.
          </p>
        </div>

        <div
          className="reveal flex flex-wrap justify-center gap-4"
          data-visible={visible}
          style={{
            "--reveal-y": "20px",
            transitionDelay: reducedMotion ? "0ms" : "250ms",
          } as CSSProperties}
        >
          {socials.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 px-5 py-3 rounded-full border border-green-200 dark:border-green-900 hover:bg-green-50 dark:hover:bg-green-900/20 hover:border-green-400 transition-all duration-300 hover:-translate-y-0.5"
            >
              <span className="w-9 h-9 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center text-green-700 dark:text-green-400 font-mono text-xs font-bold group-hover:bg-green-200 dark:group-hover:bg-green-800 transition-colors">
                {s.icon}
              </span>
              <span className="text-slate-700 dark:text-slate-300 text-sm font-medium">
                {s.label}
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────
   APP — puts it all together
   (Footer lives in components/Footer so /admin and /feedback
   can render the exact same footer.)
   ──────────────────────────────────────────── */
export default function HomePage() {
  const [showCvLinkNotice, setShowCvLinkNotice] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("from") !== "cv") return;

    params.delete("from");
    const nextUrl =
      window.location.pathname +
      (params.toString() ? `?${params.toString()}` : "") +
      window.location.hash;
    window.history.replaceState(window.history.state, "", nextUrl);

    // Defer the state update out of the effect body to avoid a cascading
    // render while still surfacing the notice on the next frame.
    const frame = window.requestAnimationFrame(() => setShowCvLinkNotice(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <>
      {showCvLinkNotice ? (
        <div
          role="status"
          className="fixed left-1/2 top-20 z-[70] flex w-[calc(100%-32px)] max-w-lg -translate-x-1/2 items-center gap-3 rounded-xl border border-green-700/20 bg-white px-4 py-3 text-sm font-medium text-gray-900 shadow-lg dark:border-green-400/20 dark:bg-gray-950 dark:text-gray-100"
        >
          <span className="flex-1">
            You are already on Peter Isaac's portfolio website.
          </span>
          <button
            type="button"
            onClick={() => setShowCvLinkNotice(false)}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-green-50 hover:text-green-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:text-gray-300 dark:hover:bg-green-900/30 dark:hover:text-green-200"
            aria-label="Dismiss message"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="size-4"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      ) : null}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-green-800 focus:px-4 focus:py-3 focus:font-semibold focus:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300"
      >
        Skip to main content
      </a>
      <Navigation />
      <main
        id="main-content"
        tabIndex={-1}
        className="bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 antialiased"
      >
        <Hero />
        <About />
        <Skills />
        <Projects />
        <Testimonials />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
