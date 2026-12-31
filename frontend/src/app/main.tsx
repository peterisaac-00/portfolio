import { StrictMode, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { injectSpeedInsights } from "@vercel/speed-insights";
import "../styles/global.css";

/* The homepage is the primary, prerendered route: importing it eagerly keeps
   it in the entry bundle so there is no dynamic-import waterfall and the
   prerendered HTML can hydrate immediately. /admin and /feedback have their
   own HTML shells and entry points (admin.tsx / feedback.tsx). */
import HomePage from "../features/home/HomePage";

const rootElement = document.getElementById("root")!;

const app = (
  <StrictMode>
    {/* Suspense boundary must mirror ssr-entry.tsx so hydration matches. */}
    <Suspense fallback={null}>
      <HomePage />
    </Suspense>
  </StrictMode>
);

if (rootElement.hasChildNodes()) {
  hydrateRoot(rootElement, app);
} else {
  createRoot(rootElement).render(app);
}

/* Real-user Core Web Vitals (LCP, INP, CLS) via Vercel Speed Insights.
   Production only; the injected script is same-origin (CSP 'self'). */
if (import.meta.env.PROD) {
  injectSpeedInsights();
}
