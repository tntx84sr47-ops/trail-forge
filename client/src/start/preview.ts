/* S1 live 3D preview for the character creator: the same hero rig the game uses, turning slowly. */
import * as THREE from 'three';
import { createHeroAdult, disposeRig } from '../actors/hero-adult';
import { attachHeroArt, releaseHeroArt } from '../actors/hero-art-live.ts'; // ==== LEAD ====
import { BODY_SCALE, PALETTES, bodyKind, toHeroLook, type Appearance } from '../../../shared/appearance.ts';

export interface Preview {
  set(a: Appearance): void;
  dispose(): void;
}

export function mountPreview(canvas: HTMLCanvasElement): Preview {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff2dc, 0x3a4a3a, 1.35));
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.1);
  sun.position.set(2.5, 4, 3);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
  cam.position.set(0, 1.15, 4.1);
  cam.lookAt(0, 0.95, 0);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.04, 32), new THREE.MeshStandardMaterial({ color: '#c4a15a', roughness: 0.8 }));
  ring.position.y = -0.02;
  scene.add(ring);
  let rig: ReturnType<typeof createHeroAdult> | null = null;
  let spin = 0.4;
  let raf = 0;
  let last = performance.now();
  let dead = false;

  const resize = () => {
    const w = Math.max(2, canvas.clientWidth);
    const h = Math.max(2, canvas.clientHeight);
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
  };
  const frame = (now: number) => {
    if (dead) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    resize();
    spin += dt * 0.55;
    if (rig) {
      rig.root.rotation.y = spin;
      rig.setAnim('idle');
      rig.update(dt, cam);
      rig.root.updateMatrixWorld(true);
    }
    renderer.render(scene, cam);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    set(a) {
      if (rig) {
        scene.remove(rig.root);
        releaseHeroArt(rig); // ==== LEAD ====
        disposeRig(rig);
      }
      rig = attachHeroArt(createHeroAdult(toHeroLook(a), a), toHeroLook(a)); // ==== LEAD ==== same ChatGPT head/body as in the game
      const s = BODY_SCALE[bodyKind(a)];
      rig.root.scale.setScalar(s);
      scene.add(rig.root);
      (ring.material as THREE.MeshStandardMaterial).color.set(PALETTES.accent[a.accent] ?? '#c4a15a');
      cam.position.y = 0.75 + 0.4 * s;
      cam.lookAt(0, 0.35 + 0.6 * s, 0);
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      if (rig) { scene.remove(rig.root); releaseHeroArt(rig); disposeRig(rig); rig = null; } // ==== LEAD ====
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
