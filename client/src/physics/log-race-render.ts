/**
 * WORLD W41 (S-fbf81c2): kids «race the log» (shared/world/log-race.ts). A bright flag on the bank downstream of a
 * floating log, and a calm chip: "Race the log to the flag! 24 m". Reaching it first → "You beat the log!"; the log
 * first → "The log got there first — try again!". Child / toddler profiles only (the caller decides). Text, no sound.
 * W45: a log lying at the river's edge next to the child: "Push the log into the river — then race it!".
 * W61 (S-2af7c87): the win chip counts the logs beaten on this device («Обогнано брёвен: 3»), kept in localStorage.
 * W62: every 10th log a wooden-medal chip (S-cd95697); the toddler profile sees only «Ура!» (S-f57b40b).
 * W63 (S-998bf82): the toddler's run chip has no metres either: «Беги к флажку!».
 * W65 (S-e5410d5): standing on the diving stone by the swimming hole: «🏊 Прыгай в воду! / Jump in!».
 * W69 (S-797429b): a walk that ends at the «Go swimming» target turns the child to face along the stone to the water.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { createHeightContext, type HeightContext } from '../../../shared/terrain.ts';
import { LogRacer, medalWin, wonLine, type LogRaceView } from '../../../shared/world/log-race.ts';
import { RiverWoodNotice } from '../../../shared/world/river-wood-notice.ts';
import { divingStone, faceWaterYaw, onDivingStone } from '../../../shared/world/diving-stone.ts'; // W65, W69
import { bridgeDeckAt, riverFlow, waterAt } from '../../../shared/world/water.ts';
import { getLocale } from '../i18n';

let w2cache: { key: string; ctx: HeightContext } | null = null;

/** W61: logs beaten on this device (all worlds) — a cheer number only, never a reward. */
const WINS_KEY = 'tf.logRaceWins.v1';
function readWins(): number {
  try {
    const n = Number(globalThis.localStorage?.getItem(WINS_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}
function saveWins(n: number): void {
  try {
    globalThis.localStorage?.setItem(WINS_KEY, String(n));
  } catch {
    /* private mode: the count lives for this session only */
  }
}

export class LogRaceRender {
  readonly racer = new LogRacer();
  private readonly flag = new THREE.Group();
  private readonly cloth: THREE.Mesh;
  private readonly chip: HTMLDivElement;
  /** W49 (S-69068fc): «The river brought wood!» when a washed-up log lands near the child. */
  readonly riverWood = new RiverWoodNotice();
  private readonly woodChip: HTMLDivElement;
  /** W69: was a tap-to-walk running last frame (its end turns the child to the water at the stone). */
  private walking = false;
  /** W65: «Jump in!» while a kid stands on the diving stone. */
  private readonly diveChip: HTMLDivElement;
  private t = 0;
  private last: LogRaceView = { phase: 'none' };
  /** W61: logs beaten on this device (localStorage), shown in the win chip. */
  wins = readWins();
  private readonly heightAt: (x: number, z: number) => number;

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 8), new THREE.MeshLambertMaterial({ color: 0x8a5a2b }));
    pole.position.y = 1.3;
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 2.55, 0, 0, 1.75, 0, 1.1, 2.15, 0]), 3));
    shape.computeVertexNormals();
    this.cloth = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0xffd21f, side: THREE.DoubleSide }));
    this.flag.add(pole, this.cloth);
    this.flag.name = 'log-race-flag';
    this.flag.visible = false;
    scene.add(this.flag);
    this.chip = document.createElement('div');
    this.chip.id = 'tf-log-race';
    this.chip.hidden = true;
    Object.assign(this.chip.style, {
      position: 'fixed',
      left: '50%',
      top: '34%',
      transform: 'translateX(-50%)',
      zIndex: '29',
      pointerEvents: 'none',
      padding: '8px 16px',
      borderRadius: '14px',
      background: 'rgba(32,110,170,.9)',
      border: '3px solid #e3f4ff',
      color: '#fff',
      font: '800 18px system-ui',
      textShadow: '0 1px 2px rgba(0,0,0,.45)',
      boxShadow: '0 3px 10px rgba(0,0,0,.35)',
      whiteSpace: 'nowrap',
    } satisfies Partial<CSSStyleDeclaration>);
    document.body.append(this.chip);
    this.woodChip = this.chip.cloneNode() as HTMLDivElement;
    this.woodChip.id = 'tf-river-wood';
    Object.assign(this.woodChip.style, { top: '22%', background: 'rgba(40,150,70,.92)', border: '3px solid #fff3c4' });
    document.body.append(this.woodChip);
    this.diveChip = this.chip.cloneNode() as HTMLDivElement;
    this.diveChip.id = 'tf-dive';
    Object.assign(this.diveChip.style, { top: '28%', background: 'rgba(40,120,190,.92)', border: '3px solid #e3f4ff' });
    document.body.append(this.diveChip);
  }

  /** QA / e2e: a mid-river spot (away from the lake and bridges, deep enough for a log to float), or null in v1. */
  qaRiverSpot(state: GameState): { x: number; z: number; y: number; ux: number; uz: number; half: number; bank: number } | null {
    if (state.worldV !== 2) return null;
    const c = createHeightContext(state.seed, state.mapId, 2);
    for (const r of c.world2!.rivers) {
      const sp = r.pts.slice(5, -12).find((p) => Math.hypot(p.x - c.lake.x, p.z - c.lake.z) > c.lakeRadius + 60 && !bridgeDeckAt(c, p.x, p.z) && waterAt(c, p.x, p.z, 1.3).depth > 0.6);
      if (!sp) continue;
      const f = riverFlow(r, sp.x, sp.z);
      // W45: the first dry ground to the right of the flow (the bank a log can lie on)
      let bank = 0;
      while (bank < 30 && waterAt(c, sp.x + f.uz * bank, sp.z - f.ux * bank, 1.3).kind !== 'dry') bank += 0.25;
      return { x: sp.x, z: sp.z, y: sp.surface, ux: f.ux, uz: f.uz, half: r.width / 2, bank };
    }
    return null;
  }

  /** The current race view (e2e / QA). */
  get view(): LogRaceView {
    return this.last;
  }

  update(state: GameState, dt: number, on: boolean, toddler = false): void {
    this.t += dt;
    let w;
    if (on && state.worldV === 2 && state.logs?.length) {
      const key = `${state.seed}|${state.mapId}`;
      if (w2cache?.key !== key) w2cache = { key, ctx: createHeightContext(state.seed, state.mapId, 2) };
      w = w2cache.ctx.world2;
    }
    const me = state.player.position;
    // W65 (S-e5410d5): on the diving stone — say what it is for (kids only, world v2)
    let dive = false;
    if (on && state.worldV === 2) {
      const key = `${state.seed}|${state.mapId}`;
      if (w2cache?.key !== key) w2cache = { key, ctx: createHeightContext(state.seed, state.mapId, 2) };
      dive = !state.player.swimming && onDivingStone(divingStone(w2cache.ctx.world2), me.x, me.z);
      // W69: the «Go swimming» walk just ended at the stone — face the water (the camera follows the yaw)
      if (this.walking && !state.walkTarget) {
        const yaw = faceWaterYaw(w2cache.ctx.world2, me.x, me.z);
        if (yaw != null) state.player.yaw = yaw;
      }
    }
    this.walking = !!state.walkTarget;
    if (dive) this.diveChip.textContent = getLocale() === 'ru' ? '🏊 Прыгай в воду!' : '🏊 Jump in!';
    this.diveChip.hidden = !dive;
    // W49: wood washed up near the child — said once, for a few seconds
    const wood = on ? this.riverWood.update(state.logs, state.drops, me.x, me.z, dt) : (this.riverWood.reset(), null);
    if (wood) this.woodChip.textContent = getLocale() === 'ru' ? '🪵 Река принесла дрова!' : '🪵 The river brought wood!';
    this.woodChip.hidden = !wood;
    if (wood) this.diveChip.hidden = true; // W65: one top chip at a time (the wood note is rarer)
    // a running race needs the model even after the last log is picked up (it ends as 'off')
    if (!w && on && this.racer.race && w2cache) w = w2cache.ctx.world2;
    const wonBefore = this.racer.won;
    const v = on ? this.racer.update(state.logs, w, me.x, me.z, dt) : { phase: 'none' as const };
    if (this.racer.won > wonBefore) saveWins(++this.wins); // W61
    if (!on) this.racer.race = null;
    this.last = v;
    if (v.phase === 'none') {
      this.flag.visible = false;
      this.chip.hidden = true;
      return;
    }
    const ru = getLocale() === 'ru';
    if (v.phase === 'hint') {
      // W45 (S-1eb051b): a log at the water's edge — no flag yet, just the idea
      this.flag.visible = false;
      this.chip.style.background = 'rgba(120,90,60,.9)';
      this.chip.style.border = '3px solid #e3f4ff';
      this.chip.dataset.medal = '';
      this.chip.textContent = ru ? '🪵 Толкни бревно в реку — и обгони его!' : '🪵 Push the log into the river — then race it!';
      this.chip.hidden = false;
      return;
    }
    this.flag.visible = true;
    this.flag.position.set(v.fx, this.heightAt(v.fx, v.fz), v.fz);
    // the flag flutters a little and turns to the viewer
    this.flag.rotation.y = Math.atan2(me.x - v.fx, me.z - v.fz) + Math.PI / 2 + 0.25 * Math.sin(this.t * 3);
    this.cloth.scale.x = 1 + 0.08 * Math.sin(this.t * 7);
    const medal = v.phase === 'won' && medalWin(this.wins); // W62: a wooden medal — the chip turns wood-brown with a gold rim
    this.chip.style.border = medal ? '3px solid #ffd76a' : '3px solid #e3f4ff';
    this.chip.dataset.medal = medal ? '1' : '';
    this.chip.style.background = medal ? 'rgba(150,96,44,.95)' : v.phase === 'won' ? 'rgba(40,150,70,.92)' : v.phase === 'lost' ? 'rgba(120,90,60,.9)' : 'rgba(32,110,170,.9)';
    this.chip.textContent =
      v.phase === 'run'
        ? toddler
          ? ru
            ? '🪵 Беги к флажку!' // W63 (S-998bf82): no metres for the toddler
            : '🪵 Run to the flag!'
          : ru
            ? `🪵 Обгони бревно до флажка! ${Math.round(v.dist)} м`
            : `🪵 Race the log to the flag! ${Math.round(v.dist)} m`
        : v.phase === 'won'
          ? wonLine(this.wins, ru, toddler)
          : ru
            ? '🪵 Бревно приплыло первым — попробуй ещё!'
            : '🪵 The log got there first — try again!';
    this.chip.hidden = false;
  }
}
