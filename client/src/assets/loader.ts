import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { entryOf, withExt, type AssetEntry } from './manifest';

/**
 * P1: one loader for every WebGL texture.
 *
 * - KTX2 (Basis → ASTC / ETC2 / BC7 / … chosen by KTX2Loader for this GPU) when the build made one; WebP or the
 *   original JPG/PNG when it did not, when this is `vite dev`, or when KTX2 fails (no WebAssembly, transcoder
 *   blocked). The file is fetched and decoded once per URL; every caller gets its own `THREE.Texture` (own
 *   repeat / wrap) sharing that data, so the GPU upload happens once per source.
 * - `texture(url, opts)` answers at once with a texture that shows the picture's average colour (from the
 *   manifest) and turns into the real one when it arrives — drop-in for `TextureLoader.load`. `loadTexture`
 *   is the same as a promise that resolves when the real picture is in.
 * - Requests wait in a priority queue (core → near → far), at most `MAX_ACTIVE` at a time, so the start scene
 *   is not starved by things far away. Nothing is fetched before `initAssetLoader(renderer)`.
 */

export type Priority = 'core' | 'near' | 'far';
const PRI: Record<Priority, number> = { core: 0, near: 1, far: 2 };
const MAX_ACTIVE = 6;

export interface TexOpts {
  /** colour data (sRGB). false → data / normal map (linear). Default true. */
  color?: boolean;
  /** normal map: flat-normal placeholder, linear. */
  normal?: boolean;
  /** RepeatWrapping on both axes (or only S with 'x'). */
  wrap?: boolean | 'x';
  repeat?: number;
  anisotropy?: number;
  /** mip-mapped sampling (default true). false keeps only the top level on the GPU. */
  mipmaps?: boolean;
  priority?: Priority;
}

type Loaded =
  | { kind: 'ktx'; tex: THREE.CompressedTexture; bytes: number }
  | { kind: 'img'; image: HTMLImageElement | ImageBitmap; bytes: number };

interface Pending {
  pri: number;
  seq: number;
  start: () => void;
}

let renderer: THREE.WebGLRenderer | null = null;
let ktx2: KTX2Loader | null = null;
let ktxBroken = false;
const imageLoader = new THREE.ImageLoader();
const inflight = new Map<string, Promise<Loaded>>();
const queue: Pending[] = [];
let active = 0;
let seq = 0;
let initResolve: () => void = () => undefined;
const initDone = new Promise<void>((r) => (initResolve = r));
/** near / far requests start after the first frame (main.ts calls startBackgroundLoads), core ones at once */
let backgroundOpen = false;

export const loaderStats = {
  requested: 0,
  ktx2: 0,
  fallback: 0,
  failed: 0,
  bytes: 0,
  pending: () => queue.length + active + [...pendingTranscodes.values()].reduce((a, b) => a + b, 0),
  /** files being fetched / transcoded right now (debug) */
  activeKeys: new Set<string>(),
};

/** Call once the renderer exists (KTX2Loader needs it to pick the GPU format). */
export function initAssetLoader(r: THREE.WebGLRenderer): void {
  if (renderer) return;
  renderer = r;
  try {
    if (typeof WebAssembly === 'undefined') throw new Error('no WebAssembly');
    const q = new URLSearchParams(location.search);
    if (q.has('noktx')) throw new Error('?noktx'); // debug: force the WebP / JPG fallback
    // Software GL (SwiftShader, llvmpipe) decodes compressed textures on the CPU at upload — BC7 takes seconds a
    // texture and freezes the page. There the 512 px WebP fallback is lighter. ?ktx forces KTX2 (measure-load).
    const gl = r.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String((dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
    if (/swiftshader|llvmpipe|software/i.test(name) && !q.has('ktx')) throw new Error(`software GL (${name})`);
    ktx2 = new KTX2Loader();
    // transcoder: KTX2Loader's own default — Vite ships basis_transcoder.{js,wasm} hashed next to the bundle
    // phones: two transcoder workers are enough and leave cores to the game
    ktx2.setWorkerLimit(Math.min(2, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)));
    ktx2.detectSupport(r);
  } catch (e) {
    console.info('KTX2 off:', (e as Error).message ?? e);
    ktx2 = null;
    ktxBroken = true;
  }
  initResolve();
}

/** Let near / far textures start (call after the first frame is on screen). */
export function startBackgroundLoads(): void {
  if (backgroundOpen) return;
  backgroundOpen = true;
  pump();
}

/** Resolves when no request of this priority (or more urgent) is queued or in flight. */
export function whenSettled(priority: Priority = 'core'): Promise<void> {
  const limit = PRI[priority];
  return new Promise((resolve) => {
    const check = () => {
      const transcoding = [...pendingTranscodes].some(([p, n]) => p <= limit && n > 0);
      if (!queue.some((q) => q.pri <= limit) && ![...running.values()].some((p) => p <= limit) && !transcoding) resolve();
      else setTimeout(check, 50);
    };
    check();
  });
}

const running = new Map<number, number>(); // seq → pri of jobs holding a slot
const pendingTranscodes = new Map<number, number>([
  [0, 0],
  [1, 0],
  [2, 0],
]);

function pump(): void {
  while (active < MAX_ACTIVE && queue.length) {
    queue.sort((a, b) => a.pri - b.pri || a.seq - b.seq);
    if (!backgroundOpen && queue[0]!.pri > PRI.core) return;
    const job = queue.shift()!;
    active++;
    job.start();
  }
}

function enqueue<T>(pri: number, run: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = seq++;
    queue.push({
      pri,
      seq: id,
      start: () => {
        running.set(id, pri);
        run()
          .then(resolve, reject)
          .finally(() => {
            running.delete(id);
            active--;
            pump();
          });
      },
    });
    pump();
  });
}

const bytesLoader = new THREE.FileLoader().setResponseType('arraybuffer');

/** Download only (holds a network slot). */
function fetchBytes(url: string): Promise<ArrayBuffer> {
  return bytesLoader.loadAsync(url) as Promise<ArrayBuffer>;
}

/** Transcode in KTX2Loader's worker pool — outside the network queue, so downloads never wait for it. */
function transcode(buf: ArrayBuffer): Promise<THREE.CompressedTexture> {
  return new Promise((resolve, reject) => {
    ktx2!.parse(buf, (t) => resolve(t as THREE.CompressedTexture), reject);
  });
}

function fetchImage(url: string): Promise<HTMLImageElement> {
  return imageLoader.loadAsync(url);
}

/** Fetch + decode once per (url) — KTX2 first, then the fallbacks. */
function load(url: string, pri: number): Promise<Loaded> {
  const hit = entryOf(url);
  const key = hit?.rel ?? url;
  let p = inflight.get(key);
  if (p) return p;
  loaderStats.requested++;
  const base = () => new URL(import.meta.env?.BASE_URL ?? './', document.baseURI);
  const abs = (rel: string) => new URL(rel, base()).href;
  const e: AssetEntry | undefined = hit?.e;

  const tries: Array<() => Promise<Loaded>> = [];
  if (hit && e?.k) {
    tries.push(async () => {
      if (ktxBroken || !ktx2) throw new Error('KTX2 unavailable');
      const buf = await enqueue(pri, () => fetchBytes(abs(withExt(hit.rel, 'ktx2'))));
      pendingTranscodes.set(pri, (pendingTranscodes.get(pri) ?? 0) + 1);
      try {
        const tex = await transcode(buf);
        loaderStats.ktx2++;
        let bytes = 0;
        for (const m of tex.mipmaps ?? []) bytes += (m as { data?: ArrayBufferView }).data?.byteLength ?? 0;
        return { kind: 'ktx', tex, bytes };
      } finally {
        pendingTranscodes.set(pri, (pendingTranscodes.get(pri) ?? 1) - 1);
      }
    });
  }
  if (hit && e?.w) tries.push(async () => img(await enqueue(pri, () => fetchImage(abs(withExt(hit.rel, 'webp'))))));
  if (!hit || e?.o !== 0) tries.push(async () => img(await enqueue(pri, () => fetchImage(hit ? abs(hit.rel) : url))));

  p = initDone.then(async (): Promise<Loaded> => {
    loaderStats.activeKeys.add(key);
    let last: unknown = null;
    try {
      for (let i = 0; i < tries.length; i++) {
        try {
          const r = await tries[i]!();
          if (i > 0 && e?.k) loaderStats.fallback++;
          loaderStats.bytes += r.bytes;
          return r;
        } catch (err) {
          last = err;
          if (!(e?.k && i === 0 && ktxBroken)) console.warn('texture', key, err);
        }
      }
      loaderStats.failed++;
      throw last ?? new Error(`no source for ${key}`);
    } finally {
      loaderStats.activeKeys.delete(key);
    }
  });
  inflight.set(key, p);
  if (pri === 0) {
    boot.total++;
    const done = () => void boot.done++;
    p.then(done, done);
  }
  return p;
}

/** Start-scene work counted for the #boot progress bar: core textures + models (see bootProgress). */
const boot = { total: 0, done: 0 };

function img(image: HTMLImageElement): Loaded {
  return { kind: 'img', image, bytes: image.width * image.height * 4 };
}

function placeholderImage(rgba: [number, number, number, number]): ImageData | null {
  if (typeof ImageData === 'undefined') return null;
  return new ImageData(new Uint8ClampedArray(rgba), 1, 1);
}

function applyOpts(t: THREE.Texture, o: TexOpts): void {
  if (o.wrap === 'x') t.wrapS = THREE.RepeatWrapping;
  else if (o.wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (o.repeat) t.repeat.set(o.repeat, o.repeat);
  if (o.anisotropy) t.anisotropy = o.anisotropy;
}

/**
 * Turn the placeholder `dst` into the loaded texture in place, so every material that already holds `dst`
 * shows the picture without being touched. dispose() drops the placeholder's GL texture; the next render
 * allocates one for the new source.
 */
function fill(dst: THREE.Texture, got: Loaded, o: TexOpts): void {
  const mips = o.mipmaps !== false;
  // the 1×1 placeholder was allocated with immutable storage: free it so the real picture gets its own GL texture
  dst.dispose();
  if (got.kind === 'ktx') {
    const src = got.tex;
    Object.setPrototypeOf(dst, THREE.CompressedTexture.prototype);
    (dst as unknown as { isCompressedTexture: boolean }).isCompressedTexture = true;
    dst.source = src.source;
    dst.mipmaps = mips ? src.mipmaps : src.mipmaps.slice(0, 1);
    dst.format = src.format;
    dst.type = src.type;
    dst.colorSpace = src.colorSpace;
    dst.flipY = false;
    dst.generateMipmaps = false;
    dst.minFilter = mips && dst.mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    dst.premultiplyAlpha = false;
  } else {
    dst.source = new THREE.TextureSource(got.image);
    dst.flipY = true;
    dst.colorSpace = o.normal || o.color === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    dst.generateMipmaps = mips;
    dst.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  }
  dst.userData.loaded = true;
  dst.needsUpdate = true;
}

/** Drop-in for `TextureLoader.load`: a texture now, the picture when it arrives. */
export function texture(url: string, o: TexOpts = {}, onLoad?: (t: THREE.Texture) => void, onError?: (e: unknown) => void): THREE.Texture {
  const hit = entryOf(url);
  const t = new THREE.Texture();
  t.name = hit?.rel ?? url;
  t.userData.url = t.name;
  const rgba: [number, number, number, number] = o.normal ? [128, 128, 255, 255] : (hit?.e.c ?? [128, 128, 128, 255]);
  const ph = placeholderImage(rgba);
  if (ph) {
    t.image = ph;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.colorSpace = o.normal || o.color === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.needsUpdate = true;
  }
  applyOpts(t, o);
  load(url, PRI[o.priority ?? 'near']).then(
    (got) => {
      fill(t, got, o);
      onLoad?.(t);
    },
    (e) => onError?.(e),
  );
  return t;
}

export function loadTexture(url: string, o: TexOpts = {}): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    texture(url, o, resolve, reject);
  });
}

/** Ask for a file early (e.g. the start scene) without creating a texture yet. */
export function prefetchTexture(url: string, priority: Priority = 'far'): void {
  void load(url, PRI[priority]).catch(() => undefined);
}

/**
 * Adapter with the interface of `THREE.TextureLoader` for code P1 must not edit (render/models.ts):
 * replacing `new THREE.TextureLoader()` with `new TextureLoaderAdapter()` routes it through this loader
 * (KTX2, cache shared with terrain.ts — rock_diff/rock_nor are then fetched and uploaded once).
 * Colour space follows the file (KTX2 carries it); callers that set `colorSpace` afterwards keep working.
 */
export class TextureLoaderAdapter {
  private readonly priority: Priority;
  constructor(priority: Priority = 'near') {
    this.priority = priority;
  }
  load(url: string, onLoad?: (t: THREE.Texture) => void, _onProgress?: unknown, onError?: (e: unknown) => void): THREE.Texture {
    const normal = /_nor(mal)?\.[a-z]+$/i.test(url);
    const data = normal || /_(height|rough(ness)?|ao|mask)\.[a-z]+$/i.test(url);
    return texture(url, { normal, color: !data, priority: this.priority }, onLoad, onError);
  }
  loadAsync(url: string): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => this.load(url, resolve, undefined, reject));
  }
  setPath(): this {
    return this;
  }
  setCrossOrigin(): this {
    return this;
  }
}

/* ---------- start-scene readiness (window.__tfLoad, read by scripts/measure-load.mjs) ---------- */

let modelsInFlight = 0;
let modelsTracked = false;
let coreSettled = false;

/** 0…1: share of the start scene's textures and models that are in (drives the #boot bar). 1 once coreReady. */
export function bootProgress(): number {
  if (coreSettled) return 1;
  return boot.total ? Math.min(1, boot.done / boot.total) : 0;
}

/** Count .glb / .gltf files in flight through THREE.DefaultLoadingManager (every GLTFLoader in the game uses it). */
export function trackModelLoads(): void {
  if (modelsTracked) return;
  modelsTracked = true;
  const m = THREE.DefaultLoadingManager;
  const start = m.itemStart.bind(m);
  const end = m.itemEnd.bind(m);
  const err = m.itemError.bind(m);
  const isModel = (u: string) => /\.(glb|gltf)(\?|$)/i.test(u);
  m.itemStart = (u: string) => {
    if (isModel(u)) {
      modelsInFlight++;
      if (!coreSettled) boot.total++;
    }
    start(u);
  };
  m.itemEnd = (u: string) => {
    if (isModel(u)) {
      modelsInFlight = Math.max(0, modelsInFlight - 1);
      if (!coreSettled) boot.done++;
    }
    end(u);
  };
  m.itemError = (u: string) => {
    if (isModel(u)) {
      modelsInFlight = Math.max(0, modelsInFlight - 1);
      if (!coreSettled) boot.done++;
    }
    err(u);
  };
}

export interface LoadState {
  /** start scene complete: core textures in and on the GPU path, models asked for at start loaded */
  coreReady: boolean;
  coreAt: number | null;
}

/**
 * After the first frame: open the background queue and mark `window.__tfLoad.coreReady` once the start scene
 * (core textures + the models requested so far) is in.
 */
export function afterFirstFrame(): void {
  const st: LoadState = { coreReady: false, coreAt: null };
  (window as unknown as { __tfLoad: LoadState }).__tfLoad = st;
  // background waits for the start scene (bandwidth is shared once a download starts), at most 4 s
  const open = window.setTimeout(startBackgroundLoads, 4000);
  void whenSettled('core').then(async () => {
    window.clearTimeout(open);
    startBackgroundLoads();
    while (modelsInFlight > 0) await new Promise((r) => setTimeout(r, 50));
    st.coreReady = true;
    st.coreAt = performance.now();
    coreSettled = true;
  });
}
