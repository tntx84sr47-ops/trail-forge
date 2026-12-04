/**
 * P1: what the asset pipeline (client/scripts/build-assets.mjs) produced for each picture, and how to pick the
 * best variant on this device. The build inlines the manifest into index.html as `window.__TF_ASSETS`; in
 * `vite dev` there is none and every lookup falls back to the original JPG/PNG.
 */

export interface AssetEntry {
  /** encoded size [w, h] */
  s: [number, number];
  /** 1 → <name>.ktx2 exists */
  k?: 1;
  /** 1 → <name>.webp exists */
  w?: 1;
  /** 1 → <name>.avif exists */
  a?: 1;
  /** 0 → the original JPG/PNG is not shipped */
  o?: 0;
  /** 1 → the file under the original name holds WebP data (one file per UI picture; browsers sniff image bytes) */
  x?: 1;
  /** average RGBA (KTX2 textures): placeholder colour while loading */
  c?: [number, number, number, number];
}
export interface AssetManifest {
  v: number;
  a: Record<string, AssetEntry>;
}

declare global {
  interface Window {
    __TF_ASSETS?: AssetManifest;
  }
}

export function manifest(): AssetManifest | null {
  return typeof window !== 'undefined' ? (window.__TF_ASSETS ?? null) : null;
}

/** App base ('./' → the folder of index.html), as an absolute URL. */
function baseHref(): string {
  return new URL(import.meta.env?.BASE_URL ?? './', document.baseURI).href;
}

/** './assets/sky/a.jpg', 'assets/sky/a.jpg' or an absolute URL under the app → 'assets/sky/a.jpg' (null if outside). */
export function toRel(url: string): string | null {
  if (!/^[a-z]+:/i.test(url) && !url.startsWith('/')) return url.replace(/^\.\//, '').replace(/[?#].*$/, '');
  const href = new URL(url, document.baseURI).href.replace(/[?#].*$/, '');
  const base = baseHref();
  return href.startsWith(base) ? href.slice(base.length) : null;
}

export function entryOf(url: string): { rel: string; e: AssetEntry } | null {
  const m = manifest();
  const rel = toRel(url);
  if (!m || !rel) return null;
  const e = m.a[rel];
  return e ? { rel, e } : null;
}

export const withExt = (rel: string, ext: string): string => rel.replace(/\.[^./]+$/, `.${ext}`);
const abs = (rel: string): string => new URL(rel, baseHref()).href;

/* ---------- format support for HTML/CSS pictures ---------- */

let webpOk: boolean | null = null;
let avifOk = false;

export function supportsWebp(): boolean {
  if (webpOk === null) {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      webpOk = c.toDataURL('image/webp').startsWith('data:image/webp');
    } catch {
      webpOk = false;
    }
    // Safari ≥ 14 decodes WebP but cannot encode it in toDataURL
    if (!webpOk && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|CriOS/.test(navigator.userAgent)) webpOk = true;
  }
  return webpOk;
}

/** Decodes a 1×1 AVIF once; until it answers, pictures use WebP. */
export const avifReady: Promise<boolean> =
  typeof Image === 'undefined'
    ? Promise.resolve(false)
    : new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve((avifOk = img.width > 0));
        img.onerror = () => resolve(false);
        img.src =
          'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAACQAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAsbWRhdBIACgc4AAaQENBpMhcZQmMEwAA0AACQQMkcYUuNGtYQVLH7IA==';
      });

/**
 * Best URL for a picture shown in HTML/CSS: AVIF, else WebP, else the (re-encoded) original.
 * `path` as the code always wrote it ('./assets/ui2/x.png', 'assets/…', 'icons/…').
 */
export function pictureUrl(path: string): string {
  const hit = entryOf(path);
  if (!hit) return path;
  if (hit.e.a && avifOk) return abs(withExt(hit.rel, 'avif'));
  if (hit.e.w && supportsWebp()) return abs(withExt(hit.rel, 'webp'));
  return hit.e.o === 0 ? abs(withExt(hit.rel, 'webp')) : abs(hit.rel);
}

/** CSS value with format negotiation in the browser: image-set(avif, webp, original) where supported. */
export function cssImage(path: string): string {
  const hit = entryOf(path);
  const plain = `url("${hit ? abs(hit.rel) : new URL(path, document.baseURI).href}")`;
  if (!hit) return plain;
  const parts: string[] = [];
  if (hit.e.a) parts.push(`url("${abs(withExt(hit.rel, 'avif'))}") type("image/avif")`);
  if (hit.e.w) parts.push(`url("${abs(withExt(hit.rel, 'webp'))}") type("image/webp")`);
  if (hit.e.x) return `url("${abs(hit.rel)}")`;
  if (hit.e.o !== 0) parts.push(`url("${abs(hit.rel)}") type("image/${/\.png$/i.test(hit.rel) ? 'png' : 'jpeg'}")`);
  const set = `image-set(${parts.join(', ')})`;
  const ok = typeof CSS !== 'undefined' && CSS.supports?.('background-image', set);
  return ok ? set : `url("${pictureUrl(path)}")`;
}
