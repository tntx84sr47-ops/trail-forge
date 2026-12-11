import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { questSites, questSitesV2 } from '@shared/quest-sites.ts';
import { createLantern, type LanternView } from '../../mobs/dungeon-view';
import { createRidgeArtLantern } from '../gfx/ridge-shrine-view';
import { createLakeArtLantern, createForestArtLantern, createMeadowArtLantern } from '../gfx/regional-lantern-view';
import { LANTERN_MODEL, isLit } from '@shared/lantern-art.ts';
import worldMap from '../../../../data/world-map.json';

/** LEAD ART-INT-3 (owner 2026-12-09: "I do not see most of what ChatGPT made in the game"): the regional lanterns of ChatGPT's mobs/dungeon-view.ts
 *  (createLantern: seven different lanterns, off / lighting / lit) stand at the five story sites lantern:lake / forest / meadow / mountain / surf.
 *  Until now only ?moblab drew them: the quest said "light the lantern" and showed a marker over empty ground. The lantern is cold ("off") until the
 *  world flag unlock:<name>_lantern is set (the quest step is done), then it lights over 3 s. The crystal glows amber, so lantern-lights.ts (High/Ultra)
 *  throws real light at night with no change. Visual only (no collision, no raycast, no shadows). The crossroads lantern is the story-world one; the heart
 *  lantern has no quest signal. Built within BUILD_M, released beyond DROP_M. Off with ?lanterns=0. */
export const BUILD_M = 240;
export const DROP_M = 340;
export const lanternsOn = (): boolean => typeof location === 'undefined' || new URLSearchParams(location.search).get('lanterns') !== '0';

const MODEL = LANTERN_MODEL;

interface MapLantern { id: string; signal?: string; mapId: string }
const LANTERNS = ((worldMap as unknown as { lanterns: MapLantern[] }).lanterns).filter((l) => !!l.signal && !!MODEL[l.id]);
let v1Sites: ReturnType<typeof questSites> | null = null;

interface Built { view: LanternView; lit: boolean }

export class LanternArtView {
  readonly group = new THREE.Group();
  readonly stats: { built: number; lit: number; sites: Record<string, { x: number; z: number }> } = { built: 0, lit: 0, sites: {} };
  private items = new Map<string, Built>();
  private on = lanternsOn();
  private tick = 0;
  private last = 0;

  constructor() {
    this.group.name = 'lantern-art-live';
    if (typeof window !== 'undefined') (window as unknown as { __tfLanternArt?: unknown }).__tfLanternArt = this.stats;
  }

  update(game: Game): void {
    if (!this.on) return;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    for (const b of this.items.values()) b.view.update(dt);
    if ((this.tick++ & 7) !== 0) return;
    const st = game.state;
    const sites = st.worldV === 2 ? questSitesV2(st.seed, st.mapId) : (v1Sites ??= questSites(1));
    const p = st.player.position;
    for (const l of LANTERNS) {
      if (l.mapId !== st.mapId) continue;
      const site = sites.find((s) => s.signal === l.signal);
      if (!site) continue;
      this.stats.sites[l.id] = { x: site.x, z: site.z };
      const near = Math.hypot(site.x - p.x, site.z - p.z);
      const has = this.items.get(l.id);
      const lit = isLit(st, l.id);
      if (!has && near <= BUILD_M) {
        const model = MODEL[l.id];
        const view = model === 'ridge' ? createRidgeArtLantern() : model === 'lake' ? createLakeArtLantern()
          : model === 'forest' ? createForestArtLantern() : model === 'meadow' ? createMeadowArtLantern() : createLantern(model!);
        view.group.position.set(site.x, game.heightAt(site.x, site.z), site.z);
        view.group.traverse((o) => { o.raycast = () => undefined; (o as THREE.Mesh).castShadow = false; });
        view.setState(lit ? 'lit' : 'off');
        this.group.add(view.group);
        this.items.set(l.id, { view, lit });
        this.stats.built++;
      } else if (has) {
        if (near > DROP_M) { has.view.dispose(); this.items.delete(l.id); continue; }
        if (lit !== has.lit) { has.lit = lit; has.view.setState(lit ? 'lighting' : 'off'); } // lights over 3 s, then stays lit
      }
    }
    this.stats.lit = [...this.items.values()].filter((b) => b.lit).length;
  }
}
