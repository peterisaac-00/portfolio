/* Injects the server-rendered homepage markup into dist/index.html so
   the hero, navigation and content are present in the initial HTML
   response (better LCP / SEO) before React hydrates on the client.
   Also inlines the built stylesheet into every HTML entry so the
   document paints without waiting on a separate CSS request. /admin and
   /feedback keep their own minimal shells (no homepage markup). */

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
const entryFiles = ["index.html", "admin.html", "feedback.html"];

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

const indexHtml = html.replace(marker, `<div id="root">${appHtml}</div>`);

/* Inline Vite-emitted stylesheets so every document paints without waiting
   on a separate CSS request. The CSP already allows inline styles
   (`style-src 'self' 'unsafe-inline'`). All files are processed before the
   stylesheet assets are removed, since entries can share one CSS chunk. */
const stylesheetsToRemove = new Set();

async function inlineStylesheets(source, fileLabel) {
  let output = source;
  const stylesheetTags =
    output.match(/<link\b[^>]*\brel="stylesheet"[^>]*>/gi) ?? [];
  for (const stylesheetTag of stylesheetTags) {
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
    stylesheetsToRemove.add(cssPath);
    console.log(
      `Inlined stylesheet ${href} into dist/${fileLabel} (${css.length} chars).`
    );
  }
  if (stylesheetTags.length === 0) {
    console.warn(`No stylesheet link found to inline in dist/${fileLabel}.`);
  }
  return output;
}

await fs.writeFile(
  htmlPath,
  await inlineStylesheets(indexHtml, "index.html"),
  "utf8"
);

for (const entryFile of entryFiles.slice(1)) {
  const filePath = path.join(root, "dist", entryFile);
  const source = await fs.readFile(filePath, "utf8");
  await fs.writeFile(
    filePath,
    await inlineStylesheets(source, entryFile),
    "utf8"
  );
}

for (const cssPath of stylesheetsToRemove) {
  await fs.rm(cssPath, { force: true });
}

console.log(
  `Prerendered homepage markup into dist/index.html (${appHtml.length} chars).`
);
