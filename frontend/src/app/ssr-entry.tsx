import { Suspense } from "react";
import { renderToString } from "react-dom/server";
import HomePage from "../features/home/HomePage";

/* Build-time entry used by config/prerender.mjs to bake the homepage
   markup into dist/index.html. The Suspense boundary must mirror
   main.tsx so React hydrates the same tree shape. */
export function renderHome(): string {
  return renderToString(
    <Suspense fallback={null}>
      <HomePage />
    </Suspense>
  );
}
