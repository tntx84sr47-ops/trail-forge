/* Structural types only: root `tsc` and vitest run before client/node_modules (three) is installed. */
interface TexLike {
  isTexture?: boolean;
  uuid: string;
  name: string;
  image?: unknown;
  source?: { uuid: string; data?: unknown };
  userData?: Record<string, unknown>;
  generateMipmaps?: boolean;
  minFilter?: number;
  type?: number;
  isCompressedTexture?: boolean;
  isDataTexture?: boolean;
  mipmaps?: Array<{ data?: ArrayBufferView; width: number; height: number }>;
}
interface AttrLike {
  array?: ArrayLike<number> & { byteLength: number };
}
interface GeoLike {
  uuid: string;
  attributes: Record<string, AttrLike>;
  morphAttributes?: Record<string, AttrLike[]>;
  index?: AttrLike | null;
}
interface ObjLike {
  traverse(cb: (o: ObjLike) => void): void;
  geometry?: GeoLike;
  material?: unknown;
  instanceMatrix?: AttrLike;
  instanceColor?: AttrLike | null;
  background?: unknown;
  environment?: unknown;
}
interface RendererLike {
  info: { memory: { textures: number; geometries: number } };
}

/**
 * P1 stage 0: GPU memory accounting.
 *
 * Two views:
 *  - `instrumentGl(gl)` wraps the WebGL2 allocation calls (texImage*, texStorage*, compressedTexImage*,
 *    bufferData, renderbufferStorage*) and keeps a live byte count per GL object. This is what the driver
 *    is asked to hold, render targets and post-processing included. Off unless `?mem` or `?bench` is in the URL.
 *  - `sceneMemory(scene)` walks the scene: every texture reachable from a material (uniforms included),
 *    deduplicated by `Source` (three.js uploads a shared Source once), estimated with mips; every geometry.
 *    This view names the biggest textures, so the report can say where the bytes go.
 */

export interface GlMem {
  textures: number;
  textureBytes: number;
  renderbufferBytes: number;
  bufferBytes: number;
  buffers: number;
}

export interface TexEntry {
  name: string;
  w: number;
  h: number;
  bytes: number;
  compressed: boolean;
}

export interface SceneMem {
  textures: number;
  textureBytes: number;
  geometries: number;
  geometryBytes: number;
  top: TexEntry[];
}

export interface GpuMem {
  gl: GlMem | null;
  scene: SceneMem;
  info: { textures: number; geometries: number };
}

const MB = 1024 * 1024;

/**
 * P1 stage 4 — iPhone GPU memory budgets per quality tier, in MB of what the driver holds (instrumentGl): textures
 * incl. render targets / shadows, vertex+index buffers, renderbuffers. iOS Safari shares one memory pool for the
 * whole tab and kills it (white page / reload) under pressure — on iPhone 17 Pro Max that is far above these numbers,
 * but older iPhones in the family and the backgrounded app need headroom. Measured on 2026-12-03 (docs/LOAD.md
 * "этап 4"): low ≈ 40, medium ≈ 80, high ≈ 92 MB; budgets leave ~50 % for growth. `measure-load` and
 * `leak-test` fail when a point is over.
 */
export const GPU_BUDGET_MB: Record<'low' | 'medium' | 'high', { tex: number; buf: number; total: number }> = {
  low: { tex: 40, buf: 32, total: 72 },
  medium: { tex: 96, buf: 48, total: 144 },
  high: { tex: 112, buf: 64, total: 176 },
};

/** Over-budget parts of one sample (empty = fine). */
export function overBudget(tier: string, m: { glTexMB?: number; glBufMB?: number; rbMB?: number }): string[] {
  const b = GPU_BUDGET_MB[tier as keyof typeof GPU_BUDGET_MB];
  if (!b) return [];
  const tex = (m.glTexMB ?? 0) + (m.rbMB ?? 0);
  const buf = m.glBufMB ?? 0;
  const out: string[] = [];
  if (tex > b.tex) out.push(`textures ${tex.toFixed(1)} > ${b.tex} MB`);
  if (buf > b.buf) out.push(`buffers ${buf.toFixed(1)} > ${b.buf} MB`);
  if (tex + buf > b.total) out.push(`total ${(tex + buf).toFixed(1)} > ${b.total} MB`);
  return out;
}
export const mb = (b: number): number => Math.round((b / MB) * 10) / 10;

/* ---------- GL-level accounting ---------- */

interface Tracker {
  tex: Map<WebGLTexture, Map<string, number>>;
  buf: Map<WebGLBuffer, number>;
  rb: Map<WebGLRenderbuffer, number>;
}

let tracker: Tracker | null = null;

/** Bytes per texel of a sized or unsized internal format (WebGL2 constants). Unknown → 4. */
function bpp(fmt: number): number {
  switch (fmt) {
    case 0x8229: // R8
    case 0x1909: // LUMINANCE
    case 0x1906: // ALPHA
    case 0x8231: // R8I
    case 0x8232: // R8UI
      return 1;
    case 0x822b: // RG8
    case 0x190a: // LUMINANCE_ALPHA
    case 0x822d: // R16F
    case 0x81a5: // DEPTH_COMPONENT16
    case 0x8d62: // RGB565
    case 0x8056: // RGBA4
    case 0x8057: // RGB5_A1
      return 2;
    case 0x8051: // RGB8
    case 0x8c41: // SRGB8
      return 3;
    case 0x881a: // RGBA16F
    case 0x8230: // RG32F
      return 8;
    case 0x881b: // RGB16F
      return 6;
    case 0x8814: // RGBA32F
      return 16;
    case 0x8815: // RGB32F
      return 12;
    default:
      return 4; // RGBA8, SRGB8_ALPHA8, R32F, RG16F, DEPTH24_STENCIL8, DEPTH_COMPONENT24/32F, unsized RGBA/RGB
  }
}

/** Compressed internal formats: [block width, block height, bytes per block]. */
function blockOf(fmt: number): [number, number, number] | null {
  switch (fmt) {
    case 0x83f0: // DXT1 RGB
    case 0x83f1: // DXT1 RGBA
    case 0x8c4c: // sRGB DXT1
    case 0x8c4d:
    case 0x8d64: // ETC1
    case 0x9274: // ETC2 RGB8
    case 0x9275: // ETC2 sRGB8
    case 0x9276: // ETC2 RGB8 punchthrough A1
    case 0x9277:
    case 0x9270: // EAC R11
    case 0x9271:
    case 0x8dbb: // RGTC1
    case 0x8dbc:
      return [4, 4, 8];
    case 0x83f2: // DXT3
    case 0x83f3: // DXT5
    case 0x8c4e:
    case 0x8c4f:
    case 0x9278: // ETC2 RGBA8 EAC
    case 0x9279:
    case 0x9272: // EAC RG11
    case 0x9273:
    case 0x8e8c: // BPTC (BC7)
    case 0x8e8d:
    case 0x8e8e:
    case 0x8e8f:
    case 0x8dbd: // RGTC2
    case 0x8dbe:
      return [4, 4, 16];
    case 0x8c00: // PVRTC 4bpp
    case 0x8c02:
      return [4, 4, 8];
    case 0x8c01: // PVRTC 2bpp
    case 0x8c03:
      return [8, 4, 8];
  }
  // ASTC: 0x93B0..0x93BD (linear), 0x93D0..0x93DD (sRGB), 16 bytes per block
  const astc = [
    [4, 4],
    [5, 4],
    [5, 5],
    [6, 5],
    [6, 6],
    [8, 5],
    [8, 6],
    [8, 8],
    [10, 5],
    [10, 6],
    [10, 8],
    [10, 10],
    [12, 10],
    [12, 12],
  ];
  const i = fmt >= 0x93d0 && fmt <= 0x93dd ? fmt - 0x93d0 : fmt >= 0x93b0 && fmt <= 0x93bd ? fmt - 0x93b0 : -1;
  if (i >= 0) return [astc[i]![0]!, astc[i]![1]!, 16];
  return null;
}

/** Bytes of one w×h level in this internal format (block formats round up to whole blocks). */
function levelBytes(fmt: number, w: number, h: number): number {
  const b = blockOf(fmt);
  if (b) return Math.ceil(w / b[0]) * Math.ceil(h / b[1]) * b[2];
  return w * h * bpp(fmt);
}

function srcDims(src: unknown): [number, number] {
  const s = src as { videoWidth?: number; naturalWidth?: number; width?: number; videoHeight?: number; naturalHeight?: number; height?: number } | null;
  if (!s) return [0, 0];
  return [s.videoWidth || s.naturalWidth || s.width || 0, s.videoHeight || s.naturalHeight || s.height || 0];
}

/** Wrap the allocation entry points of one context. Idempotent per context. */
export function instrumentGl(glIn: WebGLRenderingContext | WebGL2RenderingContext): void {
  const gl = glIn as WebGL2RenderingContext & { __tfMem?: boolean };
  if (gl.__tfMem) return;
  gl.__tfMem = true;
  const t: Tracker = { tex: new Map(), buf: new Map(), rb: new Map() };
  tracker = t;

  let unit = 0;
  const bound = new Map<string, WebGLTexture | null>(); // `${unit}:${target}` → texture
  const bufBound = new Map<number, WebGLBuffer | null>();
  let rbBound: WebGLRenderbuffer | null = null;

  const texTarget = (target: number): number => (target >= 0x8515 && target <= 0x851a ? 0x8513 : target); // cube faces → CUBE_MAP
  const cur = (target: number): WebGLTexture | null => bound.get(`${unit}:${texTarget(target)}`) ?? null;
  const put = (target: number, level: number, bytes: number) => {
    const tex = cur(target);
    if (!tex) return;
    let m = t.tex.get(tex);
    if (!m) t.tex.set(tex, (m = new Map()));
    m.set(`${target}:${level}`, bytes);
  };

  const wrap = <K extends keyof WebGL2RenderingContext>(name: K, after: (...args: never[]) => void) => {
    const orig = gl[name] as unknown as ((...a: unknown[]) => unknown) | undefined;
    if (typeof orig !== 'function') return;
    (gl as unknown as Record<string, unknown>)[name] = function (this: unknown, ...args: unknown[]) {
      const r = orig.apply(gl, args);
      try {
        (after as (...a: unknown[]) => void)(...args);
      } catch {
        /* accounting must never break rendering */
      }
      return r;
    };
  };

  wrap('activeTexture', (u: number) => {
    unit = u - 0x84c0;
  });
  wrap('bindTexture', (target: number, tex: WebGLTexture | null) => {
    bound.set(`${unit}:${target}`, tex);
  });
  wrap('deleteTexture', (tex: WebGLTexture | null) => {
    if (tex) t.tex.delete(tex);
  });
  wrap('texImage2D', (...a: unknown[]) => {
    const target = a[0] as number;
    const level = a[1] as number;
    const ifmt = a[2] as number;
    let w: number;
    let h: number;
    if (a.length >= 8 && typeof a[3] === 'number' && typeof a[4] === 'number' && typeof a[5] === 'number') {
      w = a[3] as number;
      h = a[4] as number;
    } else {
      [w, h] = srcDims(a[a.length - 1]);
    }
    put(target, level, w * h * bpp(ifmt));
  });
  wrap('texImage3D', (target: number, level: number, ifmt: number, w: number, h: number, d: number) => {
    put(target, level, w * h * d * bpp(ifmt));
  });
  wrap('texStorage2D', (target: number, levels: number, ifmt: number, w: number, h: number) => {
    let bytes = 0;
    for (let l = 0; l < levels; l++) bytes += levelBytes(ifmt, Math.max(1, w >> l), Math.max(1, h >> l));
    const faces = target === 0x8513 ? 6 : 1;
    put(target, 0, bytes * faces);
  });
  wrap('texStorage3D', (target: number, levels: number, ifmt: number, w: number, h: number, d: number) => {
    let bytes = 0;
    for (let l = 0; l < levels; l++) bytes += levelBytes(ifmt, Math.max(1, w >> l), Math.max(1, h >> l)) * (target === 0x8c1a ? d : Math.max(1, d >> l));
    put(target, 0, bytes);
  });
  wrap('compressedTexImage2D', (...a: unknown[]) => {
    const data = a[6] as ArrayBufferView | number | undefined;
    const bytes = typeof data === 'number' ? (a[7] as number) || 0 : (data?.byteLength ?? 0);
    put(a[0] as number, a[1] as number, bytes);
  });
  wrap('compressedTexImage3D', (...a: unknown[]) => {
    const data = a[7] as ArrayBufferView | undefined;
    put(a[0] as number, a[1] as number, data?.byteLength ?? 0);
  });

  wrap('bindBuffer', (target: number, b: WebGLBuffer | null) => {
    bufBound.set(target, b);
  });
  wrap('deleteBuffer', (b: WebGLBuffer | null) => {
    if (b) t.buf.delete(b);
  });
  wrap('bufferData', (target: number, data: number | ArrayBufferView | ArrayBuffer | null) => {
    const b = bufBound.get(target);
    if (!b) return;
    const bytes = typeof data === 'number' ? data : (data?.byteLength ?? 0);
    t.buf.set(b, bytes);
  });

  wrap('bindRenderbuffer', (_target: number, rb: WebGLRenderbuffer | null) => {
    rbBound = rb;
  });
  wrap('deleteRenderbuffer', (rb: WebGLRenderbuffer | null) => {
    if (rb) t.rb.delete(rb);
  });
  wrap('renderbufferStorage', (_t: number, fmt: number, w: number, h: number) => {
    if (rbBound) t.rb.set(rbBound, w * h * bpp(fmt));
  });
  wrap('renderbufferStorageMultisample', (_t: number, samples: number, fmt: number, w: number, h: number) => {
    if (rbBound) t.rb.set(rbBound, w * h * bpp(fmt) * Math.max(1, samples));
  });
}

export function glMemory(): GlMem | null {
  const t = tracker;
  if (!t) return null;
  let textureBytes = 0;
  for (const m of t.tex.values()) for (const b of m.values()) textureBytes += b;
  let bufferBytes = 0;
  for (const b of t.buf.values()) bufferBytes += b;
  let renderbufferBytes = 0;
  for (const b of t.rb.values()) renderbufferBytes += b;
  return { textures: t.tex.size, textureBytes, renderbufferBytes, bufferBytes, buffers: t.buf.size };
}

/* ---------- Scene-level accounting ---------- */

function isTex(v: unknown): v is TexLike {
  return !!v && typeof v === 'object' && (v as { isTexture?: boolean }).isTexture === true;
}

/** Estimated GPU bytes of one texture (mips included when three.js will generate or upload them). */
export function textureBytes(tex: TexLike): { w: number; h: number; bytes: number; compressed: boolean } {
  const anyTex = tex;
  if (anyTex.isCompressedTexture) {
    let bytes = 0;
    for (const m of anyTex.mipmaps ?? []) bytes += m.data?.byteLength ?? 0;
    const m0 = anyTex.mipmaps?.[0];
    return { w: m0?.width ?? 0, h: m0?.height ?? 0, bytes, compressed: true };
  }
  const img = (tex.image ?? tex.source?.data) as unknown;
  const faces = Array.isArray(img) ? img.length : 1;
  const first = Array.isArray(img) ? img[0] : img;
  const [w, h] = srcDims(first);
  const data = (first as { data?: ArrayBufferView } | null)?.data;
  let base = data && anyTex.isDataTexture ? data.byteLength : w * h * 4;
  if (tex.type === 1016 /* HalfFloatType */ && !data) base *= 2;
  if (tex.type === 1015 /* FloatType */ && !data) base *= 4;
  const mips = tex.generateMipmaps && tex.minFilter !== 1006 /* Linear */ && tex.minFilter !== 1003 /* Nearest */;
  return { w, h, bytes: Math.round(base * faces * (mips ? 4 / 3 : 1)), compressed: false };
}

function texName(tex: TexLike): string {
  const img = (tex.image ?? tex.source?.data) as { currentSrc?: string; src?: string } | null;
  const src = (tex.userData?.url as string | undefined) ?? img?.currentSrc ?? img?.src ?? '';
  if (src) return src.replace(/^.*\/assets\//, '').replace(/\?.*$/, '');
  if (tex.name) return tex.name;
  return (tex as { isCanvasTexture?: boolean }).isCanvasTexture ? 'canvas' : tex.constructor.name;
}

/** Textures and geometries reachable from `root` (materials, their uniforms, scene background/environment). */
export function sceneMemory(root: ObjLike, extra: TexLike[] = []): SceneMem {
  const seenSrc = new Set<string>();
  const seenGeo = new Set<string>();
  const top: TexEntry[] = [];
  let textureBytesSum = 0;
  let geometryBytes = 0;

  const addTex = (tex: TexLike) => {
    const key = tex.source?.uuid ?? tex.uuid;
    if (seenSrc.has(key)) return;
    seenSrc.add(key);
    const e = textureBytes(tex);
    textureBytesSum += e.bytes;
    top.push({ name: texName(tex), w: e.w, h: e.h, bytes: e.bytes, compressed: e.compressed });
  };
  const scanValue = (v: unknown) => {
    if (isTex(v)) addTex(v);
    else if (Array.isArray(v)) for (const x of v) if (isTex(x)) addTex(x);
  };
  const scanMat = (m: Record<string, unknown>) => {
    for (const k of Object.keys(m)) scanValue(m[k]);
    type U = Record<string, { value: unknown } | undefined>;
    const ud = m.userData as { shader?: { uniforms?: U } } | undefined;
    const u = (m.uniforms as U | undefined) ?? ud?.shader?.uniforms;
    if (u) for (const k of Object.keys(u)) scanValue(u[k]?.value);
  };
  const geoBytes = (g: GeoLike) => {
    let b = 0;
    for (const a of Object.values(g.attributes)) b += a.array?.byteLength ?? 0;
    for (const list of Object.values(g.morphAttributes ?? {})) for (const a of list) b += a.array?.byteLength ?? 0;
    if (g.index) b += g.index.array?.byteLength ?? 0;
    return b;
  };

  scanValue(root.background);
  scanValue(root.environment);
  for (const t of extra) addTex(t);
  root.traverse((mesh: ObjLike) => {
    if (mesh.geometry && !seenGeo.has(mesh.geometry.uuid)) {
      seenGeo.add(mesh.geometry.uuid);
      geometryBytes += geoBytes(mesh.geometry);
    }
    if (mesh.instanceMatrix) geometryBytes += mesh.instanceMatrix.array?.byteLength ?? 0;
    if (mesh.instanceColor) geometryBytes += mesh.instanceColor.array?.byteLength ?? 0;
    const mat = mesh.material as Record<string, unknown> | Record<string, unknown>[] | undefined;
    if (mat) for (const m of Array.isArray(mat) ? mat : [mat]) scanMat(m);
  });
  top.sort((a, b) => b.bytes - a.bytes);
  return { textures: seenSrc.size, textureBytes: textureBytesSum, geometries: seenGeo.size, geometryBytes, top: top.slice(0, 25) };
}

export function memRequested(): boolean {
  const q = new URLSearchParams(location.search);
  return q.has('mem') || q.has('bench');
}

export function gpuMemory(scene: ObjLike, renderer: RendererLike): GpuMem {
  return {
    gl: glMemory(),
    scene: sceneMemory(scene),
    info: { textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries },
  };
}
