import * as THREE from 'three';
import { createHeroAdult } from './hero-adult';
import { defaultHeroLook } from '@shared/hero-look.ts';
import { setAnimationGround } from './grounding';
import { craftTool, type CraftStyle } from './craft-motion';

/**
 * ITEMS OD-2c dev stand (not linked from the game; e2e imports it with `import('/src/actors/craft-lab.ts')`): the real hero
 * rig in a lit box, posed at a pinned craft progress, so before / after shots compare the same rig, light and camera.
 * `style: null` reproduces the old path (generic kneel + chop overlay, plain stick in the hand).
 */
export function mountCraftLab(): {
  set(style: CraftStyle | null, progress: number, duration?: number): void;
  /** play the repair / refit gesture of a toast (`toast.repaired`, `toast.refit_<sg>`) and stop `at` seconds into it */
  gesture(key: string, item: string, at: number): void;
  /** gather pose: `kind` = fiber / scrap / carcass (or null + `anim` for the old generic pose), pinned at cycle time `t` */
  gather(kind: string | null, anim: string, t: number, cycle: number, tool: string): void;
  /** a tree just fell: play the felled reaction and stop `at` seconds into it (`at` < 0: the old pose, no reaction) */
  felled(at: number): void;
  frames(n: number): Promise<void>;
} {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#b9d2c9';
  document.body.append(host);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb9d2c9);
  scene.add(new THREE.HemisphereLight(0xfff2d9, 0x546149, 2));
  const sun = new THREE.DirectionalLight(0xffe0b0, 2.3);
  sun.position.set(-3, 6, 5);
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ color: 0x81936b, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  // a low bench in front of the hero (where the work happens)
  const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.56, 10), new THREE.MeshStandardMaterial({ color: 0x7a5432, roughness: 0.9 }));
  bench.position.set(0, 0.28, 0.6); // a work stump
  scene.add(bench);
  setAnimationGround({ heightAt: () => 0 });
  const rig = createHeroAdult(defaultHeroLook());
  scene.add(rig.root);
  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.05, 50);
  camera.position.set(3.1, 1.75, 3.3);
  camera.lookAt(0, 0.72, 0.2);
  let style: CraftStyle | null = null;
  let progress = 0;
  let duration = 600;
  rig.setAnim('craft');
  let gestureMode = false;
  const step = (dt: number) => {
    if (gestureMode) { rig.update(0, camera); renderer.render(scene, camera); return; }
    rig.poser?.setCraft(style, progress, duration);
    rig.poser?.setWork(-1, 1, style ? -1 : progress);
    rig.update(dt, camera);
    bench.visible = style === 'forge' || style === 'build' || style === null;
    renderer.render(scene, camera);
  };
  return {
    set(s, p, d = 600) {
      gestureMode = false;
      rig.setAnim('craft');
      style = s;
      progress = p;
      duration = d;
      rig.holdTool(s ? craftTool(s) : 'stick');
      // settle the eased pose without wall-clock frames (headless GL is slow)
      for (let i = 0; i < 40; i++) step(1 / 30);
    },
    gesture(key, item, at) {
      gestureMode = true;
      style = null;
      rig.setAnim('idle');
      rig.poser?.setCraft(null);
      rig.poser?.impact({ type: 'toast', key, args: { item } } as never);
      rig.holdTool(rig.poser?.flashTool() ?? null);
      bench.visible = key === 'toast.repaired';
      for (let t = 0; t < at; t += 1 / 30) { rig.update(1 / 30, camera); }
      renderer.render(scene, camera);
    },
    gather(kind, anim, t, cycle, tool) {
      gestureMode = true;
      style = null;
      rig.poser?.setCraft(null);
      rig.setAnim(anim);
      rig.poser?.setGather(kind);
      rig.holdTool(tool);
      bench.visible = false;
      for (let i = 0; i < 40; i++) { rig.poser?.setWork(t, cycle, -1); rig.update(1 / 30, camera); }
      renderer.render(scene, camera);
    },
    felled(at) {
      gestureMode = true;
      style = null;
      rig.poser?.setCraft(null);
      rig.poser?.setGather(null);
      rig.setAnim('idle');
      rig.holdTool('axe');
      bench.visible = false;
      if (at >= 0) rig.poser?.impact({ type: 'gatherHit', kind: 'tree', felled: true } as never);
      const n = Math.max(1, Math.round(Math.max(at, 1) * 30));
      for (let i = 0; i < n; i++) rig.update(1 / 30, camera);
      renderer.render(scene, camera);
    },
    frames: (n) => new Promise((res) => { let k = n; const f = () => { step(1 / 30); if (--k <= 0) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }),
  };
}
