import { useRef, type CSSProperties } from "react";
import { useInView } from "../hooks/useInView";
import { useReducedMotion } from "../hooks/useReducedMotion";

/* ────────────────────────────────────────────
   Shared site footer (+ the `socials` data reused by Contact).
   Rendered on the homepage, /admin and /feedback so all
   pages close with the exact same information.
   Quick-nav links use "/#..." (not bare "#...") so they work
   from any route; on the homepage that is still a same-document
   fragment navigation (no reload, smooth scroll preserved).
   ──────────────────────────────────────────── */

export const socials = [
  { label: "GitHub", href: "https://github.com/peterisaac-00", icon: "GH" },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/peter-isaac-138623332/",
    icon: "LI",
  },
  { label: "Email", href: "mailto:lunagleam1@gmail.com", icon: "@" },
  {
    label: "Twitter / X",
    href: "https://x.com/peterisaac_0",
    icon: "X",
  },
  {
    label: "WhatsApp",
    href: "https://wa.me/201211295898?text=Hi%20Peter%2C%20I%20found%20your%20portfolio%20and%20wanted%20to%20reach%20out",
    icon: "WA",
  },
];

/* ────────────────────────────────────────────
   FOOTER
   Calm closing — shares the atmospheric surface used by Projects.
   Logo + quick nav + socials, copyright centered below.
   ──────────────────────────────────────────── */
export default function Footer() {
  const reduceMotion = useReducedMotion();
  const footerRef = useRef<HTMLElement>(null);
  const inView = useInView(footerRef, { once: true, amount: 0.2 });
  const visible = inView || reduceMotion;
  const footerLinks = [
    "home",
    "about",
    "skills",
    "projects",
    "testimonials",
    "contact",
  ];

  return (
    <footer
      ref={footerRef}
      className="reveal ambient-section-surface text-gray-900 dark:text-white"
      data-visible={visible}
      style={{
        "--reveal-y": "16px",
        "--reveal-duration": "0.4s",
        "--reveal-ease": "ease-out",
      } as CSSProperties}
    >
      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-8">
          {/* Logo — consistent with Navigation */}
          <a href="/#home" className="inline-flex min-h-11 items-center font-mono text-lg tracking-tight shrink-0">
            <span className="text-emerald-800 dark:text-green-400">{"<"}</span>
            <span className="font-semibold text-gray-900 dark:text-white">Peter</span>
            <span className="text-emerald-800 dark:text-green-400">{" />"}</span>
          </a>

          {/* Quick nav */}
          <nav aria-label="Footer navigation" className="flex flex-wrap justify-center gap-x-2 gap-y-2">
            {footerLinks.map((l) => (
              <a
                key={l}
                href={`/#${l}`}
                className="inline-flex min-h-11 items-center px-2 text-xs font-mono text-slate-700 dark:text-slate-300 hover:text-emerald-800 dark:hover:text-green-300 transition-colors duration-300"
              >
                {l}
              </a>
            ))}
          </nav>

          {/* Socials — reuses the `socials` array above */}
          <div className="flex max-w-full flex-wrap justify-center gap-3">
            {socials.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                title={s.label}
                className="h-11 w-11 flex-none rounded-full bg-white/70 dark:bg-white/[0.06] border border-emerald-900/10 dark:border-white/[0.08] flex items-center justify-center text-emerald-800 dark:text-green-300 font-mono text-xs font-bold hover:bg-emerald-50 dark:hover:bg-white/[0.12] hover:border-emerald-700/20 dark:hover:border-green-400/20 transition-all duration-300"
              >
                {s.icon}
              </a>
            ))}
          </div>
        </div>

        {/* Bottom line — copyright moved out of Contact */}
        <div className="mt-10 pt-6 border-t border-emerald-950/10 dark:border-white/[0.06] text-center">
          <p className="text-xs font-mono text-slate-600 dark:text-green-100/80">
            {"/* © " +
              new Date().getFullYear() +
              " Peter Isaac — backend by day, backend by night. */"}
          </p>
        </div>
      </div>
    </footer>
  );
}
