/**
 * LEAD (owner 2026-12-10: "integrate everything ChatGPT made"): ChatGPT's full-body hero pilot (render/gfx/hero-fullbody-binding
 * mountHeroFullBody: clothed tunic + pelvis + neck, weighted arms and legs, articulated hands, boots with soles) on the live adult
 * hero rig (hero-adult.ts), the same anchors the hero lab uses. The pilot only draws the long-sleeve + long-trousers + boots
 * outfit, so it is mounted only for that look (top 'long', bottom jeans/cargo, shoes boots); every other look and the hero's own
 * head, hair and beard stay as the creator made them. Old meshes are hidden, not removed. Off with ?heroart=0.
 */
import * as THREE from 'three';
import type { CharacterRig } from './character.ts';
import { SKIN_TONES, type HeroLook } from '@shared/hero-look.ts';
import { mountHeroFullBody, type HeroBodyAnchors } from '../render/gfx/hero-fullbody-binding.ts';
import type { HumanSculpt } from '../render/gfx/human-anatomy-model.ts';

const on = () => typeof location === 'undefined' || !/[?&]heroart=0/.test(location.search);
export const heroArtStats = { mounted: 0, skipped: '' };
if (typeof window !== 'undefined') (window as unknown as { __tfHeroArt?: unknown }).__tfHeroArt = heroArtStats;

type Art = { body: ReturnType<typeof mountHeroFullBody>; px: number; pz: number };

/** Supported look of the pilot. */
export function heroArtSupports(look: HeroLook): boolean {
  return look.top === 'long' && (look.bottom === 'jeans' || look.bottom === 'cargo') && look.shoes === 'boots';
}

const meshes = (x: THREE.Object3D) => x.children.filter((m) => m instanceof THREE.Mesh);

/** Mount on a freshly built adult hero rig; returns the rig. Never throws: a rig the anchors do not fit stays as it was. */
export function attachHeroArt(rig: CharacterRig, look: HeroLook): CharacterRig {
  if (!on()) { heroArtStats.skipped = 'flag'; return rig; }
  if (!heroArtSupports(look)) { heroArtStats.skipped = 'look'; return rig; }
  try {
    const root = rig.root;
    const torso = root.getObjectByName('gear-vest')?.parent;
    if (!torso) throw new Error('torso');
    const limb = (name: string, leg: boolean) => {
      const socket = root.getObjectByName(name);
      const lower = leg ? socket?.parent?.parent : socket?.parent;
      const upper = lower?.parent;
      if (!upper || !lower) throw new Error('limb ' + name);
      return { upper, lower, oldUpper: meshes(upper), oldLower: meshes(lower) };
    };
    const feet = ['gear-boot-l', 'gear-boot-r'].map((n) => {
      const pivot = root.getObjectByName(n)?.parent;
      if (!pivot) throw new Error('foot ' + n);
      return { pivot, old: meshes(pivot) };
    });
    const anchors: HeroBodyAnchors = {
      torso, oldTorso: meshes(torso),
      arms: [limb('gear-glove-l', false), limb('gear-glove-r', false)],
      legs: [limb('gear-boot-l', true), limb('gear-boot-r', true)],
      feet, shoeColor: look.shoeColor,
    };
    const o: HumanSculpt = { skin: SKIN_TONES[look.skin] ?? SKIN_TONES[1]!, hair: look.hairColor, top: look.topColor, bottom: look.bottomColor, build: look.build, female: look.gender === 'female', age: 'young' };
    const body = mountHeroFullBody(anchors, o);
    (root.userData as { heroArt?: Art }).heroArt = { body, px: root.position.x, pz: root.position.z };
    heroArtStats.mounted++;
    heroArtStats.skipped = '';
  } catch (e) {
    heroArtStats.skipped = 'error ' + (e as Error).message;
  }
  return rig;
}

/** Once per frame after rig.update: copies the joint rotations to the weighted limbs, moves hands and cloth. */
export function syncHeroArt(rig: CharacterRig, dt: number): void {
  const a = (rig.root.userData as { heroArt?: Art }).heroArt;
  if (!a || !(dt > 0)) return;
  const p = rig.root.position;
  const speed = Math.min(9, Math.hypot(p.x - a.px, p.z - a.pz) / dt);
  a.px = p.x; a.pz = p.z;
  a.body.update(Math.min(0.1, dt), speed, 0, 0, rig.poser?.phase ?? 0, 0);
}

/** Before the rig is disposed (the mount's cleanup has to run first). */
export function releaseHeroArt(rig: CharacterRig): void {
  const ud = rig.root.userData as { heroArt?: Art };
  if (!ud.heroArt) return;
  ud.heroArt.body.dispose();
  ud.heroArt = undefined;
}
