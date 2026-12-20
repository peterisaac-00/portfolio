import { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from "react";
import {
  MotionConfig,
  motion,
  useInView,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";
import ScrollHint from "../../components/ScrollHint";
import Footer, { socials } from "../../components/Footer";
import HeroActions from "./components/HeroActions";
import Testimonials from "./components/Testimonials";
import { useTextScramble } from "../../hooks/useTextScramble";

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

    const COUNT = 45;
    const LINK = 140;

    type P = { x: number; y: number; vx: number; vy: number };
    let particles: P[] = [];
    let raf: number | undefined;

    const resize = () => {
      cvs.width = cvs.offsetWidth * devicePixelRatio;
      cvs.height = cvs.offsetHeight * devicePixelRatio;
      ctx.scale(devicePixelRatio, devicePixelRatio);
    };

    const seed = () => {
      resize();
      const w = cvs.offsetWidth;
      const h = cvs.offsetHeight;
      particles = Array.from({ length: COUNT }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
      }));
    };

    // Single frame paint — identical visuals, no scheduling.
    const paint = () => {
      const w = cvs.offsetWidth;
      const h = cvs.offsetHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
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

    const draw = () => {
      if (!runningRef.current) return;
      paint();
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (runningRef.current || reduceMotion) return;
      if (!inViewRef.current || document.hidden) return;
      runningRef.current = true;
      raf = requestAnimationFrame(draw);
    };

    const stop = () => {
      runningRef.current = false;
      if (raf !== undefined) cancelAnimationFrame(raf);
      raf = undefined;
    };

    seed();

    if (reduceMotion) {
      // Static single frame only — no animation loop.
      paint();
    } else {
      start();
    }

    const onResize = () => {
      // Re-fit the backing store + re-seed positions only.
      // Deliberately does NOT restart the loop when paused.
      seed();
      if (reduceMotion) paint();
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
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
    };
  }, [reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

/* ────────────────────────────────────────────
   RANDOM GREEN LINES BACKGROUND
   Thin, faded decorative lines scattered across
   the hero section — like faint circuit traces.
   ──────────────────────────────────────────── */
function GreenLines() {
  const lines = useMemo(() => {
    /* eslint-disable react-hooks/purity */
    return Array.from({ length: 18 }, () => ({
      x1: Math.random() * 100,
      y1: Math.random() * 100,
      x2: Math.random() * 100,
      y2: Math.random() * 100,
      opacity: 0.04 + Math.random() * 0.06,
      strokeWidth: 0.5 + Math.random() * 1.2,
    }));
    /* eslint-enable react-hooks/purity */
  }, []);

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none"
      preserveAspectRatio="none"
      viewBox="0 0 100 100"
    >
      {lines.map((l, i) => (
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
  const reduceMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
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

  const links = [
    "home",
    "about",
    "skills",
    "projects",
    "testimonials",
    "contact",
  ];

  return (
    <motion.nav
      aria-label="Primary navigation"
      className={`fixed top-0 w-full z-50 transition-all duration-500 ${
        scrolled
          ? "bg-white/80 dark:bg-gray-950/80 backdrop-blur-lg shadow-[0_1px_0_rgba(34,197,94,0.08)]"
          : "bg-transparent"
      }`}
      initial={reduceMotion ? false : { y: -80 }}
      animate={{ y: 0 }}
      transition={{
        duration: reduceMotion ? 0 : 0.7,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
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

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <a
              key={l}
              href={`#${l}`}
              aria-current={active === l ? "location" : undefined}
              className={`relative flex min-h-11 items-center text-[13px] uppercase tracking-widest font-medium transition-colors duration-300 ${
                active === l
                  ? "text-green-700 dark:text-green-400"
                  : "text-slate-600 dark:text-slate-300 hover:text-green-700 dark:hover:text-green-400"
              }`}
            >
              {l}
              {active === l && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute bottom-2 left-0 right-0 h-[2px] bg-green-500 dark:bg-green-500 rounded-full"
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 380, damping: 30 }
                  }
                />
              )}
            </a>
          ))}
        </div>

        {/* Mobile hamburger */}
        <button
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

      {/* Mobile menu — grid-rows 0fr→1fr avoids Framer Motion's
          expensive "auto" height measurement; same 0.3s timing. */}
      <motion.div
        id="mobile-primary-navigation"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        initial={false}
        animate={
          menuOpen
            ? { gridTemplateRows: "1fr", opacity: 1 }
            : { gridTemplateRows: "0fr", opacity: 0 }
        }
        transition={{ duration: reduceMotion ? 0 : 0.3 }}
        className={`md:hidden grid overflow-hidden bg-white/95 dark:bg-gray-950/95 backdrop-blur-lg ${
          menuOpen ? "border-t border-green-100 dark:border-green-900" : ""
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
      </motion.div>
    </motion.nav>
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
  const scrambledName = useTextScramble("Peter Isaac", nameReady, reduceMotion);
  const scrambledTitle = useTextScramble("Backend Developer", titleReady, reduceMotion);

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

      {/* ★ NEW: Random faded green lines */}
      <GreenLines />

      {/* Faint green glow */}
      <div className="absolute w-[500px] h-[500px] rounded-full bg-green-400/[0.04] blur-[100px] pointer-events-none" />

      <div className="relative z-10 text-center px-6">
        {/* Greeting line */}
        <motion.p
          className="text-sm font-mono text-green-800 dark:text-green-400 mb-6 tracking-wider"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : 0.1 }}
        >
          hello, I'm
        </motion.p>

        {/* Name with scramble */}
        <motion.h1
          className="text-5xl sm:text-6xl md:text-8xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.5, delay: reduceMotion ? 0 : 0.2 }}
        >
          <span aria-hidden="true">{scrambledName}</span>
          <span className="sr-only">Peter Isaac</span>
        </motion.h1>

        {/* Title with scramble */}
        <motion.div
          className="mt-4 flex items-center justify-center gap-1 text-lg sm:text-xl md:text-2xl font-mono"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduceMotion ? 0 : 0.95, duration: reduceMotion ? 0 : 0.6 }}
        >
          <span aria-hidden="true" className="text-gray-300 select-none">{">"}</span>
          <span aria-hidden="true" className="text-green-700 dark:text-green-400 font-semibold">{scrambledTitle}</span>
          <span className="sr-only">Backend Developer</span>
        </motion.div>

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

  const stats = [
    { value: "20", label: "Years Old" },
    { value: "1+", label: "Experience" },
    { value: "∞", label: "Curiosity" },
  ];

  return (
    <section id="about" ref={ref} className="py-28 bg-gradient-to-b from-green-50/60 to-white dark:from-gray-900 dark:to-gray-950">
      <div className="max-w-5xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100 mb-12">
            About Me
          </h2>
        </motion.div>

        <div className="grid md:grid-cols-5 gap-12 items-start">
          {/* Text */}
          <motion.div
            className="md:col-span-3 space-y-5 text-slate-600 dark:text-slate-300 leading-relaxed text-[15px]"
            initial={{ opacity: 0, y: 30 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 0.15 }}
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
            <div className="pt-4 flex flex-wrap gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-green-700 dark:text-green-400 bg-green-50 dark:bg-gray-900 px-3 py-1.5 rounded-full border border-green-100 dark:border-green-900">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 dark:bg-green-400" />
                Egypt
              </span>
            </div>
          </motion.div>

          {/* Stats cards */}
          <motion.div
            className="md:col-span-2 space-y-4"
            variants={{
              hidden: {},
              visible: {
                transition: { staggerChildren: 0.15 },
              },
            }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
          >
            <motion.div
              variants={{
                hidden: { opacity: 0, x: -60 },
                visible: {
                  opacity: 1,
                  x: 0,
                  transition: { duration: 0.5, ease: "easeOut" },
                },
              }}
              className="overflow-hidden rounded-2xl border border-green-100/80 bg-white dark:border-green-900 dark:bg-gray-950"
            >
              <img
                src="/peter-isaac.jpg"
                alt="Peter Isaac"
                className="aspect-[4/3] w-full object-cover"
              />
            </motion.div>
            {stats.map((s, _i) => (
                <motion.div
                  key={s.label}
                  className="p-5 rounded-2xl bg-white dark:bg-gray-950 shadow-sm border border-green-100/80 dark:border-green-900 transition-all duration-300"
                  variants={{
                    hidden: { opacity: 0, x: -60 },
                    visible: {
                      opacity: 1,
                      x: 0,
                      transition: { duration: 0.5, ease: "easeOut" },
                    },
                  }}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.3 }}
                  animate={reducedMotion ? "visible" : undefined}
                >
                  <div className="text-3xl font-extrabold text-green-700 dark:text-green-400">
                    {s.value}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 uppercase tracking-wider">
                    {s.label}
                  </div>
                </motion.div>
              ))}
          </motion.div>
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
    items: ["Python"],
  },
  {
    title: "Frameworks & Libraries",
    items: ["React", "Flask (Python)", "Django (Python)"],
  },
  {
    title: "Databases",
    items: ["MySQL", "SQLite"],
  },
  {
    title: "Infrastructure",
    items: ["Docker"],
  },
  {
    title: "Development Tools",
    items: ["Git", "GitHub", "Postman"],
  },
];

const skillDetails: Record<string, { usedIn: string[]; experience: string }> = {
  Python: { usedIn: ["Fodci AI", "Backend API"], experience: "1+ years" },
  "Flask (Python)": { usedIn: ["Backend API"], experience: "1+ years" },
  "Django (Python)": { usedIn: ["Backend API"], experience: "1+ years" },
  React: { usedIn: ["Portfolio Website"], experience: "1+ years" },
  MySQL: { usedIn: ["Backend API"], experience: "1+ years" },
  SQLite: { usedIn: ["FlowEngine"], experience: "1+ years" },
  Docker: { usedIn: ["Fodci AI", "Global4IT"], experience: "1+ years" },
  Git: { usedIn: ["All Projects"], experience: "1+ years" },
  GitHub: { usedIn: ["All Projects"], experience: "1+ years" },
  Postman: { usedIn: ["API Testing"], experience: "1+ years" },
};

function SkillPill({
  name,
  active,
  onHoverChange,
  onSelect,
  onToggle,
}: {
  name: string;
  // Single shared state (owned by `Skills`): only one pill's details
  // are visible at a time. Tapping a pill selects it and it stays
  // visible until a different pill is tapped — no auto-hide timer.
  active: boolean;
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
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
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
    <motion.div
      className="relative inline-flex"
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      variants={{
        hidden: { opacity: 0, y: 15 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.35, ease: "easeOut" },
        },
      }}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      animate={reducedMotion ? "visible" : undefined}
    >
      <motion.button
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
        className="min-h-11 rounded-full bg-green-50 dark:bg-gray-900 px-4 text-sm font-medium text-green-700 dark:text-green-400 border border-green-100 dark:border-green-900 hover:bg-green-100 dark:hover:bg-green-900/40 hover:border-green-300 dark:hover:border-green-700 cursor-pointer select-none"
        whileHover={{
          scale: 1.08,
          y: -3,
          transition: { duration: 0.2 },
        }}
      >
        {name}
      </motion.button>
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
    </motion.div>
  );
}

function Skills() {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  // Which pill's details are visible (null = none). Shared so that
  // tapping a different skill moves the selection there instead of
  // stacking tooltips, and nothing auto-hides on a timer.
  const [activeSkill, setActiveSkill] = useState<string | null>(null);

  return (
    <section id="skills" ref={ref} className="py-28 bg-white dark:bg-gray-950">
      <div className="max-w-5xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7 }}
        >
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
        </motion.div>

        <motion.div
          className="space-y-10"
          variants={{
            hidden: {},
            visible: {
              transition: { staggerChildren: 0.15 },
            },
          }}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          animate={reducedMotion ? "visible" : undefined}
        >
          {skillGroups.map((group) => (
            <motion.div
              key={group.title}
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: { staggerChildren: 0.06 },
                },
              }}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              animate={reducedMotion ? "visible" : undefined}
            >
              <motion.h3
                variants={{
                  hidden: { opacity: 0, y: -10 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.4 },
                  },
                }}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                animate={reducedMotion ? "visible" : undefined}
                className="text-xs font-mono text-slate-600 dark:text-slate-300 uppercase tracking-widest mb-4 max-w-full break-words"
              >
                {group.title}
              </motion.h3>
              <div className="flex flex-wrap gap-2.5">
                {group.items.map((item) => (
                  <SkillPill
                    key={item}
                    name={item}
                    active={activeSkill === item}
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
            </motion.div>
          ))}
        </motion.div>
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
  image: string;
  paragraphs?: string[];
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
    image: "/webhook-delivery-system.png",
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

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Backdrop */}
      <motion.div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      {/* On phones the preview leads the reading flow; at desktop widths the
          modal returns to its deliberate side-by-side composition. */}
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className="relative z-10 grid h-[min(780px,calc(100vh-32px))] w-[94vw] max-w-[1180px] grid-cols-1 grid-rows-[42%_58%] overflow-hidden rounded-[24px] border border-white/10 bg-[#064e3b] shadow-2xl shadow-black/30 sm:h-[min(780px,86vh)] sm:grid-cols-[minmax(0,1.12fr)_minmax(320px,.88fr)] sm:grid-rows-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(380px,.88fr)]"
        initial={{ opacity: 0, scale: 0.92, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 30 }}
        transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
      >
        <div className="relative min-w-0 overflow-hidden bg-[#031c15] p-3 sm:p-4 lg:p-5">
          <img
            src={project.image}
            alt={`${project.name} project preview`}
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
            onClick={onClose}
            className="absolute z-20 right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-white/[0.12] bg-white/[0.06] text-[#f3f4f6] transition-colors hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-green-400 lg:right-[18px] lg:top-[18px]"
            aria-label="Close project details"
          >
            <svg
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
      </motion.div>
    </motion.div>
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
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7 }}
          >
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
          </motion.div>

          <div className="grid sm:grid-cols-2 gap-5">
            {projects.map((p, i) => (
<motion.article
                  key={p.name}
                  className={
                    i > 0
                      ? "group relative overflow-hidden rounded-[22px] border border-emerald-900/10 bg-white/70 shadow-[0_10px_30px_-24px_rgba(6,78,59,0.45)] backdrop-blur-sm dark:border-white/[0.07] dark:bg-white/[0.04] cursor-default pointer-events-none select-none"
                      : "group relative overflow-hidden rounded-[22px] border border-emerald-900/10 bg-white/70 shadow-[0_10px_30px_-24px_rgba(6,78,59,0.45)] backdrop-blur-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-emerald-600/30 hover:shadow-[0_22px_42px_-24px_rgba(6,78,59,0.42)] dark:border-white/[0.07] dark:bg-white/[0.04] dark:hover:border-green-400/25 cursor-pointer"
                  }
                  initial={{ opacity: 0, y: 30 }}
                  animate={inView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.6, delay: i * 0.12 }}
                  onClick={i === 0 ? () => setSelected(p) : undefined}
                  aria-disabled={i > 0 || undefined}
                  tabIndex={i > 0 ? -1 : undefined}
                >
                  <div
                    className={
                      i === 0
                        ? "flex min-h-[220px] flex-col gap-0 sm:flex-row"
                        : "flex min-h-[220px] gap-0"
                    }
                    aria-hidden={i > 0 ? true : undefined}
                    style={
                      i > 0
                        ? {
                            filter: "blur(var(--lock-blur, 2.5px))",
                            opacity: "var(--lock-opacity, 0.75)",
                            userSelect: "none",
                            pointerEvents: "none",
                          }
                        : undefined
                    }
                  >
                   {/* The image is the card's left visual panel, not a second card inside it. */}
                    <div
                      aria-hidden="true"
                      className={
                        i === 0
                          ? "relative h-[190px] w-full min-w-0 flex-shrink-0 overflow-hidden bg-emerald-950/[0.07] sm:h-auto sm:w-[42%] sm:min-w-[116px] sm:self-stretch"
                          : "relative w-[34%] min-w-[116px] flex-shrink-0 self-stretch overflow-hidden bg-emerald-950/[0.07] sm:w-[42%]"
                      }
                    >
                      {i === 0 && (
                        <img
                          src={p.image}
                          alt=""
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />
                      )}
                    </div>

                    {/* Text content */}
                    <div
                      className={
                        i === 0
                          ? "flex min-w-0 flex-1 flex-col p-5 pt-11 sm:p-6"
                          : "flex min-w-0 flex-1 flex-col p-5 sm:p-6"
                      }
                    >
                     {/* Status dot + name */}
                     <div className="flex items-center gap-2 mb-2">
                       <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-green-400" />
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
                 </div>

                 {/* On phones the image leads the card and dissolves downward;
                     from tablet width upward it returns to a left-to-right
                     hand-off. In both cases the preview is what spills into
                     the content, never the other way around. */}
                 {i === 0 && (
                   <div
                     aria-hidden="true"
                     className="pointer-events-none absolute left-0 top-[190px] z-[1] h-14 w-full bg-gradient-to-b from-white/90 via-white/35 to-transparent dark:from-emerald-50/20 dark:via-emerald-50/[0.07] sm:inset-y-0 sm:left-[42%] sm:top-auto sm:h-auto sm:w-14 sm:bg-gradient-to-r"
                   />
                 )}

                   {i === 0 && (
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
                   )}

                  {/* Keep future projects visibly locked until their details are ready. */}
                  {i > 0 && (
                    <div
                      className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl pointer-events-none"
                      style={{
                        backdropFilter: "blur(var(--lock-overlay-blur, 1.5px))",
                        WebkitBackdropFilter:
                          "blur(var(--lock-overlay-blur, 1.5px))",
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
                </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* Project detail modal */}
      <AnimatePresence>
        {selected && (
          <ProjectModal
            project={selected}
            onClose={handleCloseModal}
          />
        )}
      </AnimatePresence>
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

  return (
    <section id="contact" ref={ref} className="pt-28 pb-20 bg-white dark:bg-gray-950">
      <div className="max-w-5xl mx-auto px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            Let's Connect
          </h2>
          <p className="text-slate-600 dark:text-slate-300 max-w-md mx-auto text-[15px] leading-relaxed mb-14">
            I'm always open to discussing new projects, creative ideas, or
            opportunities to be part of something great.
          </p>
        </motion.div>

        <motion.div
          className="flex flex-wrap justify-center gap-4"
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, delay: 0.25 }}
        >
          {socials.map((s) => (
            <motion.a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 px-5 py-3 rounded-full border border-green-200 dark:border-green-900 hover:bg-green-50 dark:hover:bg-green-900/20 hover:border-green-400 transition-all duration-300"
              whileHover={{ y: -2 }}
            >
              <span className="w-9 h-9 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center text-green-700 dark:text-green-400 font-mono text-xs font-bold group-hover:bg-green-200 dark:group-hover:bg-green-800 transition-colors">
                {s.icon}
              </span>
              <span className="text-slate-700 dark:text-slate-300 text-sm font-medium">
                {s.label}
              </span>
            </motion.a>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────
   APP — puts it all together
   (Footer lives in components/Footer so /admin and /feedback
   can render the exact same footer.)
   ──────────────────────────────────────────── */

/* ────────────────────────────────────────────
   APP — puts it all together
   ──────────────────────────────────────────── */
export default function HomePage() {
  return (
    <MotionConfig reducedMotion="user">
      <>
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
    </MotionConfig>
  );
}
