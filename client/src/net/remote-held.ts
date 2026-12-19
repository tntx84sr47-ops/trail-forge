/**
 * GFX-17 (ITEMS/GFX): each visible remote member holds the tool selected on their own hotbar, in the adult rig's named hand
 * socket `hero-held-tool` (remote rigs never get holdTool, so the socket is otherwise empty), and that tool takes the
 * member's own grade and wear (GFX-15 look). Their gear groups (`gear:<id>`, built by G194 wearGear) take their equipQ wear
 * (GFX-16 look). Read-only from state.slices; remote-players.ts is not touched. A rig is walked only when that member's
 * signature changes, or every 30th call (a gear group rebuilt by a grade change is re-tinted within half a second).
 * Rigs without a named socket (child rigs) only get the gear wear. Off with ?remoteheld=0. QA readout: window.__tfRemoteHeld.
 * GFX-59: each member also gets their own GFX-48…56 gear weather (rain soaks, mud, snow, frost, a fire dries, a roof keeps
 * it off) from their replicated position / wading / riding; its quantised key is part of the signature (?gearweather=0 off).
 * GFX-60: their rigs are handed to GFX-50 folk breath (remoteBreathers), so they breathe in the cold (?folkbreath=0 off).
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { shapedToolMesh } from '../actors/tool-meshes.ts';
import { applyCondition, workPart } from '../actors/held-look.ts';
import { washFrom, workGrime } from '../actors/work-grime-model.ts';
import { lookKey, toolLook } from '../actors/held-look-model.ts';
import { gearKey, gearLook } from '../actors/gear-wear-model.ts';
import { MemberWeather, memberBody, memberWeathers, memberGear, memberTool, memberToolCondition, memberView } from './remote-held-model.ts';
import { gearWeatherOn, spotWeatherInput } from '../actors/gear-wear.ts';
import { steamRate, underCover } from '../actors/gear-weather-model.ts';
import { kickFx } from '../combat/kick-fx';
import { remoteBreathers } from '../actors/folk-breath.ts';

export const SOCKET = 'hero-held-tool';

export function remoteHeldOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('remoteheld') !== '0';
}

/** e2e readout per member. */
export type HeldRec = {
  tool: string | null;
  key: string;
  metal: number;
  socket: boolean;
  gear: Record<string, { key: string; color: number; metal: number }>;
  /** GFX-59: the member's own weather (wet, low, mud, snow, bootSnow, rime), under a roof, by a fire, steam puffs. */
  weather?: { wet: number; low: number; mud: number; snow: number; bootSnow: number; rime: number; sheltered: boolean; fire: boolean; puffs: number };
};

type Visible = { id: string; sleeping?: boolean };

export class RemoteHeld {
  private on = remoteHeldOn();
  readonly members: Record<string, HeldRec> = {};
  private sigs = new Map<string, string>();
  private tick = 0;
  private scene: THREE.Object3D | null = null;
  private weatherOn = gearWeatherOn();
  /** GFX-59: per member gear weather (e2e: window.__tfRemoteHeld.weathers). */
  readonly weathers = memberWeathers;
  private steam = new Map<string, number>();
  /** GFX-60: each member's rig root, re-found when detached or every 30th call (rigs swap when the model loads). */
  private roots = new Map<string, THREE.Object3D>();
  /** e2e only: the weather the members' gear steps in (in a room the world weather comes from the server). */
  qaWeather: string | null = null;

  constructor() {
    if (this.on) (globalThis as { __tfRemoteHeld?: RemoteHeld }).__tfRemoteHeld = this;
  }

  /** Once a frame, after remotePlayers.sync. */
  update(scene: THREE.Object3D, visible: ReadonlyArray<Visible>, state: GameState): void {
    if (!this.on) return;
    this.scene = scene;
    const periodic = ++this.tick % 30 === 0;
    const now = typeof performance === 'undefined' ? Date.now() : performance.now();
    const seen = new Set<string>();
    for (const v of visible) {
      seen.add(v.id);
      const m = memberView(state, v.id);
      const tool = memberTool(m, !!v.sleeping);
      const tc = memberToolCondition(m, tool);
      const gear = memberGear(m);
      const eq = (m?.equipQ ?? {}) as Record<string, { g?: number } | undefined>;
      const mw = this.weatherOn ? this.stepWeather(state, v.id, now) : null;
      const wk = (slot: string) => (mw ? '|' + mw.key(slot) : '');
      const wp = workPart(v.id, tool); // GFX-64: the work dirt on the tool in their hand
      const sig = `${tool ?? ''}|${tc ? lookKey(tool!, tc.grade, tc.cond) + wk('tool') + wp.key : ''}|${gear.map((c) => `${gearKey(c.id, c.cond)}${wk(c.slot)}:${eq[c.slot]?.g ?? 0}`).join(',')}`;
      let root = this.roots.get(v.id);
      if (!root || !root.parent || periodic) {
        root = scene.getObjectByName(`remote-${v.id}`);
        if (root) this.roots.set(v.id, root);
        else this.roots.delete(v.id);
      }
      this.breathe(state, v, root);
      if (this.sigs.get(v.id) === sig && !periodic) continue;
      if (!root) continue;
      this.sigs.set(v.id, sig);
      const rec: HeldRec = (this.members[v.id] ??= { tool: null, key: '', metal: -1, socket: false, gear: {} });
      const socket = root.getObjectByName(SOCKET);
      rec.socket = !!socket;
      if (socket) this.hold(socket, tool, tc, rec, mw);
      this.wear(root, gear, rec, mw);
    }
    for (const id of Object.keys(this.members)) {
      if (seen.has(id)) continue;
      delete this.members[id];
      this.sigs.delete(id);
    }
    for (const id of [...this.roots.keys()]) if (!seen.has(id)) this.roots.delete(id);
    for (const id of [...remoteBreathers.keys()]) if (!seen.has(id)) remoteBreathers.delete(id);
    for (const id of [...this.weathers.keys()]) {
      if (seen.has(id)) continue;
      this.weathers.delete(id);
      this.steam.delete(id);
    }
  }

  /** GFX-60: hand the member's rig to folk breath (adult rigs carry the hand socket, child rigs do not); asleep: none. */
  private breathe(state: GameState, v: Visible, root: THREE.Object3D | undefined): void {
    const b = root && !v.sleeping ? memberBody(state, v.id) : null;
    if (!root || !b) {
      remoteBreathers.delete(v.id);
      return;
    }
    const prev = remoteBreathers.get(v.id);
    const kind = prev?.root === root ? prev.kind : root.getObjectByName(SOCKET) ? 'adult' : 'child';
    remoteBreathers.set(v.id, { root, kind, mounted: b.mounted, swimming: b.swimming });
  }

  /** GFX-59: one weather step for one member, from their own replicated body; wet cloth steams by a fire like the hero's. */
  private stepWeather(state: GameState, id: string, now: number): MemberWeather | null {
    const b = memberBody(state, id);
    if (!b) return null;
    let mw = this.weathers.get(id);
    if (!mw) this.weathers.set(id, (mw = new MemberWeather()));
    const { dt, walked } = mw.move(now, b, b.mounted);
    const spot = spotWeatherInput(state, b, walked, b.inWater, b.swimming);
    const input = this.qaWeather ? { ...spot.input, weather: this.qaWeather } : spot.input;
    mw.w.step(dt, spot.sheltered ? underCover(input) : input);
    workGrime.step(id, dt, washFrom(input, spot.sheltered)); // GFX-64: rain / water wash their tools
    let steam = (this.steam.get(id) ?? 0) + dt * steamRate(mw.w.wet, mw.w.low, spot.fire);
    const rec = this.members[id];
    const wr = { wet: mw.w.wet, low: mw.w.low, mud: mw.w.mud, snow: mw.w.snow, bootSnow: mw.w.bootSnow, rime: mw.w.rime, sheltered: spot.sheltered, fire: spot.fire, puffs: rec?.weather?.puffs ?? 0 };
    while (steam >= 1) {
      steam -= 1;
      const top = mw.w.wet >= mw.w.low * 0.8;
      const a = Math.random() * Math.PI * 2;
      kickFx.emit('breath', b.x + Math.cos(a) * 0.22, b.y + (top ? 1.15 + Math.random() * 0.3 : 0.25), b.z + Math.sin(a) * 0.22, 1, 0.38);
      wr.puffs++;
    }
    this.steam.set(id, steam);
    if (rec) rec.weather = wr;
    return mw;
  }

  private hold(socket: THREE.Object3D, tool: string | null, tc: ReturnType<typeof memberToolCondition>, rec: HeldRec, mw: MemberWeather | null, wp: ReturnType<typeof workPart> = workPart('', null)): void {
    if (socket.userData.remoteTool !== tool) {
      socket.userData.remoteTool = tool;
      while (socket.children.length) drop(socket, socket.children[0]!);
      const mesh = tool ? shapedToolMesh(tool) : null;
      if (mesh) socket.add(mesh);
      rec.key = '';
      rec.metal = -1;
    }
    rec.tool = socket.children.length ? tool : null;
    const held = socket.children[0];
    if (!held || !tool || !tc) return;
    const key = lookKey(tool, tc.grade, tc.cond) + (mw ? '|' + mw.key('tool') : '') + wp.key;
    if (held.userData.heldLookKey === key) return;
    held.userData.heldLookKey = key;
    rec.key = key;
    // GFX-59: the member's weather on the tool in their hand (wet / snow / rime, no mud), as GFX-53 does for the hero
    rec.metal = applyCondition(held, { ...(mw ? { ...toolLook(tc.grade, tc.cond), ...mw.w.look('tool'), mud: 0 } : toolLook(tc.grade, tc.cond)), ...wp.look });
  }

  private wear(root: THREE.Object3D, gear: ReturnType<typeof memberGear>, rec: HeldRec, mw: MemberWeather | null): void {
    const keys = new Map(gear.map((c) => [`gear:${c.id}`, { ...c, key: gearKey(c.id, c.cond) + (mw ? '|' + mw.key(c.slot) : '') }]));
    const out: HeldRec['gear'] = {};
    if (keys.size) {
      root.traverse((o) => {
        const c = keys.get(o.name);
        if (!c) return;
        const prev = rec.gear[c.slot]?.key === c.key ? rec.gear[c.slot] : undefined;
        const r = (out[c.slot] ??= { key: c.key, color: prev?.color ?? -1, metal: prev?.metal ?? -1 });
        if (o.userData.gearWearKey === c.key) return;
        o.userData.gearWearKey = c.key;
        const metal = applyCondition(o, mw ? { ...gearLook(c.cond), ...mw.w.look(c.slot) } : gearLook(c.cond));
        if (metal >= 0) r.metal = metal;
        let first: THREE.Mesh | undefined;
        o.traverse((q) => { if (!first && (q as THREE.Mesh).isMesh) first = q as THREE.Mesh; });
        const fm = first?.material as THREE.MeshStandardMaterial | undefined;
        if (fm?.color) r.color = fm.color.getHex();
      });
    }
    rec.gear = out;
  }

  /** e2e close-up: world centre of a member's held tool and the avatar's yaw, or null. */
  where(id: string): { x: number; y: number; z: number; yaw: number } | null {
    const root = this.scene?.getObjectByName(`remote-${id}`);
    const held = root?.getObjectByName(SOCKET)?.children[0];
    if (!root || !held) return null;
    const v = new THREE.Box3().setFromObject(held).getCenter(new THREE.Vector3());
    return { x: v.x, y: v.y, z: v.z, yaw: root.rotation.y };
  }
}

/** Removes a held clone; its geometry is the shared prototype's, only the per-mesh material copies are its own. */
function drop(parent: THREE.Object3D, obj: THREE.Object3D): void {
  parent.remove(obj);
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.userData.heldBase) (mesh.material as THREE.Material).dispose();
  });
}
