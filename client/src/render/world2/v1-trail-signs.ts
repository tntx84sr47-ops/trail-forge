/**
 * WORLD W135 V1-TRAIL-SIGNS — the GPU side: a small wooden signpost where each family-wood trail (W134) leaves the
 * footpath (v1-woodland.ts v1TrailSigns), one arrow board along the trail with the wood's name painted on both faces
 * (each face reads left to right from its own side). All signs are two meshes: the wood (vertex colours) and the names
 * (one canvas atlas, a row per sign). The atlas repaints itself when the player switches RU/EN (checked as it draws).
 * None with ?woodtrails=0 or no named wood. QA: window.__tfTrailSigns { signs, names, locale, paints }.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/index.ts';
import { getLocale } from '../../i18n/index.ts';
import { v1TrailSigns, type V1TrailSign } from './v1-woodland.ts';

/** For specs (window.__tfTrailSigns). */
export const trailSignsQa = { signs: 0, names: [] as string[], locale: '', paints: 0, at: [] as { id: string; x: number; z: number; y: number }[] };
if (typeof window !== 'undefined') (window as unknown as { __tfTrailSigns?: unknown }).__tfTrailSigns = trailSignsQa;

const POST_H = 1.7, BOARD_Y = 1.48, BOARD_L = 1.5, BOARD_H = 0.36, BOARD_T = 0.05, ROW_PX = 64, ATLAS_W = 512;

function tint(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const c = new THREE.Color(hex), n = g.attributes.position!.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}

/** The atlas: one row per sign, the name in the current language on a weathered board colour. */
function paintAtlas(ctx: CanvasRenderingContext2D, signs: readonly V1TrailSign[], ru: boolean): void {
  const H = ctx.canvas.height;
  ctx.fillStyle = '#b89366';
  ctx.fillRect(0, 0, ATLAS_W, H);
  signs.forEach((s, i) => {
    const y0 = i * ROW_PX;
    // grain: a few darker streaks along the board
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = `rgba(90,62,34,${0.08 + 0.05 * ((k * 7 + i) % 3)})`;
      ctx.fillRect(0, y0 + 6 + k * 9 + ((k * 13 + i * 5) % 5), ATLAS_W, 2);
    }
    const text = ru ? s.name[0] : s.name[1];
    let fs = 40;
    ctx.font = `700 ${fs}px Georgia, "Source Serif 4", serif`;
    while (ctx.measureText(text).width > ATLAS_W - 36 && fs > 18) ctx.font = `700 ${--fs}px Georgia, "Source Serif 4", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3a2412';
    ctx.fillText(text, ATLAS_W / 2, y0 + ROW_PX / 2 + 2);
  });
}

export function v1TrailSignsMesh(game: Game): THREE.Group | null {
  const signs = v1TrailSigns(game.state);
  trailSignsQa.signs = signs.length;
  trailSignsQa.names = signs.map((s) => s.name[1]);
  trailSignsQa.at = [];
  if (!signs.length || typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = ATLAS_W;
  cv.height = Math.max(1, signs.length) * ROW_PX;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  let painted = '';
  const repaint = () => {
    const loc = getLocale();
    if (loc === painted) return;
    paintAtlas(ctx, signs, loc === 'ru');
    tex.needsUpdate = true;
    painted = loc;
    trailSignsQa.locale = loc;
    trailSignsQa.paints++;
  };
  repaint();

  const wood: THREE.BufferGeometry[] = [], text: THREE.BufferGeometry[] = [];
  const rows = signs.length;
  signs.forEach((s, i) => {
    const y = game.heightAt(s.x, s.z);
    // local frame: the board along +x (its tip on +x), faces ±z; turned so +x runs along the trail
    const yaw = Math.atan2(-s.dir.z, s.dir.x);
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(s.x, y, s.z);
    const post = new THREE.CylinderGeometry(0.06, 0.085, POST_H, 6);
    post.translate(0, POST_H / 2, 0);
    const board = new THREE.BoxGeometry(BOARD_L, BOARD_H, BOARD_T);
    board.translate(BOARD_L / 2 - 0.12, BOARD_Y, 0);
    const tip = new THREE.CylinderGeometry(0, BOARD_H * 0.62, 0.22, 3, 1);
    tip.rotateZ(-Math.PI / 2);
    tip.rotateX(Math.PI / 6);
    tip.scale(1, 1, BOARD_T / (BOARD_H * 0.62));
    tip.translate(BOARD_L - 0.12 + 0.1, BOARD_Y, 0);
    for (const [g, c] of [[post, '#6f5236'], [board, '#a8845a'], [tip, '#a8845a']] as const) wood.push(tint(g, c).applyMatrix4(m));
    // the name on both faces: the front (+z) reads toward the tip, the back (−z, the plane turned half round) away from it
    const v0 = 1 - (i + 1) / rows, v1 = 1 - i / rows;
    for (const side of [1, -1]) {
      const q = new THREE.PlaneGeometry(BOARD_L - 0.2, BOARD_H - 0.05);
      const uv = q.attributes.uv!;
      for (let k = 0; k < uv.count; k++) {
        const u = uv.getX(k), v = uv.getY(k);
        uv.setXY(k, u, v0 + v * (v1 - v0)); // the back plane turned half round reads left to right from behind as it is
      }
      if (side < 0) q.rotateY(Math.PI);
      q.translate(BOARD_L / 2 - 0.12 - 0.02, BOARD_Y, side * (BOARD_T / 2 + 0.004));
      text.push(q.applyMatrix4(m));
    }
    trailSignsQa.at.push({ id: s.id, x: s.x, z: s.z, y });
  });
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
