/* Injects the server-rendered homepage markup into dist/index.html so
   the hero, navigation and content are present in the initial HTML
   response (better LCP / SEO) before React hydrates on the client.
   Also inlines the built stylesheet to remove the render-blocking CSS
   request from the critical path. */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const htmlPath = path.join(root, "dist", "index.html");
const ssrEntryPath = path.join(root, "dist-ssr", "ssr-entry.mjs");
const marker = '<div id="root"></div>';

const [{ renderHome }, html] = await Promise.all([
  import(pathToFileURL(ssrEntryPath).href),
  fs.readFile(htmlPath, "utf8"),
]);

if (!html.includes(marker)) {
  throw new Error(`Prerender marker ${marker} was not found in dist/index.html`);
}

const appHtml = renderHome();
if (!appHtml.trim()) {
  throw new Error("SSR render returned empty markup");
}

let output = html.replace(marker, `<div id="root">${appHtml}</div>`);

/* Inline the single Vite-emitted stylesheet so the document paints
   without waiting on a separate CSS request. The CSP already allows
   inline styles (`style-src 'self' 'unsafe-inline'`). */
const stylesheetTag = output.match(
  /<link\b[^>]*\brel="stylesheet"[^>]*>/i
)?.[0];
if (stylesheetTag) {
  const href = stylesheetTag.match(/\bhref="([^"]+)"/i)?.[1];
  if (!href) {
    throw new Error(`Stylesheet link has no href: ${stylesheetTag}`);
  }
  const cssPath = path.join(root, "dist", href.replace(/^\//, ""));
  const css = (await fs.readFile(cssPath, "utf8")).replace(
    /<\/style/gi,
    "<\\/style"
  );
  output = output.replace(stylesheetTag, `<style>${css}</style>`);
  await fs.rm(cssPath, { force: true });
  console.log(
    `Inlined stylesheet ${href} into dist/index.html (${css.length} chars).`
  );
} else {
  console.warn("No stylesheet link found to inline.");
}

await fs.writeFile(htmlPath, output, "utf8");
console.log(`Prerendered homepage markup into dist/index.html (${appHtml.length} chars).`);
