/**
 * WORLD W135 V1-TRAIL-SIGNS — the GPU side: a small wooden signpost where each family-wood trail (W134) leaves the
 * footpath (v1-woodland.ts v1TrailSigns), one arrow board along the trail with the wood's name painted on both faces
 * (each face reads left to right from its own side). All signs are two meshes: the wood (vertex colours) and the names
 * (one canvas atlas, a row per sign). The atlas repaints itself when the player switches RU/EN (checked as it draws).
 * None with ?woodtrails=0 or no named wood. QA: window.__tfTrailSigns { signs, names, locale, paints }.
 * W136: the same two meshes also carry the footpath fingerposts (v1-fingerposts.ts): a post with one or more arms
 * stacked down it, each arm its own atlas row («Lakeside 120 m»). QA: __tfTrailSigns.posts / .arms / .texts / .postAt.
 * W141: and the giants' plaques (v1-giant-glade.ts): a short board of two rows on two legs, no tip, its front turned to the
 * way in. QA: __tfTrailSigns.plaques / .plaqueAt (with the rows painted now).
 * W144: each atlas row takes its board's own shape (v1-sign-rows.ts), so the letters are true to shape; QA .atlas / .stretch.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/index.ts';
import { getLocale } from '../../i18n/index.ts';
import { v1TrailSigns } from './v1-woodland.ts';
import { armText, v1Fingerposts } from './v1-fingerposts.ts'; // W136
import { v1Glades } from './v1-giant-glade.ts'; // W141
import { rowStretch, signRows, type SignRows } from './v1-sign-rows.ts'; // W144

/** For specs (window.__tfTrailSigns). */
export const trailSignsQa = { signs: 0, names: [] as string[], locale: '', paints: 0, at: [] as { id: string; x: number; z: number; y: number }[], posts: 0, arms: 0, texts: [] as string[], atlas: { W: 0, H: 0, rows: 0 }, stretch: 0, plaques: 0, plaqueAt: [] as { id: string; x: number; z: number; y: number; face: { x: number; z: number }; rows: string[] }[], postAt: [] as { id: string; x: number; z: number; y: number; dirs: { x: number; z: number }[] }[] };
if (typeof window !== 'undefined') (window as unknown as { __tfTrailSigns?: unknown }).__tfTrailSigns = trailSignsQa;

/** W141 a plaque: its board's length, a row's height and the gap between rows, the top row's centre, the legs' height */
const PLQ_L = 0.95, PLQ_H = 0.22, PLQ_GAP = 0.25, PLQ_TOP = 0.98, PLQ_LEG = 1.12;
const POST_H = 1.7, BOARD_Y = 1.48, ARM_GAP = 0.44, BOARD_L = 1.5, BOARD_H = 0.36, BOARD_T = 0.05;

/** A post's arm boards: the gap between them and a board's height (thinner when there are many). */
const armBox = (n: number) => { const gap = n > 1 ? Math.min(ARM_GAP, 1.2 / (n - 1)) : 0; return { gap, bh: Math.min(BOARD_H, gap > 0 ? gap - 0.04 : BOARD_H) }; };
/** W144: the text area of one of a post's boards (m): the arm boards' and the plaque rows'. */
const textArea = (s: { plaque?: true; arms: unknown[] }) => (s.plaque ? { w: PLQ_L - 0.08, h: PLQ_H - 0.03 } : { w: BOARD_L - 0.2, h: armBox(s.arms.length).bh - 0.05 });

function tint(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const c = new THREE.Color(hex), n = g.attributes.position!.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}

/** W136: a post (a trail sign or a fingerpost) and its arms, top first; each arm's text by language. */
interface Arm { text: (ru: boolean) => string; dir: { x: number; z: number } }
interface Post { id: string; x: number; z: number; arms: Arm[]; plaque?: true }

/** The atlas: one row per arm, its text in the current language on a weathered board colour; W144: rows of their board's shape. */
function paintAtlas(ctx: CanvasRenderingContext2D, signs: readonly Arm[], ru: boolean, lay: SignRows): void {
  const { W, H } = lay;
  ctx.fillStyle = '#b89366';
  ctx.fillRect(0, 0, W, H);
  signs.forEach((s, i) => {
    const { y: y0, h: rh } = lay.rows[i]!;
    // grain: a few darker streaks along the board
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = `rgba(90,62,34,${0.08 + 0.05 * ((k * 7 + i) % 3)})`;
      ctx.fillRect(0, y0 + rh * (0.09 + k * 0.14) + ((k * 13 + i * 5) % 5) * (rh / 64), W, Math.max(1, rh / 32));
    }
    const text = s.text(ru);
    let fs = Math.round(rh * 0.62);
    const font = (n: number) => `700 ${n}px Georgia, "Source Serif 4", serif`;
    ctx.font = font(fs);
    while (ctx.measureText(text).width > W * 0.93 && fs > 8) ctx.font = font(--fs);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3a2412';
    ctx.fillText(text, W / 2, y0 + rh / 2 + rh / 32);
  });
}

export function v1TrailSignsMesh(game: Game): THREE.Group | null {
  const trail = v1TrailSigns(game.state);
  trailSignsQa.signs = trail.length;
  trailSignsQa.names = trail.map((s) => s.name[1]);
  trailSignsQa.at = [];
  trailSignsQa.postAt = [];
  const posts: Post[] = trail.map((s) => ({ id: s.id, x: s.x, z: s.z, arms: [{ text: (ru: boolean) => (ru ? s.name[0] : s.name[1]), dir: s.dir }] }));
  const fps = game.state.worldV === 2 ? [] : v1Fingerposts(game.state); // W136
  for (const f of fps) posts.push({ id: f.id, x: f.x, z: f.z, arms: f.arms.map((a) => ({ text: (ru: boolean) => armText(a, ru), dir: a.dir })) });
  trailSignsQa.posts = fps.length;
  trailSignsQa.arms = fps.reduce((n, f) => n + f.arms.length, 0);
  trailSignsQa.texts = fps.flatMap((f) => f.arms.map((a) => armText(a, false)));
  const glades = game.state.worldV === 2 ? [] : v1Glades(game.state); // W141
  for (const g of glades) posts.push({ id: `plaque:${g.id}`, x: g.plaque.x, z: g.plaque.z, plaque: true, arms: [0, 1].map((k) => ({ text: (ru: boolean) => (ru ? g.plaque.rows.ru : g.plaque.rows.en)[k]!, dir: g.plaque.dir })) });
  trailSignsQa.plaques = glades.length;
  trailSignsQa.plaqueAt = [];
  const signs = posts.flatMap((p) => p.arms);
  if (!signs.length || typeof document === 'undefined') return null;
  const areas = posts.flatMap((p) => p.arms.map(() => textArea(p))); // W144: one row per arm, in the shape of its board
  const lay = signRows(areas);
  trailSignsQa.atlas = { W: lay.W, H: lay.H, rows: lay.rows.length };
  trailSignsQa.stretch = Math.max(0, ...lay.rows.map((r, i) => rowStretch(r, lay.W, areas[i]!)));
  const cv = document.createElement('canvas');
  cv.width = lay.W;
  cv.height = lay.H;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  let painted = '';
  const repaint = () => {
    const loc = getLocale();
    if (loc === painted) return;
    paintAtlas(ctx, signs, loc === 'ru', lay);
    tex.needsUpdate = true;
    painted = loc;
    trailSignsQa.locale = loc;
    trailSignsQa.paints++;
    for (const q of trailSignsQa.plaqueAt) q.rows = posts.find((p) => p.id === q.id)!.arms.map((a) => a.text(loc === 'ru')); // W141
  };
  repaint();

  const wood: THREE.BufferGeometry[] = [], text: THREE.BufferGeometry[] = [];
  let row = 0;
  const rowV = (r: number) => { const q = lay.rows[r]!; return [1 - (q.y + q.h) / lay.H, 1 - q.y / lay.H] as const; }; // W144
  for (const s of posts) {
    const y = game.heightAt(s.x, s.z);
    const n = s.arms.length;
    if (s.plaque) { // W141: two legs at the board's ends, the rows between them, centred, no tip
      const d = s.arms[0]!.dir, yaw = Math.atan2(-d.z, d.x);
      const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(s.x, y, s.z);
      for (const lx of [-PLQ_L / 2 + 0.04, PLQ_L / 2 - 0.04]) {
        const leg = new THREE.BoxGeometry(0.07, PLQ_LEG, 0.07);
        leg.translate(lx, PLQ_LEG / 2 - 0.1, -BOARD_T); // a little into the ground, just behind the board
        wood.push(tint(leg, '#5e4430').applyMatrix4(m));
      }
      s.arms.forEach((_, k) => {
        const by = PLQ_TOP - k * PLQ_GAP;
        wood.push(tint(new THREE.BoxGeometry(PLQ_L, PLQ_H, BOARD_T).translate(0, by, 0), '#a8845a').applyMatrix4(m));
        const [v0, v1] = rowV(row);
        row++;
        for (const side of [1, -1]) {
          const q = new THREE.PlaneGeometry(PLQ_L - 0.08, PLQ_H - 0.03);
          const uv = q.attributes.uv!;
          for (let h = 0; h < uv.count; h++) uv.setXY(h, uv.getX(h), v0 + uv.getY(h) * (v1 - v0));
          if (side < 0) q.rotateY(Math.PI);
          q.translate(0, by, side * (BOARD_T / 2 + 0.004));
          text.push(q.applyMatrix4(m));
        }
      });
      const g = glades.find((q) => `plaque:${q.id}` === s.id)!;
      trailSignsQa.plaqueAt.push({ id: s.id, x: s.x, z: s.z, y, face: g.plaque.face, rows: s.arms.map((a) => a.text(getLocale() === 'ru')) });
      continue;
    }
    // a fingerpost: a taller post, its arms from 2 m down to no lower than 0.8 m, thinner when there are many
    const ph = n > 1 ? POST_H + 0.5 : POST_H, top = n > 1 ? 2.0 : BOARD_Y, { gap, bh } = armBox(n);
    const post = new THREE.CylinderGeometry(0.06, 0.085, ph, 6);
    post.translate(0, ph / 2, 0);
    wood.push(tint(post, '#6f5236').applyMatrix4(new THREE.Matrix4().makeTranslation(s.x, y, s.z)));
    s.arms.forEach((arm, k) => {
      const by = top - k * gap; // a fingerpost's arms stacked down its taller post, top first
      // local frame: the board along +x (its tip on +x), faces ±z; turned so +x runs the way the arm points
      const yaw = Math.atan2(-arm.dir.z, arm.dir.x);
      const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(s.x, y, s.z);
      const board = new THREE.BoxGeometry(BOARD_L, bh, BOARD_T);
      board.translate(BOARD_L / 2 - 0.12, by, 0);
      const tip = new THREE.CylinderGeometry(0, bh * 0.62, 0.22, 3, 1);
      tip.rotateZ(-Math.PI / 2);
      tip.rotateX(Math.PI / 6);
      tip.scale(1, 1, BOARD_T / (bh * 0.62));
      tip.translate(BOARD_L - 0.12 + 0.1, by, 0);
      for (const g of [board, tip]) wood.push(tint(g, '#a8845a').applyMatrix4(m));
      // the text on both faces: the front (+z) reads toward the tip, the back (−z, the plane turned half round) away from it
      const [v0, v1] = rowV(row);
      row++;
      for (const side of [1, -1]) {
        const q = new THREE.PlaneGeometry(BOARD_L - 0.2, bh - 0.05);
        const uv = q.attributes.uv!;
        for (let h = 0; h < uv.count; h++) uv.setXY(h, uv.getX(h), v0 + uv.getY(h) * (v1 - v0)); // the back reads left to right from behind as it is
        if (side < 0) q.rotateY(Math.PI);
        q.translate(BOARD_L / 2 - 0.12 - 0.02, by, side * (BOARD_T / 2 + 0.004));
        text.push(q.applyMatrix4(m));
      }
    });
    if (s.id.startsWith('post:')) trailSignsQa.postAt.push({ id: s.id, x: s.x, z: s.z, y, dirs: s.arms.map((a) => a.dir) }); // W136
    else trailSignsQa.at.push({ id: s.id, x: s.x, z: s.z, y });
  }
  const group = new THREE.Group();
  group.name = 'tf-trail-signs';
  const wg = mergeGeometries(wood, false);
  const tg = mergeGeometries(text, false);
  for (const g of [...wood, ...text]) g.dispose();
  if (!wg || !tg) return null;
  wg.computeVertexNormals();
  const woodMesh = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ vertexColors: true }));
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  const textMesh = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ map: tex }));
  textMesh.onBeforeRender = repaint; // a RU/EN switch repaints the names the next time a sign is drawn
  group.add(woodMesh, textMesh);
  return group;
}
