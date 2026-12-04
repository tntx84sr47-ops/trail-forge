import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * P1 stage 2: models are meshopt-compressed at build time (client/scripts/build-assets.mjs, EXT_meshopt_compression).
 * Every GLTFLoader in the game — including those in files P1 may not edit (actors/*, render/models.ts) — gets the
 * meshopt decoder through this one patch of `GLTFLoader.prototype.parse`. The decoder module is imported lazily, on
 * the first model parsed, so it never weighs on the first frame. A loader that already has a decoder is left alone.
 * Imported first thing by main.ts.
 */
type MeshoptDecoderT = Parameters<GLTFLoader['setMeshoptDecoder']>[0];
let decoder: Promise<MeshoptDecoderT> | null = null;
const loadDecoder = (): Promise<MeshoptDecoderT> =>
  (decoder ??= import('three/examples/jsm/libs/meshopt_decoder.module.js').then((m) => m.MeshoptDecoder as MeshoptDecoderT));

/** Counters for tests / measure-load: how many models parsed and failed, and how long the parses took. */
const stats = { parsed: 0, failed: 0, ms: 0 };
(globalThis as { __tfGltf?: typeof stats }).__tfGltf = stats;

type Parse = GLTFLoader['parse'];
const proto = GLTFLoader.prototype as GLTFLoader & { __tfMeshopt?: boolean; meshoptDecoder?: unknown };
if (!proto.__tfMeshopt) {
  proto.__tfMeshopt = true;
  const parse: Parse = proto.parse;
  proto.parse = function (this: GLTFLoader & { meshoptDecoder?: unknown }, data, path, onLoad, onError) {
    const t0 = performance.now();
    const ok: typeof onLoad = (g) => {
      stats.parsed++;
      stats.ms += performance.now() - t0;
      onLoad(g);
    };
    const fail: typeof onError = (e) => {
      stats.failed++;
      onError?.(e);
    };
    if (this.meshoptDecoder) return parse.call(this, data, path, ok, fail);
    loadDecoder().then(
      (d) => {
        this.setMeshoptDecoder(d);
        parse.call(this, data, path, ok, fail);
      },
      (e) => fail(e as ErrorEvent),
    );
  } as Parse;
}

export const meshoptReady = (): Promise<unknown> => loadDecoder();
