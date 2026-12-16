/**
 * WORLD W87 SNOW-TRACKS (S-2ffc5fb): above the live snowline (LIVEOPS GFX-SNOWLINE) the hero and every horse near the camera
 * leave footprints / hoof prints that lie on the slope and fade out over ~2.5 min. Rules: snow-tracks-model.ts.
 *
 * One InstancedMesh for every print (ring buffer of TRACKS.cap): a flat oval in the dent's shade (cool blue-grey in snow,
 * dark damp sand / mud on a shore), alpha-blended with a per-print fade attribute (no texture, no depth write), so an old
 * print simply melts away. (W88: multiply blending did not show on the v1 render path; plain alpha works on both.)
 * 0 draw calls with no print around; off with battery saver and ?tracks=0. `window.__tfTracks` for tests.
 * W89: the other family members in a room (state.slices) leave footprints like the hero.
 * W88 SHORE-TRACKS: prints also on lake beaches and river banks (snow-tracks-model shoreAt + shared waterAt), with or
 * without the snowline.
 * W90 MUD-TRACKS: in rain and for MUD.dampS after it, open gentle ground (not floors) takes dark mud prints too.
 * W99: a rabbit hops — its hind prints land in pairs side by side.
 * W96 TRACKS-CHIP: fresh wild-animal prints (species, heading) are handed over too, for the «whose tracks?» chip.
 * W95 MINIMAP-TRAIL (S-0606372): the family's prints are handed to the minimap (tracks-store.ts) as a faint trail.
 * W93 ANIMAL-TRACKS: the nearest wild land mammals leave their species' slots / paw prints on the same grounds.
 * W92 CART-RUTS: the moving family cart (state.cart) rolls two continuous wheel ruts on the same grounds.
 * W91 PRINT-WEATHERING: a print ages by wearRate — waves wash swash-zone prints out in seconds, rain wears all prints faster.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { snowlineActive, snowUniform } from '../snowline.ts';
import { groundFix } from '../mesh-ground.ts';
import { trail } from './tracks-store.ts';
import { WET, WET_AGE_K, puddleAt, soak, wetFeet, wetStartAge, wetStep } from './wet-feet'; // W104 WET-STEPS
import { MUD, TRACKS, dryingFor, washAt, wearRate, muddy, onFloor, printGone, printShade, shoreAt, snowyAt, startWalker, stepWalker, tracksOn, sidePair, wheelPair, ANIMAL_TRACKS, gaitOf, type Gait, type Ground, type Kind, type Walker } from './snow-tracks-model.ts';
import { combatTrackers } from '../../combat/combat-tracks.ts'; // ==== COMBAT ==== COMBAT-TRACKS

interface Print { x: number; y: number; z: number; t: number; kind: Kind; yaw: number; nx: number; ny: number; nz: number; ground: Ground; age: number; wash: boolean; len: number; size?: readonly [number, number]; sp?: string }

export class SnowTracks {
  readonly group = Object.assign(new THREE.Group(), { name: 'snow-tracks' });
  readonly stats = { prints: 0, laid: 0, on: false, snow: 0, shore: 0, mud: 0, steep: 0, dry: 0, floor: 0, wet: false, washing: 0, rate: 1, clock: 0, wheel: 0, animal: 0, wetPrint: 0, splashes: 0, brookSteps: 0 };
  /** W90: seconds since the last rain (starts dry) */
  private drying = Infinity;
  /** W88: the world's height / water context (cached per world). */
  private ctx: HeightContext | null = null;
  private ctxKey = '';
  private geo = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2); // unit oval, scaled per print
  private mat = SnowTracks.material();
  private fade = new THREE.InstancedBufferAttribute(new Float32Array(TRACKS.cap), 1).setUsage(THREE.DynamicDrawUsage);

  /** White MeshBasic × the per-print tint (instanceColor) with its alpha scaled by the per-print fade (aFade). */
  private static material(): THREE.MeshBasicMaterial {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: TRACKS.alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aFade;\nvarying float vFade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFade = aFade;');
      sh.fragmentShader = 'varying float vFade;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vFade;');
    };
    m.customProgramCacheKey = () => 'tf-tracks-fade';
    return m;
  }
  private mesh = new THREE.InstancedMesh(this.geo, this.mat, TRACKS.cap);
  private prints: Print[] = [];
  private head = 0;
  private walkers = new Map<string, Walker>();
  private near: { a: Game['state']['animals'][number]; d2: number }[] = [];
  /** W88: the drawn ground mesh (the v1 grid sits up to ~1 m off the exact height; prints follow what is drawn) */
  private terrain: THREE.Mesh | null = null;
  private time = 0;
  private dirty = false;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private qy = new THREE.Quaternion();
  private n = new THREE.Vector3();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();
  private up = new THREE.Vector3(0, 1, 0);

  private search: string;
  constructor(search: string) {
    this.search = search;
    this.mesh.name = 'snow-prints';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false; // prints are spread along the track; the box is tiny anyway
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.c.setScalar(1));
    this.mesh.renderOrder = 20; // after the ground passes (prints write no depth)
    this.geo.setAttribute('aFade', this.fade);
    this.group.add(this.mesh);
    (window as unknown as { __tfTracks?: unknown }).__tfTracks = this.stats;
  }

  private normal(game: Game, x: number, z: number): THREE.Vector3 {
    const e = 0.6;
    const hx = game.heightAt(x + e, z) - game.heightAt(x - e, z);
    const hz = game.heightAt(x, z + e) - game.heightAt(x, z - e);
    return this.n.set(-hx, 2 * e, -hz).normalize();
  }

  private water(game: Game): HeightContext {
    const st = game.state;
    const key = `${st.seed}:${st.mapId}:${st.worldV ?? 1}`;
    if (!this.ctx || key !== this.ctxKey) {
      this.ctx = createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1);
      this.ctxKey = key;
    }
    return this.ctx;
  }

  private lay(game: Game, x: number, z: number, yaw: number, kind: Kind, line: number, frost: number, len = 0, size?: readonly [number, number], sp?: string, who?: string): void {
    const y = game.heightAt(x, z);
    const n = this.normal(game, x, z);
    const snow = snowlineActive() && snowUniform.value.w > 0 && snowyAt(x, y, z, n.y, line, frost);
    let ground: Ground = 'snow';
    let wash = false;
    let age0 = 0;
    if (!snow) {
      const c = this.water(game);
      const probe = (px: number, pz: number): number | null => {
        const w = waterAt(c, px, pz, 1.3);
        if (w.kind !== 'dry') return w.surface;
        // the drawn water plane: ground below it is water wherever it lies (the lake disc of waterAt is smaller)
        return game.heightAt(px, pz) < game.waterLevel - 0.05 ? game.waterLevel : null;
      };
      if (n.y < 0.75) { this.stats.steep++; return; } // a steep bank sheds no print
      if (onFloor(x, z, game.state.builds)) { this.stats.floor++; return; } // W90: a floor takes no print
      if (shoreAt(x, z, y, probe)) { ground = 'shore'; this.stats.shore++; wash = washAt(x, z, y, probe); }
      else if (this.stats.wet && n.y >= MUD.minUp && probe(x, z) === null) { ground = 'mud'; this.stats.mud++; }
      else {
        // W104: feet fresh out of a puddle or the shallows leave a dark wet print on dry ground, fainter each step
        const s = who ? wetStep(wetFeet, who) : 0;
        if (s <= 0) { this.stats.dry++; return; }
        ground = 'wet';
        age0 = wetStartAge(s);
        this.stats.wetPrint++;
      }
    } else this.stats.snow++;
    const pr: Print = { x, y: y + groundFix(this.terrain, game.heightAt, x, z), z, t: this.time, kind, yaw, nx: n.x, ny: n.y, nz: n.z, ground, age: age0, wash, len, size, sp };
    if (this.prints.length < TRACKS.cap) this.prints.push(pr);
    else this.prints[this.head] = pr;
    this.head = (this.head + 1) % TRACKS.cap;
    this.stats.laid++;
    if (kind === 'wheel') this.stats.wheel++;
    else if (kind === 'slot' || kind === 'paw') this.stats.animal++;
    this.dirty = true;
  }

  private walk(id: string, game: Game, x: number, z: number, kind: Kind, line: number, frost: number, gait?: Gait, sp?: string): void {
    let w = this.walkers.get(id);
    if (!w) this.walkers.set(id, (w = startWalker(x, z)));
    const pr = stepWalker(w, x, z, kind, gait);
    if (!pr) return;
    // W104: a step into a rain puddle splashes and soaks the feet (no print under water); the shallows soak them too
    const pd = puddleAt(wetFeet.puddles, pr.x, pr.z);
    // W113: the v1 brook and its ponds splash and soak the same way
    const wy = pd ? pd.y : wetFeet.water?.(pr.x, pr.z) ?? null;
    if (wy !== null) {
      soak(wetFeet, id);
      wetFeet.splashes.push({ x: pr.x, y: wy, z: pr.z, drops: WET.drops[kind] ?? WET.drops.foot! });
      this.stats.splashes++;
      if (!pd) this.stats.brookSteps++;
      return;
    }
    const wa = waterAt(this.water(game), pr.x, pr.z, 1.3);
    if (wa.kind !== 'dry' && wa.depth > 0 && wa.depth < WET.shallowM) soak(wetFeet, id);
    if (kind === 'wheel') { const s0 = wetFeet.soaked.get(id); for (const q of wheelPair(pr.x, pr.z, pr.yaw)) { if (s0 !== undefined) wetFeet.soaked.set(id, s0); this.lay(game, q.x, q.z, pr.yaw, kind, line, frost, pr.len, undefined, undefined, id); } } // W104: both wheels equally wet
    else if (gait?.hop) for (const q of sidePair(pr.x, pr.z, pr.yaw, gait.side)) this.lay(game, q.x, q.z, pr.yaw, kind, line, frost, 0, gait.size, sp, id); // W99: both hind feet
    else this.lay(game, pr.x, pr.z, pr.yaw, kind, line, frost, 0, gait?.size, sp, id);
  }

  update(game: Game, camera: THREE.Camera, dt: number, terrain?: THREE.Mesh | null): void {
    const st = game.state;
    this.terrain = terrain ?? null;
    const on = tracksOn(this.search, st.quality, st.batterySaver); // W88: shores need no snowline
    this.stats.on = on;
    this.time += dt;
    this.drying = dryingFor(this.drying, st.weather, dt);
    this.stats.clock = this.time;
    this.stats.wet = muddy(this.drying);
    if (!on) {
      if (this.mesh.count) { this.prints.length = 0; this.head = 0; this.mesh.count = 0; this.stats.prints = 0; trail.dots.length = 0; trail.animals.length = 0; }
      this.walkers.clear();
      return;
    }
    const line = snowUniform.value.x, frost = snowUniform.value.y;
    const cx = camera.position.x, cz = camera.position.z;
    const near = (x: number, z: number) => (x - cx) ** 2 + (z - cz) ** 2 < TRACKS.nearM ** 2;
    const p = st.player.position;
    // the hero on foot (a rider's horse prints instead); not while swimming
    if (!st.player.mounted && !(st.player as { swimming?: boolean }).swimming && near(p.x, p.z)) this.walk('hero', game, p.x, p.z, 'foot', line, frost);
    else this.walkers.delete('hero');
    // W89: every other family member in the room (their slice), on foot and near the camera, leaves footprints too
    for (const [id, sl] of Object.entries(st.slices ?? {})) {
      const op = sl?.player;
      const key = 'p:' + id;
      if (op && !op.mounted && !(op as { swimming?: boolean }).swimming && near(op.position.x, op.position.z)) this.walk(key, game, op.position.x, op.position.z, 'foot', line, frost);
      else this.walkers.delete(key);
    }
    // W92: the family cart's wheels (its axle point; it moves only when towed)
    const cart = st.cart;
    if (cart && near(cart.x, cart.z)) this.walk('cart', game, cart.x, cart.z, 'wheel', line, frost);
    else this.walkers.delete('cart');
    // W93: the nearest few wild land mammals (alive) leave their species' tracks
    this.near.length = 0;
    for (const a of st.animals ?? []) {
      if (a.dead || a.anim === 'swim' || !gaitOf(a.kind)) continue;
      const d2 = (a.x - cx) ** 2 + (a.z - cz) ** 2;
      if (d2 < ANIMAL_TRACKS.nearM ** 2) this.near.push({ a, d2 });
    }
    this.near.sort((p1, p2) => p1.d2 - p2.d2);
    const keep = new Set<string>();
    for (const { a } of this.near.slice(0, ANIMAL_TRACKS.max)) {
      const g = gaitOf(a.kind)!;
      keep.add('a:' + a.id);
      this.walk('a:' + a.id, game, a.x, a.z, g.kind, line, frost, g, a.kind);
    }
    for (const c of combatTrackers(st, cx, cz, game.heightAt)) { keep.add(c.key); this.walk(c.key, game, c.x, c.z, c.gait.kind, line, frost, c.gait, c.sp); } // ==== COMBAT ==== COMBAT-TRACKS: mobs and bosses
    for (const k of this.walkers.keys()) if (k.startsWith('a:') && !keep.has(k)) this.walkers.delete(k);
    for (const h of st.horses) {
      if (near(h.x, h.z)) this.walk('h:' + h.id, game, h.x, h.z, 'hoof', line, frost);
      else this.walkers.delete('h:' + h.id);
    }
    // W91: age every print by its place and the weather (waves at the water's edge, rain)
    const sky = wearRate(false, st.weather);
    this.stats.rate = sky;
    let washing = 0;
    for (const pr of this.prints) {
      pr.age += dt * (pr.ground === 'wet' ? WET_AGE_K : pr.wash ? wearRate(true, st.weather) : sky); // W104: wet prints dry fast
      if (pr.wash && !printGone(pr.age)) washing++;
    }
    this.stats.washing = washing;
    // age: drop the gone ones (oldest first in ring order), recolour the rest a few times a second
    if (this.prints.length && (this.dirty || Math.floor(this.time * 4) !== Math.floor((this.time - dt) * 4))) this.write();
  }

  private write(): void {
    this.dirty = false;
    let i = 0;
    trail.animals.length = 0; // W96
    trail.dots.length = 0; // W95: the family's prints for the minimap, oldest first (ring order from the head)
    for (const pr of this.prints) {
      const age = pr.age;
      if (printGone(age)) continue;
      const [w, l] = pr.size ?? (pr.kind === 'foot' ? TRACKS.foot : pr.kind === 'hoof' ? TRACKS.hoof : [TRACKS.wheel[0], pr.len + TRACKS.wheel[1]]);
      this.q.setFromUnitVectors(this.up, this.n.set(pr.nx, pr.ny, pr.nz));
      this.qy.setFromAxisAngle(this.up, pr.yaw);
      this.q.multiply(this.qy);
      const k = pr.ground === 'wet' ? WET.spread : 1; // W104
      this.m.compose(this.p.set(pr.x, pr.y + 0.025, pr.z), this.q, this.s.set(w * k, 1, l * k));
      this.mesh.setMatrixAt(i, this.m);
      // fade 1 → 0 as the print melts; tint = the dent's shade
      const fade = (1 - printShade(age)) / (1 - TRACKS.depth);
      this.fade.setX(i, pr.ground === 'wet' ? fade * WET.alphaK : fade); // W104: wet ground reads darker
      if (pr.kind !== 'slot' && pr.kind !== 'paw') trail.dots.push({ x: pr.x, z: pr.z, a: fade });
      else if (pr.sp && age <= TRACKS.holdS) trail.animals.push({ x: pr.x, z: pr.z, sp: pr.sp, yaw: pr.yaw, age });
      this.mesh.setColorAt(i, this.c.setRGB(...(pr.ground === 'wet' ? WET.tint : pr.ground === 'mud' ? MUD.tint : pr.ground === 'shore' ? TRACKS.shoreTint : TRACKS.snowTint)));
      i++;
    }
    this.mesh.count = i;
    this.stats.prints = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.fade.needsUpdate = true;
  }
}
