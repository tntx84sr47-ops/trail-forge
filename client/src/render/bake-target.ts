/**
 * LIVEOPS — a top-down «bake» of the land: an orthographic colour + depth render of a square of the world, for water
 * mirrors (GFX-RIVERMIRROR; GFX-SHOREMIRROR does the same inline and can move onto this). What it knows:
 * - The target is marked like an XR target and stores the encoded bytes (RGBA8, sRGB-keyed), so three builds every
 *   material's program exactly as for the screen: no second compile of the scene. Decode with BAKE_DECODE_GLSL.
 * - Before the first bake, materials the player's camera has not drawn yet are compiled with compileAsync (parallel).
 * - Hidden while baking: the sky, water, people, camera-centred shells, particles, every light effect (transparent and
 *   not writing depth) and the low ground cover (at metre texels single blades read as posts).
 * Heights: `heightAt(depth) = box.w − (near + depth·(far − near))`, absolute world y. The image: +x right, −z up.
 */
import * as THREE from 'three';

export const BAKE_SKIP = new Set(['sky', 'lake', 'zodiacal', 'fogsky', 'fogwalk', 'catspaws', 'shoremirror', 'figuremirror', 'rivermirror', 'lake-overlay',
  'nightclouds', 'horizon', 'grass', 'reeds', 'undergrowth', 'dewgrass', 'dewwebs', 'brook-reeds', 'tf-heather', 'tf-steppe']);

export const BAKE_DECODE_GLSL = /* glsl */ `
vec3 bakeDecode(vec3 c){ return mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(vec3(.04045), c)); }`;

export type BakeTarget = {
  rt: THREE.WebGLRenderTarget;
  /** minX, minZ, size, camera y */
  box: THREE.Vector4;
  /** near, far */
  nf: THREE.Vector2;
  stats: { bakes: number; bakeMs: number; warmMs: number };
  /** 'warming' while the first compile runs (call again later), 'baked' when done. */
  bake(scene: THREE.Scene, renderer: THREE.WebGLRenderer, cx: number, cz: number, y: number, keep?: THREE.Object3D[]): 'warming' | 'baked';
  dump(renderer: THREE.WebGLRenderer): string;
};

export function createBakeTarget(res: number, half: number, above: number, below: number): BakeTarget {
  const rt = new THREE.WebGLRenderTarget(res, res, { depthBuffer: true });
  (rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  rt.texture.internalFormat = 'RGBA8';
  rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
  rt.texture.generateMipmaps = false;
  rt.depthTexture = new THREE.DepthTexture(res, res);
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, above + below);
  cam.up.set(0, 0, -1);
  const box = new THREE.Vector4();
  const nf = new THREE.Vector2(cam.near, cam.far);
  const stats = { bakes: 0, bakeMs: 0, warmMs: 0 };
  let warm: 'no' | 'busy' | 'yes' = 'no';

  const place = (cx: number, cz: number, y: number) => {
    cam.position.set(cx, y + above, cz);
    cam.lookAt(cx, y, cz);
    cam.updateMatrixWorld(true);
  };
  const hide = (scene: THREE.Scene, keep: THREE.Object3D[]) => {
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible || keep.includes(o)) return;
      const p = o as THREE.Points & THREE.Sprite & THREE.Line;
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      const effect = !!m && !Array.isArray(m) && m.transparent && !m.depthWrite;
      if (BAKE_SKIP.has(o.name) || o.name.startsWith('char-') || p.isPoints || p.isSprite || p.isLine || effect) hidden.push(o);
    });
    for (const o of hidden) o.visible = false;
    return hidden;
  };

  return {
    rt,
    box,
    nf,
    stats,
    bake(scene, renderer, cx, cz, y, keep = []) {
      if (warm === 'busy') return 'warming';
      place(cx, cz, y);
      const hidden = hide(scene, keep);
      const prevRT = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(rt); // programs are keyed by the target drawn to
        if (warm === 'no') {
          warm = 'busy';
          const t0 = performance.now();
          let job: Promise<unknown>;
          try { job = renderer.compileAsync(scene, cam); } catch { job = Promise.resolve(); }
          job.then(() => { warm = 'yes'; stats.warmMs = Math.round(performance.now() - t0); }, () => { warm = 'yes'; });
          return 'warming';
        }
        const t0 = performance.now();
        const prevAuto = renderer.autoClear;
        const prevShadow = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false; // last frame's shadows are right for the land below
        renderer.autoClear = true;
        renderer.render(scene, cam);
        renderer.autoClear = prevAuto;
        renderer.shadowMap.autoUpdate = prevShadow;
        box.set(cx - half, cz - half, half * 2, y + above);
        stats.bakes++;
        stats.bakeMs = +(performance.now() - t0).toFixed(1);
        return 'baked';
      } finally {
        renderer.setRenderTarget(prevRT);
        for (const o of hidden) o.visible = true;
      }
    },
    dump(renderer) {
      const px = new Uint8Array(res * res * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, res, res, px);
      const c = document.createElement('canvas');
      c.width = c.height = res;
      const g = c.getContext('2d')!;
      const im = g.createImageData(res, res);
      for (let y = 0; y < res; y++) im.data.set(px.subarray((res - 1 - y) * res * 4, (res - y) * res * 4), y * res * 4);
      g.putImageData(im, 0, 0);
      return c.toDataURL();
    },
  };
}
