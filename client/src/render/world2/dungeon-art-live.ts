import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { DUNGEON_DEFS } from '@shared/combat/dungeons.ts';
import { spaceProvider, toWorld, type DungeonSpace } from '@shared/combat/space-provider.ts';
import { DOOR_AT } from '@shared/combat/dungeons.ts';
import { dungeonArtLayout, type ArtModule } from '@shared/dungeon-art-layout.ts';
import { DungeonRoom, type PlacedModule } from '../../mobs/dungeon-view';
import { DUNGEON_IDS, type DungeonId } from '../../mobs/dungeon-recipes';
import { installDungeonFinish } from '../gfx/dungeon-finish';
import { buildDungeonRelief, disposeDungeonRelief, showDungeonRelief } from '../gfx/dungeon-relief';

/** LEAD ART-INT-2 (owner 2026-12-09: "I do not see most of what ChatGPT made in the game"): the dungeon kit of ChatGPT's mobs/dungeon-view.ts
 *  (DungeonRoom: floor / wall / doorway modules in the painted atlas, one instanced draw per shape) plus the dungeon finish (dungeon-finish.ts) stands
 *  in the live world. Until now only ?moblab drew it: a dungeon run was open ground with a banner. Layout = shared/dungeon-art-layout.ts (a threshold
 *  at the door, a paved pad inside a broken ring of low walls in every room). Visual only: no collision, no raycast, no shadows. Built when the player
 *  is within BUILD_M of a dungeon, released beyond DROP_M (one dungeon at a time in practice). Off with ?dungeonart=0. */
export const BUILD_M = 130;
export const DROP_M = 200;
export const dungeonArtOn = (): boolean => typeof location === 'undefined' || new URLSearchParams(location.search).get('dungeonart') !== '0';

const isId = (s: string): s is DungeonId => (DUNGEON_IDS as readonly string[]).includes(s);

export class DungeonArtView {
  readonly group = new THREE.Group();
  readonly stats = { built: 0, modules: 0, released: 0, reliefShown: 0 };
  private rooms = new Map<string, DungeonRoom>();
  /** shallow wall joints (dungeon-relief.ts): drawn only close to the door, High / Ultra, never on a software renderer */
  private relief = new Map<string, { group: THREE.Group; x: number; z: number }>();
  private on = dungeonArtOn();
  private tick = 0;

  constructor() {
    this.group.name = 'dungeon-art-live';
    if (typeof window !== 'undefined') (window as unknown as { __tfDungeonArt?: unknown }).__tfDungeonArt = this.stats;
  }

  private place(game: Game, m: ArtModule): PlacedModule {
    const h = (x: number, z: number) => game.heightAt(x, z);
    let y: number;
    if (m.id === 'floor') y = Math.min(h(m.x, m.z), h(m.x - 1, m.z - 1), h(m.x + 1, m.z - 1), h(m.x - 1, m.z + 1), h(m.x + 1, m.z + 1)) - 0.2; // top just above the lowest corner
    else if (m.id === 'wall') y = h(m.x, m.z) - 1.2; // a 1 m stub: the old walls are broken
    else y = h(m.x, m.z) - 0.1;
    return { id: m.id, x: m.x, y, z: m.z, yaw: m.yaw };
  }

  private build(game: Game, d: DungeonSpace): void {
    const def = DUNGEON_DEFS[d.id];
    if (!def || !isId(d.id)) return;
    const mods = dungeonArtLayout(d, def);
    const placed = mods.map((m) => this.place(game, m));
    const room = new DungeonRoom(d.id, placed);
    installDungeonFinish(room.group, d.id);
    room.group.traverse((o) => { o.raycast = () => undefined; (o as THREE.Mesh).castShadow = false; });
    const rel = buildDungeonRelief(d.id, placed);
    rel.visible = false;
    rel.traverse((o) => { o.raycast = () => undefined; });
    room.group.add(rel);
    const door = toWorld(d, DOOR_AT);
    this.relief.set(d.id, { group: rel, x: door.x, z: door.z });
    this.group.add(room.group);
    this.rooms.set(d.id, room);
    this.stats.built++;
    this.stats.modules += mods.length;
  }

  /** Called once per frame; the distance test runs 4 times a second. */
  update(game: Game): void {
    if (!this.on) return;
    if ((this.tick++ & 15) !== 0) return;
    this.stats.reliefShown = 0;
    const st = game.state;
    const p = st.player.position;
    for (const d of spaceProvider().dungeons(st)) {
      const door = toWorld(d, DOOR_AT);
      const mid = toWorld(d, DOOR_AT / 2);
      const near = Math.min(Math.hypot(d.x - p.x, d.z - p.z), Math.hypot(mid.x - p.x, mid.z - p.z), Math.hypot(door.x - p.x, door.z - p.z));
      const has = this.rooms.get(d.id);
      if (!has && near <= BUILD_M) this.build(game, d);
      else if (has && near > DROP_M) {
        const r = this.relief.get(d.id);
        if (r) disposeDungeonRelief(r.group);
        this.relief.delete(d.id);
        has.dispose(); this.rooms.delete(d.id); this.stats.released++;
      }
      const r = this.relief.get(d.id);
      if (r) {
        r.group.visible = showDungeonRelief(Math.hypot(r.x - p.x, r.z - p.z), st.quality, 0, false);
        if (r.group.visible) this.stats.reliefShown++;
      }
    }
  }
}
