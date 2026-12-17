#!/usr/bin/env node
/**
 * GFX-44 (ITEMS/GFX) «painted icons»: bakes the flat SVG item icons (client/public/icons/<id>.svg, scripts/gen-icons.py
 * style: flat fills + a dark #2b2118 outline) into lit, textured 128 px PNGs that sit next to the painted PNGs of the art
 * lane (client/public/icons/<id>.png) without the bag looking like two styles. Offline, in the pre-installed Chromium;
 * the game only loads the result (client/public/icons/baked/<id>.png, listed in client/src/ui/panels/items-icons-baked.ts).
 *
 * Per pixel, on a 3x canvas (384 px) that is then filtered down to 128 px:
 * - the dark outline is repainted as a darker shade of the colour beside it (painted icons have no black ink line);
 * - a height field = a soft dome from the shape's alpha (the object is round, not a sticker) + a little relief from the
 *   colour's lightness (folds, grooves, the stitched lines of the SVG);
 * - normals from that height, lit by a warm key light from the top left and a cool fill, plus ambient occlusion at the
 *   rims; metal (grey, unsaturated) gets a sharp highlight, leather / wood / cloth a soft sheen;
 * - a material grain: value noise at two scales, stronger and streaked along x for wood, fine for cloth, almost none for metal;
 * - a soft contact shadow to the bottom right, like the painted icons.
 *
 * Usage: node scripts/items-bake-icons.mjs [id …]   (no ids = every id in the BAKE list below)
 *        --sheet <file.png>  also writes a before/after contact sheet (flat SVG | baked PNG | a painted PNG for scale)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ICONS = path.join(ROOT, 'client/public/icons');
const OUT = path.join(ICONS, 'baked');

/** The items with only a flat SVG (no painted PNG and no alias to one) on 2026-12-17. */
export const BAKE = (
  'bow arrow blunt_arrow crossbow_bolt crossbow sawdust slag vegetables saddle repair_kit thread strap resin waxed_leather ' +
  'canvas rivet horseshoe waxed_boots canvas_coat field_hat work_gloves canvas_pack iron_rod iron_sheet pack_saddle ' +
  'horse_blanket wood_stirrups iron_stirrups rope_halter leather_bridle iron_shoes studded_shoes quilted_barding plume'
).split(' ');

/** Grain kind per item (default 'leather'): drives the noise and the highlight. */
export const GRAIN = {
  bow: 'wood', arrow: 'wood', blunt_arrow: 'wood', crossbow_bolt: 'wood', crossbow: 'wood', wood_stirrups: 'wood', sawdust: 'grain',
  slag: 'stone', vegetables: 'veg', thread: 'cloth', canvas: 'cloth', canvas_coat: 'cloth', field_hat: 'cloth', canvas_pack: 'cloth',
  horse_blanket: 'cloth', quilted_barding: 'cloth', rope_halter: 'cloth', plume: 'cloth', resin: 'glass',
  rivet: 'metal', horseshoe: 'metal', iron_rod: 'metal', iron_sheet: 'metal', iron_stirrups: 'metal', iron_shoes: 'metal', studded_shoes: 'metal',
};

const args = process.argv.slice(2);
const sheetAt = args.indexOf('--sheet');
const sheet = sheetAt >= 0 ? args.splice(sheetAt, 2)[1] : null;
const ids = args.length ? args : BAKE;

/** Runs inside the page: SVG text → PNG data URL. Self-contained (serialised by Playwright). */
function bakeInPage({ svg, grain }) {
  const N = 384, OUTN = 128;
  const img = new Image();
  return new Promise((resolve, reject) => {
    img.onerror = () => reject(new Error('svg did not load'));
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = N;
      const g = cv.getContext('2d', { willReadFrequently: true });
      // fit the drawn shape (not the SVG's own margin) to 86 % of the frame, a little up-left: room for the contact
      // shadow, the same fill as the painted icons
      g.drawImage(img, 0, 0, N, N);
      const pre = g.getImageData(0, 0, N, N).data;
      let x0 = N, y0 = N, x1 = -1, y1 = -1;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (pre[(y * N + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const k = (N * 0.86) / Math.max(1, x1 - x0 + 1, y1 - y0 + 1);
      const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2;
      g.clearRect(0, 0, N, N);
      g.setTransform(k, 0, 0, k, N * 0.48 - cx * k, N * 0.47 - cy * k);
      g.drawImage(img, 0, 0, N, N);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const src = g.getImageData(0, 0, N, N).data;
      const P = N * N;
      const A = new Float32Array(P), R = new Float32Array(P), G = new Float32Array(P), B = new Float32Array(P);
      for (let i = 0; i < P; i++) { A[i] = src[i * 4 + 3] / 255; R[i] = src[i * 4] / 255; G[i] = src[i * 4 + 1] / 255; B[i] = src[i * 4 + 2] / 255; }

      const blur = (inp, r, passes = 3) => { // separable box blur, 3 passes ≈ gaussian
        let a = Float32Array.from(inp), b = new Float32Array(P);
        for (let p = 0; p < passes; p++) {
          for (let y = 0; y < N; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * N + Math.min(N - 1, Math.max(0, x))]; for (let x = 0; x < N; x++) { b[y * N + x] = s / (2 * r + 1); s += a[y * N + Math.min(N - 1, x + r + 1)] - a[y * N + Math.max(0, x - r)]; } }
          for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(N - 1, Math.max(0, y)) * N + x]; for (let y = 0; y < N; y++) { a[y * N + x] = s / (2 * r + 1); s += b[Math.min(N - 1, y + r + 1) * N + x] - b[Math.max(0, y - r) * N + x]; } }
        }
        return a;
      };

      // 1. outline ink → a darker shade of the colour beside it
      const ink = new Float32Array(P);
      for (let i = 0; i < P; i++) {
        const d = Math.abs(R[i] - 0x2b / 255) + Math.abs(G[i] - 0x21 / 255) + Math.abs(B[i] - 0x18 / 255);
        ink[i] = A[i] > 0.05 && d < 0.16 ? 1 : 0;
      }
      const wPaint = new Float32Array(P), rP = new Float32Array(P), gP = new Float32Array(P), bP = new Float32Array(P);
      for (let i = 0; i < P; i++) { const w = A[i] * (1 - ink[i]); wPaint[i] = w; rP[i] = R[i] * w; gP[i] = G[i] * w; bP[i] = B[i] * w; }
      const bw = blur(wPaint, 7, 2), br = blur(rP, 7, 2), bg = blur(gP, 7, 2), bb = blur(bP, 7, 2);
      for (let i = 0; i < P; i++) {
        if (!ink[i]) continue;
        const w = bw[i];
        if (w > 0.02) { R[i] = (br[i] / w) * 0.42; G[i] = (bg[i] / w) * 0.4; B[i] = (bb[i] / w) * 0.38; }
        else { R[i] = 0.2; G[i] = 0.15; B[i] = 0.11; }
      }

      // 2. height: a soft dome from alpha + relief from lightness (ink lines become grooves)
      const lum = new Float32Array(P);
      for (let i = 0; i < P; i++) lum[i] = (0.3 * R[i] + 0.59 * G[i] + 0.11 * B[i]) * A[i] - ink[i] * 0.25 * A[i];
      const dome = blur(A, 9), domeWide = blur(A, 22), relief = blur(lum, 2);
      const H = new Float32Array(P);
      for (let i = 0; i < P; i++) H[i] = dome[i] * 0.7 + domeWide[i] * 0.5 + relief[i] * 0.35;

      // 3. grain noise (value noise, two octaves; wood is streaked along x)
      const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
      const vnoise = (x, y) => {
        const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
      };
      const GR = {
        wood: { amp: 0.22, sx: 0.025, sy: 0.22, fine: 0.05, spec: 0.18, shin: 14 },
        leather: { amp: 0.1, sx: 0.12, sy: 0.12, fine: 0.12, spec: 0.22, shin: 10 },
        cloth: { amp: 0.1, sx: 0.3, sy: 0.3, fine: 0.14, spec: 0.06, shin: 6 },
        metal: { amp: 0.1, sx: 0.04, sy: 0.04, fine: 0.03, spec: 0.85, shin: 34 },
        stone: { amp: 0.14, sx: 0.07, sy: 0.07, fine: 0.08, spec: 0.25, shin: 18 },
        grain: { amp: 0.18, sx: 0.3, sy: 0.3, fine: 0.14, spec: 0.05, shin: 6 },
        veg: { amp: 0.08, sx: 0.06, sy: 0.06, fine: 0.04, spec: 0.35, shin: 20 },
        glass: { amp: 0.05, sx: 0.05, sy: 0.05, fine: 0.02, spec: 0.9, shin: 40 },
      }[grain] ?? { amp: 0.1, sx: 0.09, sy: 0.09, fine: 0.06, spec: 0.22, shin: 10 };

      // 4. light
      const L = [-0.48, -0.62, 0.62], Ln = Math.hypot(...L); for (let k = 0; k < 3; k++) L[k] /= Ln;
      const F = [0.6, 0.2, 0.77], Fn = Math.hypot(...F); for (let k = 0; k < 3; k++) F[k] /= Fn;
      const Hh = [L[0], L[1], L[2] + 1], Hn = Math.hypot(...Hh); for (let k = 0; k < 3; k++) Hh[k] /= Hn;
      const ao = blur(A, 5);
      const shadow = blur(A, 10);
      const sOff = Math.round(N * 0.022), sOffY = Math.round(N * 0.03);

      const out = g.createImageData(N, N), o = out.data;
      const S = 9; // height → slope gain
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x;
        // contact shadow under the object
        const sx = x - sOff, sy = y - sOffY;
        const sh = sx >= 0 && sy >= 0 ? shadow[sy * N + sx] * 0.42 : 0;
        const a = A[i];
        if (a <= 0.003) { o[i * 4] = 18; o[i * 4 + 1] = 12; o[i * 4 + 2] = 8; o[i * 4 + 3] = Math.round(sh * 255); continue; }
        const hx = (H[y * N + Math.min(N - 1, x + 1)] - H[y * N + Math.max(0, x - 1)]) * S;
        const hy = (H[Math.min(N - 1, y + 1) * N + x] - H[Math.max(0, y - 1) * N + x]) * S;
        let nx = -hx, ny = -hy, nz = 1; const nn = Math.hypot(nx, ny, nz); nx /= nn; ny /= nn; nz /= nn;
        const dif = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
        const fil = Math.max(0, nx * F[0] + ny * F[1] + nz * F[2]);
        const spec = Math.pow(Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]), GR.shin) * GR.spec;
        const occl = 0.72 + 0.28 * Math.min(1, ao[i] * 1.15);
        const n1 = vnoise(x * GR.sx, y * GR.sy) - 0.5, n2 = vnoise(x * 0.55 + 17, y * 0.55 + 5) - 0.5;
        const tex = 1 + n1 * GR.amp * 2 + n2 * GR.fine;
        const grad = 1.06 - 0.14 * (y / N);
        const lit = (0.36 + 0.78 * dif) * occl * grad;
        const warm = (vnoise(x * 0.03 + 50, y * 0.03 + 9) - 0.5) * 0.12; // slow warm / cool drift, like paint
        const r = R[i] * tex * (1 + warm) * (lit + fil * 0.1) + spec + fil * 0.03;
        const gg = G[i] * tex * (lit + fil * 0.12) + spec * 0.95 + fil * 0.035;
        const b = B[i] * tex * (1 - warm) * (lit + fil * 0.16) + spec * 0.85 + fil * 0.05;
        // composite over the shadow (straight alpha)
        const oa = a + sh * (1 - a);
        const mix = (c, sc) => (c * a + sc * sh * (1 - a)) / Math.max(1e-4, oa);
        o[i * 4] = Math.round(Math.min(1, mix(r, 0.07)) * 255);
        o[i * 4 + 1] = Math.round(Math.min(1, mix(gg, 0.05)) * 255);
        o[i * 4 + 2] = Math.round(Math.min(1, mix(b, 0.03)) * 255);
        o[i * 4 + 3] = Math.round(oa * 255);
      }
      g.putImageData(out, 0, 0);
      // 5. filter down to 128 px in two halvings-ish steps for a clean edge
      const mid = document.createElement('canvas'); mid.width = mid.height = N / 1.5;
      const mg = mid.getContext('2d'); mg.imageSmoothingQuality = 'high'; mg.drawImage(cv, 0, 0, mid.width, mid.height);
      const fin = document.createElement('canvas'); fin.width = fin.height = OUTN;
      const fg = fin.getContext('2d'); fg.imageSmoothingQuality = 'high'; fg.drawImage(mid, 0, 0, OUTN, OUTN);
      resolve(fin.toDataURL('image/png'));
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  });
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
fs.mkdirSync(OUT, { recursive: true });
for (const id of ids) {
  const svg = fs.readFileSync(path.join(ICONS, `${id}.svg`), 'utf8');
  const url = await page.evaluate(bakeInPage, { svg, grain: GRAIN[id] ?? 'leather' });
  fs.writeFileSync(path.join(OUT, `${id}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
console.log(`baked ${ids.length} icons → ${path.relative(ROOT, OUT)}`);

if (sheet) {
  const b64 = (f) => 'data:image/' + (f.endsWith('.svg') ? 'svg+xml' : 'png') + ';base64,' + fs.readFileSync(f).toString('base64');
  const cell = (id) => `<div class="c"><img src="${b64(path.join(ICONS, id + '.svg'))}"><img src="${b64(path.join(OUT, id + '.png'))}"><div>${id}</div></div>`;
  const painted = ['axe', 'rope', 'leather', 'ingot', 'trail_boots', 'cloth_hat'].map((id) => `<div class="c"><img src="${b64(path.join(ICONS, id + '.png'))}"><div>${id} (painted)</div></div>`).join('');
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.setContent(`<style>body{background:#2a211a;margin:8px;font:11px sans-serif;color:#d8cbb8}.c{display:inline-block;width:${(process.env.SZ||64)*2+22}px;margin:4px;text-align:center}img{width:${process.env.SZ||64}px;height:${process.env.SZ||64}px;background:#3a3026;border-radius:8px;margin:1px}</style>${ids.map(cell).join('')}<hr>${painted}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: sheet, fullPage: true });
  console.log('sheet →', sheet);
}
await browser.close();
