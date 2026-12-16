/**
 * B1 stage 1 — draws the mobs of `state.combat` with the G5/G7 creature views, shows attack telegraphs on the
 * ground and plays the A3 voices. View only: every rule lives in shared/combat/mobs.ts.
 */
import * as THREE from 'three';
import type { GameEvent, GameState } from '../../../shared/types.ts';
import { MOB_DEFS, lightAt, lightSources, teleSeconds, type MobMode } from '../../../shared/combat/mobs.ts';
import { createCreatureView, type CreatureView } from '../mobs/creature-view';
import { Telegraphs } from '../mobs/telegraphs';
import { a3Player } from '../audio/a3-player';
import { A3_IDS, type A3SoundId } from '../audio/a3-defs';
import { playTelegraphSting } from '../audio/telegraph-stings';
import { audioEngine } from '../audio/engine';
import type { Clip } from '../mobs/recipes';
import artJson from '../../../data/art-manifest/mobs.json';
import { decalFor } from './tele-shape';
import { TeleAid } from './tele-aid'; // CQ4-6 a11y overlay
import { teleAidOn, teleDanger } from './tele-aid-rules';
import { haptics } from '../feel/haptics';
import { Smoother } from './smooth';
import { registerCombatLayer } from './layers';
import { applyFeel, bindCalmMarks, combatFeel, feelEvent, feelStats } from './feel';
import { calmMarks } from './calm-marks';
import { FieldRender } from './field-render';
import { ShotRender } from './shot-render';
import { shotStats } from './shot-model';
import { DizzyClock, dizzyPose } from './dizzy-pose';
import { DizzyStars } from './dizzy-stars';
import { WaitVoices, WAIT_GAIN } from './wait-voice';
import { Glances } from './glance';
import { gentle } from '../../../shared/combat/rules.ts';
import { mobFinishes, BIG_CALM } from './mob-finish'; // S-c95c690
import { DizzyHits } from './boss-encounter'; // S-c194c36
import { heavySteps } from './heavy-steps'; // S-5260b51
import { firstFightAid } from './first-fight-aid'; // S-a9f217c
import { getLocale } from '../i18n';
import { FLOATERS, MOB_STYLE, Motion, applyBody, type Shape } from './motion';
import { kickFx, kickStats } from './kick-fx'; // SURFACE-KICK
import { BreathFx } from './breath-fx'; // BEAST-BREATH
import { creatureShadows } from './creature-shadows'; // CREATURE-SHADOWS
import { eyeshineLayer } from './eyeshine'; // EYESHINE
import { nightLife } from './night-life'; // NIGHT-LIFE
import { duskBats } from './dusk-bats'; // DUSK-BATS
import { muzzleOf } from '@shared/combat/beast-breath.ts';
import { KickBudget, RUN_KICK, runKickOf } from '@shared/combat/surface-kick.ts';
/** S-eb13f78: quiet — a light shaft on grass, not a footstep. */
const THUD_GAIN = 0.45;

const SOUNDS: Record<string, string[]> = Object.fromEntries(
  (artJson as { mobs: { id: string; soundIds: string[] }[] }).mobs.map((m) => [m.id, m.soundIds]),
);
const isA3 = (id: string | undefined): id is A3SoundId => !!id && (A3_IDS as readonly string[]).includes(id);

const CLIP: Record<MobMode, Clip> = {
  idle: 'idle',
  notice: 'idle',
  approach: 'run',
  telegraph: 'telegraph',
  attack: 'attack',
  recover: 'idle',
  flee: 'flee',
  stagger: 'stagger',
  calmed: 'calmed',
  dissolve: 'dissolve',
  sleep: 'sleep',
};

export class MobRender {
  private thudCd = 0; // S-eb13f78
  readonly dizzy = new DizzyClock(); // S-a135b8e
  private dizzyStars: DizzyStars | null = null;
  /** S-c194c36: hits on a dizzy big creature — a small gold star each, as on a boss (S-a94c516). */
  private readonly dizzyHits = new DizzyHits();
  private readonly views = new Map<string, CreatureView>();
  private readonly tele: Telegraphs;
  private readonly aid: TeleAid;
  /** B1 C3: eases server poses (10 cm / 0.1 rad, a few per second) into smooth motion. */
  private readonly smooth = new Smoother();
  /** OD-2b: body motion (leg clip by real speed, lean, bank, hop, rear-back, lunge, wobble, settle). */
  readonly motion = new Motion();
  private readonly breath = new BreathFx(); // BEAST-BREATH
  private readonly kicks = new KickBudget(); // SURFACE-KICK: at most RUN_KICK.perS running kicks a second
  private readonly root = new THREE.Group();
  private lightT = 0;
  private readonly heightAt: (x: number, z: number) => number;
  readonly field: FieldRender;
  /** C-B2a: shots in flight and shafts stuck in trees / the ground. */
  readonly shots: ShotRender;
  /** C-B1f: soft sounds of creatures waiting their turn. */
  private readonly waitVoices = new WaitVoices();
  /** C-B1g: waiting creatures glance at the pack-mate that is biting. */
  private readonly glances = new Glances();

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    creatureShadows.attach(scene, heightAt); // CREATURE-SHADOWS
    eyeshineLayer.attach(scene, heightAt); // EYESHINE
    duskBats.attach(scene); // DUSK-BATS
    this.heightAt = heightAt;
    this.root.name = 'b1-mobs';
    scene.add(this.root);
    registerCombatLayer(this.root);
    this.tele = new Telegraphs(scene);
    this.aid = new TeleAid(scene);
    registerCombatLayer(this.aid.mesh);
    registerCombatLayer(this.tele.mesh);
    // B1 K3: calm marks (Family) follow the drawn creature; one shared DOM layer.
    bindCalmMarks((uid, text, boss) => calmMarks().add(uid, text, boss));
    calmMarks().track((uid) => this.views.get(uid)?.group.position ?? null);
    this.field = new FieldRender(this.root, heightAt);
    this.shots = new ShotRender(this.root, heightAt);
  }

  /** Game events: telegraph decals and voices. */
  handle(ev: GameEvent, state: GameState): void {
    if (ev.type === 'mob' || (ev.type === 'fx' && ev.name === 'hurt')) feelEvent(ev, state); // B1 C4: hit reaction + light shake
    this.shots.handle(ev);
    if (ev.type !== 'mob') return;
    if (ev.name === 'hit') this.dizzyHits.hit(ev.uid); // S-c194c36
    const pos = { x: ev.x, y: this.heightAt(ev.x, ev.z) + 0.8, z: ev.z };
    const snd = SOUNDS[ev.mob] ?? [];
    if (ev.name === 'telegraph' && ev.shape) {
      feelStats.telegraphs++;
      const d = decalFor({ shape: ev.shape, x: ev.x, z: ev.z, yaw: ev.yaw, radius: ev.radius ?? 1.5, length: ev.length ?? 2 });
      const spec = {
        shape: ev.shape,
        x: d.x,
        y: this.heightAt(d.x, d.z),
        z: d.z,
        yaw: ev.yaw,
        radius: d.radius,
        length: d.length,
        angle: ev.angle ?? 1,
        duration: ev.dur ?? 1.2,
        family: gentle(state),
      };
      this.tele.spawn(spec);
      this.aid.spawn(spec); // CQ4-6: drawn only while contrast / colorblind is on
      if (teleDanger(ev as never, state.player.position, { radius: 1.5, length: 2, angle: 1 })) haptics.pulse('hit'); // a11y.vibrate
      playTelegraphSting(ev.shape, pos); // G173 shape language (SFX)
      a3Player.play('attack_telegraph' as A3SoundId, { position: pos, duration: ev.dur });
    } else if (ev.name === 'notice' || ev.name === 'attack') {
      const id = ev.name === 'notice' ? snd[0] : snd[snd.length > 1 ? 1 : 0];
      if (isA3(id)) a3Player.play(id, { position: pos });
    } else if (ev.name === 'dissolve') {
      const id = snd.find((s) => s.includes('dissolve')) ?? snd[snd.length - 1];
      if (isA3(id)) a3Player.play(id, { position: pos });
    }
  }

  /** Every frame: create, move and retire views to match the world. */
  private readonly alive = new Set<string>();

  update(state: GameState, dt: number, cam: THREE.Camera): void {
    const mobs = state.combat?.mobs ?? [];
    const alive = this.alive; // audit B: one Set reused every frame
    alive.clear();
    this.lightT -= dt;
    const sources = this.lightT <= 0 ? lightSources(state) : null;
    if (sources) this.lightT = 0.25;
    this.glances.tick(mobs, dt);
    mobFinishes.frame(dt); // S-c95c690
    heavySteps.frame(dt); // S-5260b51
    this.kicks.tick(dt); // SURFACE-KICK
    this.breath.frame(dt); // BEAST-BREATH
    creatureShadows.frame('mob', state.timeOfDay ?? 0.5, state.weather); // CREATURE-SHADOWS
    eyeshineLayer.frame('mob', state.timeOfDay ?? 0.5, state.weather, cam, state.player.position); // EYESHINE + NIGHT-EYES spiders
    for (const m of mobs) {
      alive.add(m.uid);
      let v = this.views.get(m.uid);
      if (!v) {
        const nv = createCreatureView(m.id);
        if (!nv) continue;
        v = nv;
        this.views.set(m.uid, v);
        this.root.add(v.group);
      }
      const sp = this.smooth.follow(m.uid, m, dt, state.tickNo); // C-B4: a new frame at the same spot = it stopped
      v.group.position.set(sp.x, sp.y, sp.z);
      v.group.rotation.order = 'YXZ';
      v.group.rotation.y = sp.yaw;
      applyFeel(m.uid, v.group);
      const def = MOB_DEFS[m.id];
      // S-a135b8e: in a gentle world a staggered creature is dizzy (slow circling wobble + stars), not shaken
      const dz = this.dizzy.tick(m.uid, m.mode === 'stagger' && gentle(state), dt);
      const body = this.motion.step(m.uid, 'mob', dz >= 0 ? 'idle' : m.mode, sp.x, sp.z, sp.yaw, dt, 1, (def?.attack.shape ?? '') as Shape, def ? (m.tl ?? teleSeconds(state, def)) : 0, FLOATERS.has(m.id), MOB_STYLE[m.id] ?? '', !!m.wt);
      body.yawOff += this.glances.get(m.uid);
      if (body.foot) heavySteps.foot(m.id, sp.x, sp.z, state.player.position); // S-5260b51 big beasts are heard walking
      if (body.foot && body.speed >= RUN_KICK.minSpeed && kickFx.on && Math.hypot(sp.x - cam.position.x, sp.z - cam.position.z) < RUN_KICK.range && this.kicks.take()) {
        const rk = runKickOf(m.id); // SURFACE-KICK: a running creature kicks up its ground just behind the paws
        kickFx.kick(state, 'run', sp.x - Math.sin(sp.yaw) * 0.35, sp.z - Math.cos(sp.yaw) * 0.35, rk.n, rk.scale, m.id);
      } else if (body.foot && body.speed >= RUN_KICK.minSpeed && kickFx.on) kickStats.dropped++;
      if (!FLOATERS.has(m.id)) { const mz = muzzleOf(m.id); this.breath.step(state, m.uid, sp.x, sp.z, sp.yaw, mz, mz ? Math.min(1.8, Math.max(0.6, mz.up / 0.6)) : 0.8, body.speed, m.mode, dt, cam.position, v.sockets.mouth); } // BEAST-BREATH
      if (dz >= 0) {
        const w = dizzyPose(dz);
        body.roll += w.roll;
        body.lean += w.lean;
        body.yawOff += w.yawOff;
        body.dy += w.dy;
      }
      applyBody(v.group, sp.yaw, body);
      // S-c95c690: a big creature calmed in a gentle world sinks away in stars before it leaves (never a pop)
      const fsc = mobFinishes.step(m, gentle(state), getLocale() === 'ru', sp.x, sp.z, dt);
      if (fsc < 1) {
        v.group.scale.multiplyScalar(Math.max(0.001, fsc));
        v.group.position.y -= (1 - fsc) * 0.5;
      }
      v.group.visible = fsc > 0.01;
      if (v.group.visible) creatureShadows.put('mob', m.id, v.sockets, 1, v.group.position.x, v.group.position.y, v.group.position.z, sp.yaw, cam.position); // CREATURE-SHADOWS
      if (v.group.visible) eyeshineLayer.put('mob', m.id, m.uid, v.sockets.eyes, v.group.position.y, sp.yaw, cam.position); // EYESHINE
      v.setState(body.clip ?? CLIP[m.mode] ?? 'idle', { speed: body.clip ? body.clipSpeed : 1 });
      v.setMode(gentle(state) ? 'family' : 'hardcore');
      if (sources) v.setLight(lightAt(state, m.x, m.z, sources));
      v.update(combatFeel.frozen(m.uid) ? 0 : dt, cam); // B1 K3 / K5: hit-stop (40–90 ms by weapon) on the struck creature
      this.dizzyHits.setDizzy(m.uid, dz >= 0 && !!BIG_CALM[m.id]); // S-c194c36 big creatures only
      (this.dizzyStars ??= new DizzyStars(this.root)).update(m.uid, v.group, dz, 1, undefined, this.dizzyHits.spell(m.uid)); // S-a135b8e; S-c194c36 a star per hit
    }
    this.dizzyStars?.keep(alive);
    mobFinishes.keep(alive); // S-c95c690
    this.dizzyHits.keep(alive); // S-c194c36
    this.dizzy.sweep(alive);
    this.motion.sweep();
    this.motion.tick(dt);
    this.breath.sweep(); // BEAST-BREATH
    creatureShadows.flush(); // CREATURE-SHADOWS
    nightLife.frame(state, cam, dt, this.heightAt); // NIGHT-LIFE: moths, frog eyes, quiet camp
    eyeshineLayer.flush(); // EYESHINE
    combatFeel.tick(dt);
    calmMarks().update(dt, cam);
    this.smooth.keep(alive);
    for (const [uid, v] of this.views) {
      if (alive.has(uid)) continue;
      v.dispose();
      this.views.delete(uid);
    }
    this.field.update(state, dt);
    this.shots.update(state, dt, (uid) => {
      const g = this.views.get(uid)?.group;
      return g ? { x: g.position.x, y: g.position.y, z: g.position.z, yaw: g.rotation.y } : null;
    });
    // S-eb13f78: a shaft falling off a body lands with the existing small step thud (one per frame, quiet)
    this.thudCd = Math.max(0, this.thudCd - dt);
    const drop = this.shots.model.drops[0];
    if (drop && this.thudCd === 0) {
      this.thudCd = 0.12;
      audioEngine.play('step-grass', drop, THUD_GAIN);
      shotStats.thuds++;
    }
    for (const c of this.waitVoices.tick(mobs, dt, gentle(state))) {
      if (isA3(c.id)) a3Player.play(c.id, { position: { x: c.x, y: this.heightAt(c.x, c.z) + 0.6, z: c.z }, gain: WAIT_GAIN });
    }
    this.tele.update(dt);
    this.aid.update(dt, teleAidOn(state.a11y) || firstFightAid.on); // S-a9f217c: bold in the first fight
  }

  get count(): number {
    return this.views.size;
  }

  dispose(): void {
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    this.field.dispose();
    this.shots.dispose();
    this.dizzyStars?.dispose();
    this.tele.dispose();
    this.aid.dispose();
    this.root.removeFromParent();
  }
}
