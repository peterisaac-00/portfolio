/* One-off / repeatable asset optimization for public images.
   Source originals live in frontend/src/assets/originals and are never
   bundled or served. Run with: node config/optimize-assets.mjs */

import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const originals = path.join(root, "frontend/src/assets/originals");
const publicDir = path.join(root, "frontend/public");
const projectDir = path.join(root, "frontend/src/assets/projects");

const faviconSource = path.join(originals, "favicon-source.png");
const projectSource = path.join(originals, "webhook-delivery-system.png");

async function buildIcon(size, file, { flatten = false } = {}) {
  let pipeline = sharp(faviconSource).resize(size, size, { fit: "cover" });
  if (flatten) pipeline = pipeline.flatten({ background: "#ffffff" });
  await pipeline
    .png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 })
    .toFile(path.join(publicDir, file));
}

await Promise.all([
  buildIcon(64, "favicon.png"),
  buildIcon(180, "apple-touch-icon.png", { flatten: true }),
  buildIcon(192, "icon-192.png"),
  buildIcon(512, "icon-512.png"),
]);

/* Social share preview — 1200x630 branded card. */
const ogSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#031c15"/>
      <stop offset="0.55" stop-color="#052e22"/>
      <stop offset="1" stop-color="#064e3b"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.82" cy="0.18" r="0.65">
      <stop offset="0" stop-color="#22c55e" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#22c55e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g stroke="#22c55e" stroke-opacity="0.12" stroke-width="1">
    <path d="M80 480 L420 300 L760 420 L1120 190"/>
    <path d="M120 130 L460 230 L820 110 L1090 330"/>
  </g>
  <g fill="#4ade80">
    <circle cx="80" cy="480" r="4"/>
    <circle cx="420" cy="300" r="5"/>
    <circle cx="760" cy="420" r="4"/>
    <circle cx="1120" cy="190" r="5"/>
    <circle cx="120" cy="130" r="4"/>
    <circle cx="460" cy="230" r="5"/>
    <circle cx="820" cy="110" r="4"/>
  </g>
  <text x="92" y="136" font-family="Consolas, 'Courier New', monospace" font-size="34" font-weight="700" fill="#4ade80">&lt; Peter /&gt;</text>
  <text x="92" y="300" font-family="'Segoe UI', Arial, sans-serif" font-size="108" font-weight="800" fill="#f0fdf4">Peter Isaac</text>
  <text x="96" y="372" font-family="Consolas, 'Courier New', monospace" font-size="40" fill="#86efac">&gt; Backend Developer</text>
  <text x="96" y="522" font-family="'Segoe UI', Arial, sans-serif" font-size="30" fill="#bbf7d0">Reliable, maintainable backend systems</text>
  <text x="96" y="574" font-family="Consolas, 'Courier New', monospace" font-size="26" fill="#6ee7b7">www.peterisaac.me</text>
</svg>`;

await sharp(Buffer.from(ogSvg))
  .png({ compressionLevel: 9, palette: true, quality: 92, effort: 10 })
  .toFile(path.join(publicDir, "og-image.png"));

/* Responsive project screenshot — AVIF + WebP + JPEG fallback. */
const widths = [480, 800, 1200];
for (const width of widths) {
  const resized = sharp(projectSource).resize({ width, withoutEnlargement: true });
  await Promise.all([
    resized
      .clone()
      .avif({ quality: 52, effort: 6 })
      .toFile(path.join(projectDir, `webhook-${width}.avif`)),
    resized
      .clone()
      .webp({ quality: 78, effort: 6 })
      .toFile(path.join(projectDir, `webhook-${width}.webp`)),
    resized
      .clone()
      .jpeg({ quality: 80, mozjpeg: true })
      .toFile(path.join(projectDir, `webhook-${width}.jpg`)),
  ]);
}

console.log("Optimized assets written.");
