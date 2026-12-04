/* Pure helpers of the asset pipeline (no dependencies, unit-tested from tests/p1-asset-rules.test.ts). */

/** What the pipeline does with one file under public/ (forward-slash relative path). */
export function classify(rel, config) {
  if ((config.exclude ?? []).some((re) => re.test(rel))) return { op: 'exclude' };
  if ((config.copy ?? []).some((re) => re.test(rel))) return { op: 'copy' };
  for (const kind of ['ktx2', 'web', 'png', 'glb']) {
    const rule = (config[kind] ?? []).find((r) => r.match.test(rel));
    if (rule) return { op: kind, rule, keepOriginal: (config.keepOriginal ?? []).some((re) => re.test(rel)) };
  }
  return { op: 'copy' };
}

/** `assets/sky/cloud_01.png` → `assets/sky/cloud_01.webp` */
export function variant(rel, ext) {
  return rel.replace(/\.[^./]+$/, `.${ext}`);
}

/** Size an image is encoded at: fits `maxPx` on its longest side, never enlarged; KTX2 wants multiples of 4. */
export function targetSize(w, h, maxPx, multipleOf4 = false) {
  let tw = w;
  let th = h;
  if (maxPx && Math.max(w, h) > maxPx) {
    const k = maxPx / Math.max(w, h);
    tw = Math.max(1, Math.round(w * k));
    th = Math.max(1, Math.round(h * k));
  }
  if (multipleOf4) {
    tw = Math.max(4, Math.round(tw / 4) * 4);
    th = Math.max(4, Math.round(th / 4) * 4);
  }
  return [tw, th];
}

/** Same stem in one folder (a.jpg + a.png) would collide on a.webp / a.ktx2. */
export function stemCollisions(rels) {
  const seen = new Map();
  const out = [];
  for (const r of rels) {
    const stem = r.replace(/\.[^./]+$/, '');
    if (seen.has(stem)) out.push([seen.get(stem), r]);
    else seen.set(stem, r);
  }
  return out;
}

/** Inline the manifest into index.html (before the first module script, so it is there when the bundle runs). */
export function inlineManifest(html, manifest) {
  const json = JSON.stringify(manifest).replace(/</g, '\\u003c');
  const tag = `<script>window.__TF_ASSETS=${json}</script>`;
  if (html.includes('window.__TF_ASSETS=')) return html.replace(/<script>window\.__TF_ASSETS=.*?<\/script>/s, tag);
  const i = html.search(/<script[^>]*type="module"/);
  return i >= 0 ? html.slice(0, i) + tag + '\n    ' + html.slice(i) : html.replace('</head>', `${tag}\n</head>`);
}
