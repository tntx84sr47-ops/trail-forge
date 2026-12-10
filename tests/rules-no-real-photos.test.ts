/* L3 RULES AUDIT, rule 7 (CLAUDE.md, owner): no photos of real people in the repo. A test cannot tell a face from a tree, so
   this pins the three things it CAN see: (1) the existing size guard `npm run check:photos` passes, (2) no shipped raster image
   carries camera / phone / GPS metadata (every real photo straight from a phone has it), and no HEIC / RAW / PSD originals
   are committed, (3) the character portraits are named in an allowlist and stay small flat illustrations (looked at by hand
   on 2026-12-10: Adam and Jacqueline are flat vector faces). Anything new that fails (2) needs a human look first. */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, openSync, readSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..');
const SKIP = new Set(['node_modules', '.git', 'dist', 'test-results']);

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    if (SKIP.has(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const head = (p: string, n = 65536): string => {
  const fd = openSync(p, 'r');
  try {
    const buf = Buffer.alloc(Math.min(n, statSync(p).size));
    readSync(fd, buf, 0, buf.length, 0);
    return buf.toString('latin1');
  } finally {
    closeSync(fd);
  }
};

const CAMERA = /(\biPhone\b|Apple\0|Canon\0|NIKON|SONY\0|SAMSUNG|Samsung\0|Google\0|Pixel \d|GPSLatitude|GPSLongitude|<exif:|DJI\0|FUJIFILM|OLYMPUS|Hasselblad|LEICA)/;

describe('rules: no real-person photos', () => {
  it('the size guard (npm run check:photos) passes', () => {
    const out = execFileSync('node', ['scripts/check-no-photos.mjs'], { cwd: ROOT, encoding: 'utf8' });
    expect(out).toMatch(/photo check OK/);
  });

  const images = ['client/public', 'public', 'docs', 'maps', 'data', 'client/src']
    .map((d) => join(ROOT, d))
    .filter(existsSync)
    .flatMap((d) => walk(d))
    .filter((p) => /\.(jpe?g|png|webp|avif|gif|heic|heif|tiff?)$/i.test(p));

  it('scans a real number of images', () => {
    expect(images.length).toBeGreaterThan(500);
  });
  it('no HEIC / HEIF / TIFF / RAW / PSD original is committed anywhere', () => {
    const bad = walk(ROOT).filter((p) => /\.(heic|heif|tiff?|dng|cr2|nef|arw|psd)$/i.test(p)).map((p) => relative(ROOT, p));
    expect(bad).toEqual([]);
  });
  it('no raster image carries camera, phone or GPS metadata', () => {
    const bad = images.filter((p) => /\.(jpe?g|webp|avif|heic|heif|tiff?)$/i.test(p) && CAMERA.test(head(p))).map((p) => relative(ROOT, p));
    expect(bad).toEqual([]);
  });

  it('the Jacqueline / Adam portraits are the known small flat illustrations', () => {
    for (const f of ['jacqueline-portrait.png', 'adam-portrait.png']) {
      const p = join(ROOT, 'client/public/assets/characters', f);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size, `${f} must stay a small flat illustration, not a photo`).toBeLessThan(120 * 1024);
    }
  });
});
