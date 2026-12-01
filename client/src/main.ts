import './style.css';
import * as THREE from 'three';
import { createGame } from './mock-game';
import { createTerrain, createWater, createGrass, createTrees } from './render/terrain';
import { createSky } from './render/sky';
import { createCharacter, type CharacterRig } from './actors/character';
import { CameraRig } from './camera/rig';
import { createControlState, DesktopInput } from './input/controls';
import { mountHud } from './ui/hud';
import { setLocale, getLocale } from './i18n';

setLocale(getLocale());

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const uiRoot = document.querySelector<HTMLElement>('#ui-root')!;

const game = createGame({ seed: 42, mapId: 'moontrail' });
const hud = mountHud(uiRoot);
const controls = createControlState();
const desktop = new DesktopInput(canvas, controls);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const gl = renderer.getContext();
const isSoftware =
  /swiftshader|llvmpipe|software/i.test(gl.getParameter(gl.RENDERER) || '') ||
  navigator.userAgent.includes('HeadlessChrome');
renderer.shadowMap.enabled = !isSoftware;
if (renderer.shadowMap.enabled) {
  renderer.shadowMap.type = THREE.PCFShadowMap;
}

const scene = new THREE.Scene();
const sky = createSky(scene);
if (isSoftware) sky.sun.castShadow = false;
const terrain = createTerrain(game);
const water = createWater(game);
const grass = createGrass(game, isSoftware ? 8000 : 45000);
const trees = createTrees(game, isSoftware ? 80 : 240);
scene.add(terrain, water, grass, trees);

// Simple camp marker
const camp = new THREE.Group();
{
  const tent = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 2.2, 4),
    new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.9 }),
  );
  tent.position.set(game.state.camp.x, game.heightAt(game.state.camp.x, game.state.camp.z) + 1.1, game.state.camp.z);
  tent.castShadow = true;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.4, 32),
    new THREE.MeshBasicMaterial({ color: 0xc4a15a, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(game.state.camp.x, game.heightAt(game.state.camp.x, game.state.camp.z) + 0.05, game.state.camp.z);
  camp.add(tent, ring);
}
scene.add(camp);

const camRig = new CameraRig();
let character: CharacterRig = createCharacter(game.state.player.id);
scene.add(character.root);

const colliders: THREE.Object3D[] = [terrain, trees];

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camRig.resize(w, h);
}
window.addEventListener('resize', resize);
resize();

let yaw = game.state.player.yaw;
let pitch = game.state.player.pitch;
let frames = 0;
let fpsWall = performance.now();
let last = performance.now();

function swapCharacter() {
  scene.remove(character.root);
  const next = game.state.player.id === 'jacqueline' ? 'adam' : 'jacqueline';
  game.command({ type: 'setCharacter', id: next });
  character = createCharacter(next);
  scene.add(character.root);
  hud.setCharacter(next);
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Merge HUD touch + desktop
  desktop.sample();
  const moveX = Math.abs(hud.controls.stickX) > 0.05 ? hud.controls.stickX : controls.moveX;
  const moveZ = Math.abs(hud.controls.stickZ) > 0.05 ? hud.controls.stickZ : controls.moveZ;
  const sprint = hud.controls.sprint || controls.sprint;
  yaw += hud.controls.lookDx + controls.lookDx;
  pitch = Math.max(-1.1, Math.min(1.1, pitch + hud.controls.lookDy + controls.lookDy));
  hud.controls.lookDx = 0;
  hud.controls.lookDy = 0;
  controls.lookDx = 0;
  controls.lookDy = 0;

  game.command({ type: 'look', yaw, pitch });
  game.command({ type: 'move', x: moveX, z: moveZ, sprint });
  game.command({ type: 'crouch', on: hud.controls.crouch || controls.crouch });

  if (hud.controls.jump || controls.jump) {
    game.command({ type: 'jump' });
    hud.controls.jump = false;
    controls.jump = false;
  }
  if (hud.controls.action || controls.action) {
    game.command({ type: 'action' });
    hud.controls.action = false;
    controls.action = false;
  }
  if (hud.controls.toggleView || controls.toggleView) {
    const mode = game.state.cameraMode === 'third' ? 'first' : 'third';
    game.command({ type: 'setCameraMode', mode });
    hud.setMode(mode);
    hud.controls.toggleView = false;
    controls.toggleView = false;
  }
  if (hud.controls.swapChar || controls.swapChar) {
    swapCharacter();
    hud.controls.swapChar = false;
    controls.swapChar = false;
  }

  // Clear one-shot desktop move if stick active
  if (Math.abs(hud.controls.stickX) > 0.05 || Math.abs(hud.controls.stickZ) > 0.05) {
    controls.moveX = 0;
    controls.moveZ = 0;
  } else {
    controls.moveX = 0;
    controls.moveZ = 0;
  }
  controls.sprint = false;
  controls.crouch = false;

  game.tick(dt);
  game.drainEvents();

  const p = game.state.player;
  character.root.position.set(p.position.x, p.position.y - (p.crouching ? 0.7 : 1.0), p.position.z);
  character.root.rotation.y = p.yaw;
  character.setAnim(p.anim, p.id === 'jacqueline');
  character.update(dt, p.grounded);
  character.setVisibleBody(game.state.cameraMode !== 'first');

  sky.update(game.state.timeOfDay, character.root.position);
  camRig.update(dt, game, character.root, colliders);

  // Wind sway on grass material (cheap)
  grass.rotation.y = Math.sin(now * 0.0004) * 0.01;

  renderer.render(scene, camRig.camera);

  frames++;
  if (now - fpsWall >= 500) {
    hud.setFps(Math.round((frames * 1000) / (now - fpsWall)));
    frames = 0;
    fpsWall = now;
  }
  hud.setPos(p.position.x, p.position.z);

  requestAnimationFrame(frame);
}

hud.setMode(game.state.cameraMode);
hud.setCharacter(game.state.player.id);
requestAnimationFrame(frame);
