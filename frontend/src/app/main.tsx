import { StrictMode, Suspense, lazy } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { injectSpeedInsights } from "@vercel/speed-insights";
import "../styles/global.css";

/* The homepage is the primary, prerendered route: importing it eagerly keeps
   it in the entry bundle so there is no dynamic-import waterfall and the
   prerendered HTML can hydrate immediately. /admin and /feedback stay lazy
   because they are private, rarely visited routes. */
import HomePage from "../features/home/HomePage";

const AdminPage = lazy(() => import("../features/admin/AdminPage"));
const FeedbackPage = lazy(() => import("../features/feedback/FeedbackPage"));

/* Minimal pathname router — no new dependencies.
   "/" renders the public portfolio homepage.
   "/admin" renders the private testimonials panel.
   "/feedback" renders the client feedback prototype.
   Neither page is linked from the public navbar. */
function getRoute(): "admin" | "feedback" | "home" {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/admin") return "admin";
  if (path === "/feedback") return "feedback";
  return "home";
}

const rootElement = document.getElementById("root")!;
const route = getRoute();

const page =
  route === "admin" ? (
    <AdminPage />
  ) : route === "feedback" ? (
    <FeedbackPage />
  ) : (
    <HomePage />
  );

const app = (
  <StrictMode>
    {/* Invisible fallback so lazy private routes swap in without a spinner. */}
    <Suspense fallback={null}>{page}</Suspense>
  </StrictMode>
);

if (route === "home" && rootElement.hasChildNodes()) {
  hydrateRoot(rootElement, app);
} else {
  createRoot(rootElement).render(app);
}

/* Real-user Core Web Vitals (LCP, INP, CLS) via Vercel Speed Insights.
   Production only; the injected script is same-origin (CSP 'self'). */
if (import.meta.env.PROD) {
  injectSpeedInsights();
}
