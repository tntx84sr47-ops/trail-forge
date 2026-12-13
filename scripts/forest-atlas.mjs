/**
 * Build the forest atlas from CC0 photos. Run from the repo root:
 *   node scripts/forest-atlas.mjs
 * Sources (not committed; re-download if you rebuild):
 *   Poly Haven pine_bark 1k diff + nor_gl (CC0)
 *   ambientCG Leaf001, Leaf002, Leaf003 1K color + opacity (CC0)
 * The script expects those files already extracted under /tmp/tf-tex
 * (see the comments in docs/CREDITS.md). Output:
 *   client/public/assets/textures/forest-atlas.png
 *   client/public/assets/textures/forest-atlas_nor.png
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(resolve(dirname(fileURLToPath(import.meta.url)), '../client/package.json'));
const sharp = require('sharp');

const W = 1024;
const H = 512;
const SRC = '/tmp/tf-tex';

async function cutLeaf(color, opacity, w, h) {
  const base = sharp(color).resize(w, h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).ensureAlpha();
  const { data, info } = await base.raw().toBuffer({ resolveWithObject: true });
  const op = await sharp(opacity).resize(info.width, info.height, { fit: 'fill' }).greyscale().raw().toBuffer();
  let seen = 0;
  for (let i = 0; i < info.width * info.height; i++) {
    const a = op[i] > 140 ? 255 : 0;
    data[i * 4 + 3] = a;
    if (a) seen++;
  }
  if (seen < info.width * info.height * 0.02) {
    for (let i = 0; i < op.length; i++) data[i * 4 + 3] = op[i] < 80 ? 255 : 0;
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

async function needleFan(color, opacity) {
  const leaf = await cutLeaf(color, opacity, 64, 256);
  const { data: ld, info } = await sharp(leaf).raw().toBuffer({ resolveWithObject: true });
  const w = 224;
  const h = 256;
  const out = Buffer.alloc(w * h * 4);
  const cx = w * 0.5;
  const cy = 8;
  for (let i = 0; i < 28; i++) {
    const ang = ((-88 + (i / 27) * 176) * Math.PI) / 180;
    const dx = Math.sin(ang);
    const dy = Math.cos(ang);
    const len = h * 0.92;
    const lx = Math.min(info.width - 1, Math.floor((0.42 + (i % 4) * 0.04) * info.width));
    for (let t = 0; t < len; t += 0.45) {
      const px = cx + dx * t;
      const py = cy + dy * t;
      const ly = Math.min(info.height - 1, Math.floor((t / len) * (info.height - 1)));
      const si = (ly * info.width + lx) * 4;
      if (ld[si + 3] < 200) continue;
      for (let o = -3.4; o <= 3.4; o += 0.5) {
        const x = Math.round(px - dy * o);
        const y = Math.round(py + dx * o);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const di = (y * w + x) * 4;
        out[di] = ld[si];
        out[di + 1] = ld[si + 1];
        out[di + 2] = ld[si + 2];
        out[di + 3] = 255;
      }
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

async function main() {
  const oak = await cutLeaf(`${SRC}/leaf2/Leaf002_1K-JPG_Color.jpg`, `${SRC}/leaf2/Leaf002_1K-JPG_Opacity.jpg`, 160, 250);
  const birch = await cutLeaf(`${SRC}/leaf1/Leaf001_1K-JPG_Color.jpg`, `${SRC}/leaf1/Leaf001_1K-JPG_Opacity.jpg`, 150, 250);
  const alder = await cutLeaf(`${SRC}/leaf3/Leaf003_1K-JPG_Color.jpg`, `${SRC}/leaf3/Leaf003_1K-JPG_Opacity.jpg`, 140, 250);
  const palm = await cutLeaf(`${SRC}/leaf3/Leaf003_1K-JPG_Color.jpg`, `${SRC}/leaf3/Leaf003_1K-JPG_Opacity.jpg`, 200, 240);
  const needles = await needleFan(`${SRC}/leaf1/Leaf001_1K-JPG_Color.jpg`, `${SRC}/leaf1/Leaf001_1K-JPG_Opacity.jpg`);
  const bark = await sharp(`${SRC}/pine_diff.jpg`).resize(348, 512, { fit: 'cover' }).png().toBuffer();
  const barkN = await sharp(`${SRC}/pine_nor.jpg`).resize(348, 512, { fit: 'cover' }).png().toBuffer();

  const flip = async (buf) => sharp(buf).flop().png().toBuffer();
  const place = (input, left, top) => ({ input, left, top });

  const color = await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      place(bark, 0, 0),
      place(oak, 352, 4),
      place(await flip(oak), 352, 258),
      place(birch, 516, 4),
      place(await flip(birch), 516, 258),
      place(alder, 680, 4),
      place(await flip(alder), 680, 258),
      place(needles, 820, 0),
      place(await sharp(palm).rotate(90, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).resize(220, 248, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), 800, 260),
    ])
    .png()
    .toBuffer();

  const flat = await sharp({
    create: { width: W, height: H, channels: 3, background: { r: 128, g: 128, b: 255 } },
  })
    .composite([place(barkN, 0, 0)])
    .png()
    .toBuffer();

  const outC = resolve('client/public/assets/textures/forest-atlas.png');
  const outN = resolve('client/public/assets/textures/forest-atlas_nor.png');
  await sharp(color).png({ compressionLevel: 9 }).toFile(outC);
  await sharp(flat).png({ compressionLevel: 9 }).toFile(outN);
  const cs = readFileSync(outC).length;
  const ns = readFileSync(outN).length;
  console.log('wrote', outC, cs, outN, ns);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
