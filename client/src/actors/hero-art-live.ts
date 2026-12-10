/**
 * LEAD (owner 2026-12-10: "integrate everything ChatGPT made"): ChatGPT's full-body hero pilot (render/gfx/hero-fullbody-binding
 * mountHeroFullBody: clothed tunic + pelvis + neck, weighted arms and legs, articulated hands, boots with soles) on the live adult
 * hero rig (hero-adult.ts), the same anchors the hero lab uses. The pilot draws the long-sleeve outfit; LEAD added tee (short
 * sleeves), vest (bare arms) and shorts by painting the sculpted limb below a cut height with skin (hero-fullbody-model), so every
 * look gets the body; boots are replaced only for the boots look. The sculpted face and hair are
 * mounted for every look and follow the creator's hair style / colour, skin, gender and build (the beard stays the legacy one).
 * Old meshes are hidden, not removed. Also used by the start-screen preview. Off with ?heroart=0.
 */
import * as THREE from 'three';
import type { CharacterRig } from './character.ts';
import { SKIN_TONES, type HeroLook } from '@shared/hero-look.ts';
import { mountHeroFullBody, type HeroBodyAnchors } from '../render/gfx/hero-fullbody-binding.ts';
import type { HumanSculpt } from '../render/gfx/human-anatomy-model.ts';
import { sculptedFaceGroup, disposeAnatomy } from '../render/gfx/anatomy-mesh.ts';

const on = () => typeof location === 'undefined' || !/[?&]heroart=0/.test(location.search);
export const heroArtStats = { mounted: 0, heads: 0, skipped: '' };
if (typeof window !== 'undefined') (window as unknown as { __tfHeroArt?: unknown }).__tfHeroArt = heroArtStats;

type Art = { body?: ReturnType<typeof mountHeroFullBody>; head?: () => void; px: number; pz: number };

/** Supported look of the pilot. */
export function heroArtSupports(_look: HeroLook): boolean {
  return true; // tee / long / vest, jeans / cargo / shorts; boots are replaced only for the boots look (sneakers and sandals stay)
}

const meshes = (x: THREE.Object3D) => x.children.filter((m) => m instanceof THREE.Mesh);

/** The sculpted face and hair (anatomy-mesh sculptedFaceGroup) follow the creator's hair style and colour, skin, gender and build.
 *  The legacy beard stays (the sculpt has none); a bun keeps the legacy hair. Old head meshes are hidden, not removed. */
function mountHead(root: THREE.Object3D, look: HeroLook): () => void {
  const head = root.getObjectByName('gear-hat')?.parent;
  if (!head) throw new Error('head');
  const o: HumanSculpt = { skin: SKIN_TONES[look.skin] ?? SKIN_TONES[1]!, hair: look.hairColor, top: look.topColor, bottom: look.bottomColor, build: look.build, female: look.gender === 'female', age: 'young', hairStyle: look.hairStyle, beard: look.beard };
  const hidden: THREE.Object3D[] = [];
  for (const c of head.children) if (c instanceof THREE.Mesh && !c.name && c.visible) { c.visible = false; hidden.push(c); }
  const replaceHair = look.hairStyle !== 'bun';
  if (replaceHair) for (const c of head.children) if (c.name === 'hero-hair' && c.visible) { c.visible = false; hidden.push(c); }
  const face = sculptedFaceGroup(o, 'near', '#56463c', replaceHair);
  face.traverse((m) => { m.userData.noRigBatch = true; });
  head.add(face);
  return () => { disposeAnatomy(face); face.removeFromParent(); for (const h of hidden) h.visible = true; };
}

/** Mount on a freshly built adult hero rig; returns the rig. Never throws: a rig the anchors do not fit stays as it was. */
export function attachHeroArt(rig: CharacterRig, look: HeroLook): CharacterRig {
  if (!on()) { heroArtStats.skipped = 'flag'; return rig; }
  const art: Art = { px: rig.root.position.x, pz: rig.root.position.z };
  try { art.head = mountHead(rig.root, look); heroArtStats.heads++; } catch (e) { heroArtStats.skipped = 'head ' + (e as Error).message; }
  if (heroArtSupports(look)) {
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
      const feet = look.shoes !== 'boots' ? undefined : ['gear-boot-l', 'gear-boot-r'].map((n) => {
        const pivot = root.getObjectByName(n)?.parent;
        if (!pivot) throw new Error('foot ' + n);
        return { pivot, old: meshes(pivot) };
      });
      const anchors: HeroBodyAnchors = {
        torso, oldTorso: meshes(torso),
        arms: [limb('gear-glove-l', false), limb('gear-glove-r', false)],
        legs: [limb('gear-boot-l', true), limb('gear-boot-r', true)],
        ...(feet ? { feet } : {}), shoeColor: look.shoeColor,
      };
      const o: HumanSculpt = { skin: SKIN_TONES[look.skin] ?? SKIN_TONES[1]!, hair: look.hairColor, top: look.topColor, bottom: look.bottomColor, build: look.build, female: look.gender === 'female', age: 'young' };
      o.sleeve = look.top === 'tee' ? 'short' : look.top === 'vest' ? 'none' : 'long';
      o.trousers = look.bottom === 'shorts' ? 'short' : 'long';
      art.body = mountHeroFullBody(anchors, o);
      heroArtStats.mounted++;
    } catch (e) {
      heroArtStats.skipped = 'body ' + (e as Error).message;
    }
  } else heroArtStats.skipped = heroArtStats.skipped || 'look';
  if (art.head || art.body) (rig.root.userData as { heroArt?: Art }).heroArt = art;
  return rig;
}

/** Once per frame after rig.update: copies the joint rotations to the weighted limbs, moves hands and cloth. */
export function syncHeroArt(rig: CharacterRig, dt: number): void {
  const a = (rig.root.userData as { heroArt?: Art }).heroArt;
  if (!a?.body || !(dt > 0)) return;
  const p = rig.root.position;
  const speed = Math.min(9, Math.hypot(p.x - a.px, p.z - a.pz) / dt);
  a.px = p.x; a.pz = p.z;
  a.body?.update(Math.min(0.1, dt), speed, 0, 0, rig.poser?.phase ?? 0, 0);
}

/** Before the rig is disposed (the mount's cleanup has to run first). */
export function releaseHeroArt(rig: CharacterRig): void {
  const ud = rig.root.userData as { heroArt?: Art };
  if (!ud.heroArt) return;
  ud.heroArt.body?.dispose();
  ud.heroArt.head?.();
  ud.heroArt = undefined;
}
