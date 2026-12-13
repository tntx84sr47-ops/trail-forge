import * as THREE from 'three';
import { fx } from './fx.ts';

/**
 * Distant trees as cross-quads sampled from an atlas that is rendered once at load from the real meshes.
 * Near trees keep their full InstancedMesh (and shadows); a cheap CPU pass re-sorts instances when the camera moves.
 */

const TILE_W = 128;
const TILE_H = 256;

export interface Species {
  key: string;
  parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[];
  /** Instanced meshes that draw this species up close (same order as parts). */
  meshes: THREE.InstancedMesh[];
  /** One matrix per tree (position, yaw, scale). */
  mats: THREE.Matrix4[];
}

interface Tile {
  w: number;
  h: number;
}

function buildAtlas(renderer: THREE.WebGLRenderer, species: Species[]): { tex: THREE.Texture; tiles: Tile[]; target: THREE.WebGLRenderTarget } {
  const cols = species.length * 2;
  const target = new THREE.WebGLRenderTarget(cols * TILE_W, TILE_H, { depthBuffer: true });
  target.texture.minFilter = THREE.LinearFilter;
  target.texture.magFilter = THREE.LinearFilter;
  target.texture.generateMipmaps = false;

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.1);
  sun.position.set(0.5, 1.4, 1.1);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9db8ff, 0.5);
  fill.position.set(-1, 0.3, -0.5);
  scene.add(fill);

  const prevTarget = renderer.getRenderTarget();
  const prevClear = new THREE.Color();
  renderer.getClearColor(prevClear);
  const prevAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;

  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  target.scissorTest = true;

  const tiles: Tile[] = [];
  species.forEach((sp, si) => {
    const box = new THREE.Box3();
    for (const p of sp.parts) {
      p.geo.computeBoundingBox();
      box.union(p.geo.boundingBox!);
    }
    const half = Math.max(Math.abs(box.min.x), Math.abs(box.max.x), Math.abs(box.min.z), Math.abs(box.max.z), 0.05) * 1.04;
    const fh = Math.max(box.max.y * 1.03, half * 4, 0.1);
    const fw = fh / 2;
    tiles.push({ w: fw, h: fh });
    const group = new THREE.Group();
    for (const p of sp.parts) group.add(new THREE.Mesh(p.geo, p.mat));
    scene.add(group);
    for (let view = 0; view < 2; view++) {
      const cam = new THREE.OrthographicCamera(-fw / 2, fw / 2, fh, 0, 0.1, 400);
      if (view === 0) {
        cam.position.set(0, 0, 100);
        cam.lookAt(0, 0, 0);
      } else {
        cam.position.set(100, 0, 0);
        cam.lookAt(0, 0, 0);
      }
      cam.updateMatrixWorld();
      const x = (si * 2 + view) * TILE_W;
      target.viewport.set(x, 0, TILE_W, TILE_H);
      target.scissor.set(x, 0, TILE_W, TILE_H);
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
    }
    scene.remove(group);
  });

  target.scissorTest = false;
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClear, prevAlpha);
  renderer.shadowMap.enabled = prevShadow;
  return { tex: target.texture, tiles, target };
}

function crossGeometry(): THREE.BufferGeometry {
  // quad A in the XY plane (seen from +Z), quad B in the ZY plane (seen from +X, screen-right is -Z)
  const pos = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, 0.5, 0, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5];
  const uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const view = [0, 0, 0, 0, 1, 1, 1, 1];
  const idx = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aView', new THREE.Float32BufferAttribute(view, 1));
  g.setIndex(idx);
  return g;
}

const IMP_VERT = /* glsl */ `
  attribute float aView;
  attribute float aTile;
  attribute vec2 aSize;
  uniform float uCols;
  varying vec2 vUv;
  #include <fog_pars_vertex>
  void main() {
    vec4 wp = instanceMatrix * vec4(position.x * aSize.x, position.y * aSize.y, position.z * aSize.x, 1.0);
    wp = modelMatrix * wp;
    float col = aTile * 2.0 + aView;
    vUv = vec2((col + uv.x) / uCols, uv.y);
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const IMP_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uDay;
  uniform vec3 uTint;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  void main() {
    vec4 c = texture2D(uAtlas, vUv);
    if (c.a < 0.5) discard;
    vec3 night = vec3(0.16, 0.2, 0.34);
    vec3 light = mix(night, vec3(1.0, 0.98, 0.94), uDay) * uTint;
    gl_FragColor = vec4(c.rgb / max(c.a, 0.001) * light * 0.82, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export class ForestLOD {
  readonly mesh: THREE.InstancedMesh;
  private species: Species[];
  private tileAttr: THREE.InstancedBufferAttribute;
  private sizeAttr: THREE.InstancedBufferAttribute;
  private lastX = 1e9;
  private lastZ = 1e9;
  private lastR = -1;
  private tiles: Tile[];
  private target: THREE.WebGLRenderTarget;
  private m = new THREE.Matrix4();

  constructor(renderer: THREE.WebGLRenderer, species: Species[]) {
    this.species = species;
    const atlas = buildAtlas(renderer, species);
    this.tiles = atlas.tiles;
    this.target = atlas.target;
    const total = species.reduce((s, x) => s + x.mats.length, 0);
    const geo = crossGeometry();
    this.tileAttr = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, total)), 1);
    this.sizeAttr = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, total) * 2), 2);
    this.tileAttr.setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aTile', this.tileAttr);
    geo.setAttribute('aSize', this.sizeAttr);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
        uAtlas: { value: atlas.tex },
        uCols: { value: species.length * 2 },
        uDay: fx.day,
        uTint: { value: new THREE.Color(1, 1, 1) },
      },
      vertexShader: IMP_VERT,
      fragmentShader: IMP_FRAG,
      side: THREE.DoubleSide,
      fog: true,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, total));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.name = 'tree-impostors';
  }

  /** nearR = Infinity draws every tree as a real mesh. Cheap: skipped unless the camera moved or the radius changed. */
  update(cam: THREE.Vector3, nearR: number): void {
    if (nearR === this.lastR && Math.abs(cam.x - this.lastX) < 3 && Math.abs(cam.z - this.lastZ) < 3) return;
    this.lastX = cam.x;
    this.lastZ = cam.z;
    this.lastR = nearR;
    const r2 = nearR * nearR;
    let far = 0;
    const pos = new THREE.Vector3();
    this.species.forEach((sp, si) => {
      let near = 0;
      const tile = this.tiles[si]!;
      for (const m of sp.mats) {
        pos.setFromMatrixPosition(m);
        const dx = pos.x - cam.x;
        const dz = pos.z - cam.z;
        if (dx * dx + dz * dz <= r2) {
          for (const mesh of sp.meshes) mesh.setMatrixAt(near, m);
          near++;
        } else {
          this.mesh.setMatrixAt(far, this.m.copy(m));
          this.tileAttr.setX(far, si);
          this.sizeAttr.setXY(far, tile.w, tile.h);
          far++;
        }
      }
      for (const mesh of sp.meshes) {
        mesh.count = near;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.visible = near > 0;
      }
    });
    this.mesh.count = far;
    this.mesh.visible = far > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.tileAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
  }

  dispose(): void {
    this.target.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/**
 * The same ortho-tile bake ForestLOD uses for far trees, for a row of meshes.
 * One front view per mesh, framed to that mesh, lit flat so the pixels are albedo
 * (the card is a standard material and the scene lights it, same as the near plant).
 * Returns CPU pixels so the caller can drop the renderer that drew them.
 */
export function renderAlbedoAtlas(
  renderer: THREE.WebGLRenderer,
  geos: THREE.BufferGeometry[],
): { pixels: Uint8Array; width: number; height: number; size: { w: number; h: number }[] } {
  const tileW = 128;
  const tileH = 192;
  const width = Math.max(1, geos.length) * tileW;
  const height = tileH;
  const target = new THREE.WebGLRenderTarget(width, height, { depthBuffer: true });
  target.texture.minFilter = THREE.LinearFilter;
  target.texture.magFilter = THREE.LinearFilter;
  target.texture.generateMipmaps = false;
  const scene = new THREE.Scene();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const prevTarget = renderer.getRenderTarget();
  const prevClear = new THREE.Color();
  renderer.getClearColor(prevClear);
  const prevAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.enabled;
  const prevTone = renderer.toneMapping;
  const prevSpace = renderer.outputColorSpace;
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  target.scissorTest = true;
  const size: { w: number; h: number }[] = [];
  geos.forEach((geo, i) => {
    geo.computeBoundingBox();
    const box = geo.boundingBox ?? new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(0.2, 0.4, 0.2));
    const w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, 0.05) * 1.04;
    const h = Math.max(box.max.y - Math.min(0, box.min.y), 0.05) * 1.04;
    size.push({ w, h });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-(box.min.x + box.max.x) / 2, -Math.min(0, box.min.y), -(box.min.z + box.max.z) / 2);
    scene.add(mesh);
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, 0.05, 30);
    cam.position.set(0, h * 0.42, 8);
    cam.lookAt(0, h * 0.42, 0);
    cam.updateMatrixWorld();
    const x = i * tileW;
    target.viewport.set(x, 0, tileW, tileH);
    target.scissor.set(x, 0, tileW, tileH);
    renderer.setRenderTarget(target);
    renderer.setViewport(x, 0, tileW, tileH);
    renderer.setScissor(x, 0, tileW, tileH);
    renderer.setScissorTest(true);
    renderer.clear(false, true, false);
    renderer.render(scene, cam);
    scene.remove(mesh);
  });
  const pixels = new Uint8Array(width * height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  target.scissorTest = false;
  renderer.setScissorTest(false);
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClear, prevAlpha);
  renderer.shadowMap.enabled = prevShadow;
  renderer.toneMapping = prevTone;
  renderer.outputColorSpace = prevSpace;
  mat.dispose();
  target.dispose();
  return { pixels, width, height, size };
}
