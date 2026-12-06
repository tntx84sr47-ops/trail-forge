/**
 * G190: cheap far building impostors — canvas silhouette atlas + cross-quad
 * (same idea as tree impostors, no WebGL bake required).
 */
import * as THREE from 'three';

const KEYS = [
  'house',
  'warehouse',
  'market',
  'hall',
  'workshop',
  'forge',
  'tower',
  'hearth',
  'field',
  'default',
] as const;
export type ImpostorKey = (typeof KEYS)[number];

const TILE = 64;
const COLS = 5;
const ROWS = 2;

const FILL: Record<ImpostorKey, string> = {
  house: '#d8b98a',
  warehouse: '#c9a273',
  market: '#c9a273',
  hall: '#e2cfa8',
  workshop: '#b8956a',
  forge: '#8a7a6a',
  tower: '#9a9088',
  hearth: '#7a6a5a',
  field: '#6a5a3a',
  default: '#b8956a',
};

let atlas: THREE.CanvasTexture | null = null;
const mats = new Map<ImpostorKey, THREE.MeshBasicMaterial>();

function drawSilhouette(ctx: CanvasRenderingContext2D, key: ImpostorKey, ox: number, oy: number): void {
  const s = TILE;
  ctx.clearRect(ox, oy, s, s);
  ctx.fillStyle = FILL[key];
  if (key === 'field') {
    ctx.fillRect(ox + 6, oy + s * 0.62, s - 12, s * 0.22);
    return;
  }
  if (key === 'tower') {
    ctx.fillRect(ox + s * 0.32, oy + s * 0.12, s * 0.36, s * 0.78);
    ctx.fillRect(ox + s * 0.22, oy + s * 0.08, s * 0.56, s * 0.12);
    return;
  }
  // body + pitched roof
  const bodyH = key === 'hall' ? 0.42 : 0.38;
  const bodyTop = oy + s * (0.82 - bodyH);
  ctx.fillRect(ox + s * 0.18, bodyTop, s * 0.64, s * bodyH);
  ctx.beginPath();
  ctx.moveTo(ox + s * 0.1, bodyTop);
  ctx.lineTo(ox + s * 0.5, oy + s * 0.12);
  ctx.lineTo(ox + s * 0.9, bodyTop);
  ctx.closePath();
  ctx.fill();
  if (key === 'hearth') {
    ctx.fillStyle = '#c07040';
    ctx.fillRect(ox + s * 0.42, bodyTop - s * 0.08, s * 0.16, s * 0.18);
  }
}

function ensureAtlas(): THREE.CanvasTexture {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = COLS * TILE;
  canvas.height = ROWS * TILE;
  const ctx = canvas.getContext('2d')!;
  KEYS.forEach((key, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    drawSilhouette(ctx, key, col * TILE, row * TILE);
  });
  atlas = new THREE.CanvasTexture(canvas);
  atlas.magFilter = THREE.NearestFilter;
  atlas.minFilter = THREE.LinearFilter;
  atlas.generateMipmaps = false;
  atlas.needsUpdate = true;
  return atlas;
}

function uvFor(key: ImpostorKey): { offset: THREE.Vector2; repeat: THREE.Vector2 } {
  const i = Math.max(0, KEYS.indexOf(key));
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  // Canvas Y is top-down; Three UV origin is bottom-left
  const u = col / COLS;
  const v = 1 - (row + 1) / ROWS;
  return {
    offset: new THREE.Vector2(u, v),
    repeat: new THREE.Vector2(1 / COLS, 1 / ROWS),
  };
}

export function impostorKeyFor(type: string | undefined): ImpostorKey {
  if (type && (KEYS as readonly string[]).includes(type)) return type as ImpostorKey;
  return 'default';
}

function materialFor(key: ImpostorKey): THREE.MeshBasicMaterial {
  let m = mats.get(key);
  if (m) return m;
  const map = ensureAtlas().clone();
  const uv = uvFor(key);
  map.offset.copy(uv.offset);
  map.repeat.copy(uv.repeat);
  map.needsUpdate = true;
  m = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    depthWrite: true,
  });
  mats.set(key, m);
  return m;
}

/** Cross-quad (XY + ZY) so the silhouette reads without per-frame camera yaw. */
export function createAtlasFarImpostor(size: [number, number, number], type?: string): THREE.Object3D {
  const [w, h, d] = size;
  const key = impostorKeyFor(type);
  const mat = materialFor(key);
  const width = Math.max(w, d) * 0.95;
  const height = h * 0.95;
  const g = new THREE.Group();
  g.name = 'build-lod-far';
  const a = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  a.position.y = height * 0.5;
  const b = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  b.rotation.y = Math.PI / 2;
  b.position.y = height * 0.5;
  g.add(a, b);
  g.userData.lod = 2;
  g.userData.sharedGeometry = true;
  g.userData.impostorKey = key;
  g.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
  });
  return g;
}

/** Vitest / node: atlas cell count and key resolve without DOM canvas when skipped. */
export function impostorAtlasLayout(): { keys: readonly ImpostorKey[]; cols: number; rows: number; tile: number } {
  return { keys: KEYS, cols: COLS, rows: ROWS, tile: TILE };
}
