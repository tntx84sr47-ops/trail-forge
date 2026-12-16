/**
 * B1 stage 2 — draws the bosses of `state.combat.bosses` with the G7 boss views, shows their telegraphs and plays
 * the A3 boss voices. View only: every rule lives in shared/combat/bosses.ts.
 */
import { AmberHint } from './aim-calm';
import { QuiverBadge } from './quiver-badge'; // S-2ea8414
import { PcRangedHint } from './pc-ranged-hint'; // S-1bf19c5
import { StrawTargets, strawRenderStats, THUD_GAIN, THUD_PITCH, THUD_SOUND } from './straw-target-render'; // S-fbd6b06; S-ce732b8
import { SquireRing } from './squire-ring';
import { SquireChip } from './squire-chip';
import { helpLine } from './squire-need';
import * as THREE from 'three';
import type { GameEvent, GameState } from '../../../shared/types.ts';
import { BOSS_DEFS, type BossMode } from '../../../shared/combat/bosses.ts';
import { FAMILY_MIN_TELE, HARDCORE_MIN_TELE } from '../../../shared/combat/mobs.ts';
import { createBossView, type BossView, type BossClip } from '../mobs/boss-view';
import { Telegraphs } from '../mobs/telegraphs';
import { a3Player } from '../audio/a3-player';
import { A3_IDS, type A3SoundId } from '../audio/a3-defs';
import { playTelegraphSting } from '../audio/telegraph-stings';
import artJson from '../../../data/art-manifest/bosses.json';
import { BossStations } from './boss-stations';
import { StrikeButton } from './strike-button';
import { SlingCharge } from './sling-charge';
import { decalFor } from './tele-shape';
import { TeleAid } from './tele-aid'; // CQ4-6 a11y overlay
import { RematchLines, timeLine, LastTries } from './rematch-banner'; // CQ4-7
import { teleMul } from '../../../shared/combat/rematch-twist.ts';
import { teleAidOn, teleDanger } from './tele-aid-rules';
import { haptics } from '../feel/haptics';
import { Smoother } from './smooth';
import { registerCombatLayer } from './layers';
import { applyCombatKick, applyFeel, bindCalmMarks, bindCombatShake, combatFeel, feelEvent, feelStats } from './feel';
import { calmMarks } from './calm-marks';
import { DungeonBanner } from './dungeon-banner';
import { showCaptureHint, showJacHint } from './capture-hints';
import { TurnTip } from './turn-tip';
import { DizzyClock, bossDizzyStats, dizzyPose, shrugPose, SHRUG_SEC } from './dizzy-pose';
import { DizzyStars } from './dizzy-stars';
import { DuskTip } from './dusk-tip';
import { DodgePraise } from './dodge-praise';
import { BehaviourCues, cueOf } from './behaviour-cues';
import { PoiseChip } from './poise-chip';
import { gentle } from '../../../shared/combat/rules.ts';
import { BOSS_STYLE, Motion, applyBody, type Shape } from './motion';
import { clientSurface } from '../audio/env';
import { BossMusic } from '../audio/a3-music';
import { audioEngine } from '../audio/engine';
import { Encounters, encounterStats, pickMusic, titleLine, DizzyCalls, dizzyLine, introHint, DizzyHits, calmShare } from './boss-encounter';
import { getLocale } from '../i18n';
import { Finishes, finishLine, finishStats, type FinishBurst } from './boss-finish';
import { CalmLineQueue, mobFinishes, mobFinishStats } from './mob-finish'; // S-c95c690; S-4dcd58c
import { JacCheer } from './jac-cheer'; // S-cefbbfb
import { BossRingChip, BossTurn, bossInView, bossRingStats, ringModel, RingPulse, yawToward } from './boss-ring-chip'; // S-bc7fcfe; S-425f99b; S-53cbdc9
import { BoldZonesTip } from './bold-zones-tip'; // S-be00b74
import { AimRankTip } from './aim-rank'; // S-3f80030
import { BrokenThrowCue, brokenThrowStats, CLACK_GAIN, CLACK_PITCH, frayLine } from './broken-throw.ts'; // S-d002f2c + S-6b586dc; S-1bc7580
import { ShakeDust, dustRing, shakeDustStats } from './shake-dust'; // S-d47587d
import { findMeter, meterScale, meterBoostStats } from './meter-boost'; // S-05f4d6a
import { gfx } from '../render/quality'; // S-05f4d6a
import { TierPips } from './tier-pips'; // S-79ec6c1
import { LandMarker } from './land-marker'; // S-1c8c657
import { LairArtLayer } from './lair-art'; // LAIR-ART
import { DoorArtLayer } from './door-art'; // DUNGEON-DOORS
import { BossMarksLayer } from './boss-marks'; // BOSS-GROUND-MARKS
import { firstFightAid, FirstFightLegend, HardcoreFirstCard, firstAidStats } from './first-fight-aid'; // S-a9f217c; S-ed05fea; S-d7450bf
import { rangedRank } from '../../../shared/skills.ts'; // S-3f80030
import { shakeQueue, shotStats } from './shot-model'; // S-6d679bd
import { heavySteps, heavyStepStats, HEAVY_GAIN } from './heavy-steps'; // S-5260b51
import { markFullDraw } from './aim-full'; // S-37225f5
import { slingStats } from './sling-charge'; // S-37225f5
import { LATCH_SOUND, LATCH_GAIN, LATCH_PITCH, spanStats } from './crossbow-span'; // S-29dc472
import { t as i18nT } from '../i18n'; // S-be00b74
import { FireRing } from './fire-ring';
import { WeaponChip } from './weapon-chip';
import { kickFx, kickStats } from './kick-fx'; // SURFACE-KICK
import { BreathFx } from './breath-fx'; // BEAST-BREATH
import { creatureShadows } from './creature-shadows'; // CREATURE-SHADOWS
import { eyeshineLayer } from './eyeshine'; // EYESHINE
import { bossMuzzle } from '@shared/combat/beast-breath.ts';
import type { KickKind } from '@shared/combat/surface-kick.ts';
import { setSoloBody } from '@shared/combat/companions.ts';

/** Particle kinds the boss view emits (a subset of the shared particle plan). */
type FxKind = 'dust' | 'stone' | 'star' | 'firefly' | 'smoke' | 'spark' | KickKind; // SURFACE-KICK: + water / ring / leaf / wood / snow / clod

const SOUNDS: Record<string, string[]> = Object.fromEntries((artJson as { bosses: { id: string; soundIds: string[] }[] }).bosses.map((b) => [b.id, b.soundIds]));
const isA3 = (id: string | undefined): id is A3SoundId => !!id && (A3_IDS as readonly string[]).includes(id);

const CLIP: Record<BossMode, BossClip> = {
  idle: 'idle',
  approach: 'idle',
  telegraph: 'telegraph',
  attack: 'attack',
  recover: 'idle',
  stagger: 'stagger',
  phase: 'phase_change',
  calmed: 'calmed',
  defeated: 'defeated',
};

export class BossRender {
  private readonly views = new Map<string, BossView>();
  private readonly tele: Telegraphs;
  private readonly aid: TeleAid;
  private readonly rematch = new RematchLines();
  private timeQ: string | null = null;
  private introQ: string | null = null; // S-317cbf1
  private readonly lastTries = new LastTries(); // S-8b2a252
  /** B1 C3: eases server poses (10 cm / 0.1 rad, a few per second) into smooth motion. */
  private readonly smooth = new Smoother();
  /** OD-2b: body motion (heavy gait while approaching, rear-back, lunge, wobble, phase rear-up, settle / fall). */
  readonly motion = new Motion();
  private readonly box = new THREE.Box3();
  private readonly boxSize = new THREE.Vector3();
  private readonly root = new THREE.Group();
  private readonly heightAt: (x: number, z: number) => number;
  readonly stations: BossStations;
  /** Hardcore melee button (covers mobs too). */
  readonly strike: StrikeButton;
  /** RANGED-1 R1: hold Fire to spin the sling (main.ts binds commands + fireHeld). */
  readonly sling: SlingCharge;
  /** B1 K4: dungeon room banner (DOM). */
  readonly banner = new DungeonBanner();
  /** C-B1h: Family tip the first time a pack takes turns on the player. */
  private readonly turnTip = new TurnTip();
  private readonly duskTip = new DuskTip(); // S-ff70957
  private readonly dizzy = new DizzyClock(bossDizzyStats); // S-581f045
  private dizzyStars: DizzyStars | null = null;
  private readonly dizzyCalls = new DizzyCalls(); // S-42f44e9
  private readonly dizzyHits = new DizzyHits(); // S-13a1ddc
  private readonly shrugs = new Map<string, number>(); // S-6d679bd
  private readonly boldZones = new BoldZonesTip(); // S-be00b74
  private readonly aimRank = new AimRankTip(); // S-3f80030
  private readonly brokenThrow = new BrokenThrowCue(); // S-d002f2c + S-6b586dc
  private readonly shakeDust = new ShakeDust(); // S-d47587d
  private readonly tierPips = new TierPips(); // S-79ec6c1
  private landMarker: LandMarker | null = null; // S-1c8c657
  /** LAIR-ART: the landmark at each open-world lair (QA: __tfB1.lairArt). */
  readonly lairArt: LairArtLayer;
  readonly doorArt: DoorArtLayer; // DUNGEON-DOORS
  /** BOSS-GROUND-MARKS: scuffs / furrows / pits / craters a physical boss blow leaves (QA: __tfB1.bossMarks). */
  readonly bossMarks: BossMarksLayer;
  private readonly legend = new FirstFightLegend(); // S-ed05fea
  private readonly hcCard = new HardcoreFirstCard(); // S-d7450bf
  /** C-B1j: Family praise for stepping out of a wind-up. */
  private readonly dodge = new DodgePraise();
  private readonly jacCheer = new JacCheer(); // S-cefbbfb Jacqueline cheers on a person's first big calm
  private readonly calmLines = new CalmLineQueue(); // S-4dcd58c
  private calmClock = 0; // S-4dcd58c: the banner's own clock (frame dt), so «stale» means the same seconds the banner counts
  private readonly bossRing = new BossRingChip(); // S-bc7fcfe the fight's boss ring on the HUD
  private readonly bossTurn = new BossTurn(); // S-425f99b tap the ring = turn to the boss
  private turnAsk = false;
  private readonly ringPulse = new RingPulse(); // S-53cbdc9
  private pulseClock = 0; // S-53cbdc9
  private readonly cues = new BehaviourCues(); // CQ2/CQ3 cues (interrupt / startle / deep / break)
  private readonly poise = new PoiseChip(); // CQ3-4 hammer poise count
  /** B1 K11: name card, entrance roar and boss music by phase (existing A3 tracks through a3-music BossMusic). */
  private readonly enc = new Encounters();
  private readonly music = new BossMusic();
  private musicUid: string | null = null;
  private musicKey = '';
  /** LEAD P0-1: finish banner, bursts and the sink-away before the shared removal (never a pop). */
  private readonly fin = new Finishes();
  private readonly finishWait = new Map<string, string>();
  /** LEAD P0-4: reload / draw ring on the Fire orb. */
  private readonly fireRing = new FireRing();
  /** LEAD P0-3: held weapon's numbers + the first-fight controls hint. */
  private readonly weaponChip = new WeaponChip();
  private readonly amberHint = new AmberHint(); // S-3eb4dd5
  private readonly squire: SquireRing; // SQ1 the child's squire spot
  private readonly straw: StrawTargets; // S-fbd6b06 village straw targets
  private readonly quiver = new QuiverBadge(); // S-2ea8414 ammo count on the hotbar
  private readonly pcHint = new PcRangedHint(); // S-1bf19c5 how to shoot on a PC, once per tool
  readonly squireChip = new SquireChip(); // SQ3 Hand over (main.ts binds the command)

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    creatureShadows.attach(scene, heightAt); // CREATURE-SHADOWS
    eyeshineLayer.attach(scene, heightAt); // EYESHINE
    this.heightAt = heightAt;
    this.root.name = 'b1-bosses';
    scene.add(this.root);
    registerCombatLayer(this.root);
    this.tele = new Telegraphs(scene);
    this.aid = new TeleAid(scene);
    this.squire = new SquireRing(scene); // SQ1
    this.straw = new StrawTargets(scene, heightAt); // S-fbd6b06
    registerCombatLayer(this.squire.mesh);
    registerCombatLayer(this.aid.mesh);
    registerCombatLayer(this.tele.mesh);
    // B1 K3: calm marks (Family) follow the drawn creature; one shared DOM layer.
    bindCalmMarks((uid, text, boss) => calmMarks().add(uid, text, boss));
    calmMarks().track((uid) => this.views.get(uid)?.group.position ?? null);
    this.stations = new BossStations(this.root, heightAt);
    this.strike = new StrikeButton();
    this.sling = new SlingCharge(scene);
    this.landMarker = new LandMarker(scene, heightAt); // S-1c8c657
    this.lairArt = new LairArtLayer(scene, heightAt); // LAIR-ART
    this.doorArt = new DoorArtLayer(scene, heightAt); // DUNGEON-DOORS
    this.bossMarks = new BossMarksLayer(scene, heightAt); // BOSS-GROUND-MARKS
  }

  private dustFn: ((kind: FxKind, x: number, y: number, z: number, n: number, scale: number) => void) | null = null;
  /** OD-2b: boss footfall / ground-strike dust through the shared particle pool (main.ts hook). */
  bindDust(fn: (kind: FxKind, x: number, y: number, z: number, n: number, scale: number) => void): void {
    this.dustFn = fn;
    kickFx.bind(fn, this.heightAt, () => this.waterLevel()); // SURFACE-KICK: what flies depends on the ground
    creatureShadows.bindWater(() => this.waterLevel()); // CREATURE-SHADOWS
    this.doorArt.bindFx(fn); // DOOR-LIFE: torch embers and smoke
    kickStats.qa = (x, z, act = 'step', n = 9) => kickFx.kick(this.lastState ?? ({} as GameState), act, x, z, n, 1.6);
  }

  private stepFn: ((name: string, pos: { x: number; y: number; z: number }) => void) | null = null;
  private waterLevel: () => number = () => -1e9;
  /**
   * OD-2b: a boss's heavy footfall plays the existing realistic hoof sound of the surface under that foot
   * (hoof-grass / sand / mud / stone / wood / water). No new sound files (main.ts hook).
   */
  bindSteps(play: (name: string, pos: { x: number; y: number; z: number }) => void, waterLevel: () => number): void {
    this.stepFn = play;
    this.waterLevel = waterLevel;
  }

  private bodyOf: () => string | null | undefined = () => undefined;
  /** J1 audit #6: the phone's chosen player kind (null in a network room) → setSoloBody every frame (main.ts hook). */
  bindBody(fn: () => string | null | undefined): void {
    this.bodyOf = fn;
  }

  /** K5 main.ts hook: after the camera rig placed the camera, add this phone's melee camera kick (Hardcore). */
  kick(camera: { position: { x: number; y: number; z: number } }, dt: number): void {
    applyCombatKick(camera, dt);
  }

  /** B1 C4: light camera shake through the rig (main.ts hook). */
  bindShake(fn: (amp: number, dur: number) => void): void {
    bindCombatShake(fn);
  }

  handle(ev: GameEvent, state: GameState): void {
    if (ev.type === 'boss') feelEvent(ev, state); // B1 C4: hit reaction + light shake
    this.brokenThrow.handle(ev, getLocale() === 'ru', performance.now() / 1000, () => { audioEngine.play('hit-wood', state.player.position, CLACK_GAIN, 'effects', CLACK_PITCH); }, (text, sec) => this.banner.say(text, sec, 1)); // S-d002f2c + S-6b586dc
    { const fray = frayLine(ev, getLocale() === 'ru'); if (fray && ((ev as { pid?: string }).pid ?? state.activeId) === state.activeId) { brokenThrowStats.frays++; this.banner.say(fray, 4, 1); } } // S-1bc7580 the string is fraying (my own bow only)
    if (((ev.type === 'mob' || ev.type === 'boss') && ev.name === 'tire') || (ev.type === 'fx' && ev.name === 'hurt')) { if ((ev as { pid?: string }).pid === state.activeId) this.legend.hit(); } // S-c6c3fc7
    if (ev.type === 'fx' && ev.name.startsWith('dungeon:')) this.banner.show(ev.name, gentle(state)); // B1 K4
    if (ev.type === 'fx' && ev.name.startsWith('straw:hit')) this.straw.hit(ev.x, ev.y, ev.z, ev.name.slice(10)); // S-fbd6b06 the target rocks; S-391449a what hit it stays stuck
    if (ev.type === 'fx' && ev.name.startsWith('straw:hit')) { strawRenderStats.thuds++; strawRenderStats.heard += audioEngine.play(THUD_SOUND, { x: ev.x, y: ev.y, z: ev.z }, THUD_GAIN, 'effects', THUD_PITCH) ? 1 : 0; } // S-ce732b8 a soft straw thud
    if (ev.type === 'fx' && ev.name.startsWith('capture:')) showCaptureHint(ev.name, ev.x, ev.y, ev.z, this.banner); // B1 K6
    if (ev.type === 'fx' && ev.name.startsWith('jac:')) showJacHint(ev.name, this.banner); // B1 K9
    if (ev.type === 'mob' && ev.name === 'dodged') this.dodge.onDodge(ev.how, state.activeId, gentle(state), getLocale() === 'ru', (t, sec) => this.banner.say(t, sec, 1), this.banner.blocks(1)); // C-B1j
    this.cues.on(cueOf(ev as never, state.activeId), getLocale() === 'ru', (t, sec) => this.banner.say(t, sec, 1), this.banner.blocks(1));
    if (ev.type !== 'boss') return;
    if (ev.name === 'hit') this.dizzyHits.hit(ev.uid); // S-13a1ddc
    if (ev.name === 'time') { // CQ4-7: finish time vs the arena best, after the finish banner
      const tl = timeLine(ev, getLocale() === 'ru', gentle(state), typeof ev.sec === 'number' ? this.lastTries.swap(ev.boss, ev.sec) : undefined); // S-8b2a252 vs her last try
      if (tl) this.timeQ = tl;
      return;
    }
    const pos = { x: ev.x, y: this.heightAt(ev.x, ev.z) + 1.5, z: ev.z };
    const snd = SOUNDS[ev.boss] ?? [];
    const find = (part: string): A3SoundId | undefined => snd.find((s) => s.endsWith(part) && isA3(s)) as A3SoundId | undefined;
    if (ev.type === 'boss' && ev.name === 'attack') feelStats.attacks++;
    if (ev.name === 'telegraph' && ev.shape) {
      feelStats.telegraphs++;
      feelStats.lastTele = { shape: ev.shape, x: ev.x, z: ev.z, yaw: ev.yaw, radius: ev.radius ?? 3, length: ev.length ?? 6, angle: ev.angle ?? 1.2, n: feelStats.telegraphs };
      const d = decalFor({ shape: ev.shape, x: ev.x, z: ev.z, yaw: ev.yaw, radius: ev.radius ?? 3, length: ev.length ?? 6 });
      const spec = { shape: ev.shape, x: d.x, y: this.heightAt(d.x, d.z), z: d.z, yaw: ev.yaw, radius: d.radius, length: d.length, angle: ev.angle ?? 1.2, duration: ev.dur ?? 2, family: gentle(state) };
      this.tele.spawn(spec);
      this.aid.spawn(spec); // CQ4-6: drawn only while contrast / colorblind is on
      if (teleDanger(ev as never, state.player.position, { radius: 3, length: 6, angle: 1.2 })) haptics.pulse('hit'); // a11y.vibrate
      playTelegraphSting(ev.shape, pos); // G173 shape language (SFX) — always, even without boss voice
      const id = find('_telegraph');
      if (id) a3Player.play(id, { position: pos, duration: ev.dur });
      return;
    }
    const part = ev.name === 'attack' ? '_attack' : ev.name === 'stagger' ? '_stagger' : ev.name === 'phase' ? '_phase_change' : ev.name === 'calmed' ? '_calmed' : ev.name === 'defeated' ? '_victory' : ev.name === 'hit' ? '_contact' : '';
    const id = part ? find(part) : undefined;
    if (id) a3Player.play(id, { position: pos });
  }

  private readonly alive = new Set<string>();

  private readonly breath = new BreathFx(); // BEAST-BREATH
  private lastState: GameState | null = null; // SURFACE-KICK QA reads the live weather / builds
  update(state: GameState, dt: number, cam: THREE.Camera): void {
    this.lastState = state;
    setSoloBody(state, this.bodyOf()); // J1 audit #6: a child on her own character is never a target in Family / Classic
    const bosses = state.combat?.bosses ?? [];
    const alive = this.alive; // audit B: one Set reused every frame
    alive.clear();
    this.dizzyCalls.tick(dt); // S-42f44e9
    for (const uid of shakeQueue.splice(0)) { this.shrugs.set(uid, 0); shotStats.shrugs++; } // S-6d679bd
    for (const [uid, t] of this.shrugs) if (t + dt >= SHRUG_SEC) this.shrugs.delete(uid); else this.shrugs.set(uid, t + dt);
    const shook = this.shakeDust.watch(bosses); // S-d47587d
    this.breath.frame(dt); // BEAST-BREATH
    creatureShadows.frame('boss', state.timeOfDay ?? 0.5, state.weather); // CREATURE-SHADOWS
    eyeshineLayer.frame('boss', state.timeOfDay ?? 0.5, state.weather); // EYESHINE
    for (const b of bosses) {
      alive.add(b.uid);
      let v = this.views.get(b.uid);
      if (!v) {
        const nv = createBossView(b.id);
        if (!nv) continue;
        v = nv;
        this.views.set(b.uid, v);
        this.root.add(v.group);
        // OD-2b: motion amplitudes follow the boss's real height (measured once)
        v.group.updateMatrixWorld(true);
        this.box.setFromObject(v.group).getSize(this.boxSize);
        v.group.userData.motionSize = Number.isFinite(this.boxSize.y) && this.boxSize.y > 0 ? this.boxSize.y : 3;
      }
      // Squall circles in the air between attacks (b.m.air from boss-squall.ts).
      const air = typeof b.m?.air === 'number' ? b.m.air : 0;
      const lift = (v.group.userData.lift ?? 0) as number;
      v.group.userData.lift = lift + (air * 4 - lift) * Math.min(1, dt * 3);
      const sp = this.smooth.follow(b.uid, b, dt, state.tickNo); // C-B4: a new frame at the same spot = it stopped
      v.group.position.set(sp.x, sp.y + (v.group.userData.lift as number), sp.z);
      v.group.rotation.order = 'YXZ';
      v.group.rotation.y = sp.yaw;
      applyFeel(b.uid, v.group);
      const bdef = BOSS_DEFS[b.id];
      const atk = b.cur ? bdef?.attacks.find((x) => x.id === b.cur) : undefined;
      const teleDur = atk ? (gentle(state) ? Math.max(FAMILY_MIN_TELE, atk.tele * teleMul(b)) : Math.max(HARDCORE_MIN_TELE, atk.teleHC * teleMul(b))) : 0; // CQ4-7 swift twist
      const size = (bdef?.height ?? (v.group.userData.motionSize as number) ?? 3) / 3;
      // B1 K11: first meeting → RU/EN name card; the first approach after it → an entrance roar (rear-up + phase sound)
      const me = state.player.position;
      if (this.enc.meet(b, me)) {
        const line = titleLine(b.id, getLocale() === 'ru', gentle(state), b.tier ?? 0); // S-73dcffc rematch tier
        this.banner.say(line);
        if (gentle(state)) this.banner.arc(calmShare(b)); // S-5ca9817 calm ring (none while untouched)
        encounterStats.cards++;
        encounterStats.lastCard = line;
        this.introQ = introHint(b.id, getLocale() === 'ru'); // S-317cbf1: the rule line follows the card
      }
      const twl = this.banner.blocks(1) ? null : this.rematch.near(b, me, getLocale() === 'ru'); // CQ4-7: «Rematch: swift — …» once per boss, after the name card
      if (twl) this.banner.say(twl, 3, 1);
      const bodyMode = this.enc.motionMode(b, dt);
      if (this.enc.takeRoarStart(b.uid)) {
        encounterStats.roars++;
        const roar = (SOUNDS[b.id] ?? []).find((x) => x.endsWith('_phase_change') && isA3(x));
        if (roar && isA3(roar)) a3Player.play(roar, { position: { x: sp.x, y: sp.y + 1.5, z: sp.z } });
      }
      // S-581f045: a staggered boss in a gentle world is dizzy (slow circling wobble + stars), as small creatures are
      const dz = this.dizzy.tick(b.uid, b.mode === 'stagger' && bodyMode === 'stagger' && gentle(state), dt);
      this.dizzyHits.setDizzy(b.uid, dz >= 0); // S-13a1ddc
      if (this.dizzyCalls.call(b.uid, dz >= 0, this.banner.blocks(1))) { // S-42f44e9: «Tinnik: dizzy — now!»
        encounterStats.lastDizzy = dizzyLine(b.id, getLocale() === 'ru');
        encounterStats.dizzyCalls++;
        this.banner.say(encounterStats.lastDizzy, 2.4, 1);
        this.banner.arc(calmShare(b)); // S-5ca9817
      }
      const pose = this.motion.step(b.uid, 'boss', dz >= 0 ? 'idle' : bodyMode, sp.x, sp.z, sp.yaw, dt, size, (atk?.shape ?? '') as Shape, teleDur, false, BOSS_STYLE[b.id] ?? '');
      const sh = this.shrugs.get(b.uid); // S-6d679bd: shaking the shafts off
      if (sh !== undefined) { const w = shrugPose(sh); pose.roll += w.roll; pose.yawOff += w.yawOff; }
      if (dz >= 0) {
        const w = dizzyPose(dz, size);
        pose.roll += w.roll * 0.7; // a big body sways less
        pose.lean += w.lean * 0.7;
        pose.yawOff += w.yawOff;
        pose.dy += w.dy;
      }
      if (shook.includes(b.uid) && this.dustFn && air < 0.3) { // S-d47587d: a dust ring at the feet as it shakes into a new phase
        for (const q of dustRing(sp.x, sp.z, size * 3)) { kickFx.kick(state, 'shake', q.x, q.z, 4, Math.min(2.8, 1.1 + size * 0.5), b.id); shakeDustStats.puffs++; } // SURFACE-KICK: the ground decides // size: height / 3
        shakeDustStats.rings++; shakeDustStats.last = b.uid;
      }
      if (pose.dust > 0 && this.dustFn && air < 0.3) {
        // OD-2b: dust where the feet or the blow meet the ground (Squall in the air raises none)
        const sn = Math.sin(sp.yaw), cs = Math.cos(sp.yaw);
        const dx = sp.x + sn * pose.dustFwd - cs * pose.dustSide, dz = sp.z + cs * pose.dustFwd + sn * pose.dustSide;
        const gy = this.heightAt(dx, dz) + 0.08;
        kickFx.kick(state, pose.dustSide !== 0 ? 'step' : 'strike', dx, dz, pose.dust, Math.min(2.8, 1.1 + size * 0.5), b.id); // SURFACE-KICK: spray in water, powder in snow, clods in mud, dust + grit when dry
        feelStats.dust++;
        if (this.stepFn && pose.dustSide !== 0) {
          // a footfall (strikes have no side offset): the hoof sound of the ground under that foot
          const wl = this.waterLevel();
          const slope = Math.max(Math.abs(this.heightAt(dx + 1, dz) - gy + 0.08), Math.abs(this.heightAt(dx, dz + 1) - gy + 0.08));
          const surf = clientSurface({ x: dx, z: dz, inWater: gy - 0.08 < wl, height: gy - 0.08, waterLevel: wl, slope, weather: state.weather ?? 'clear', builds: state.builds ?? [] });
          this.stepFn(`hoof-${surf}`, { x: dx, y: gy, z: dz });
          feelStats.steps++;
        }
      }
      if (air < 0.3) this.breath.step(state, b.uid, sp.x, sp.z, sp.yaw, bossMuzzle(size * 3), Math.min(2.4, 0.8 + size * 0.6), pose.speed, b.mode, dt, cam.position, v.sockets.mouth); // BEAST-BREATH: steam in the cold, a shake + drips after water
      applyBody(v.group, sp.yaw, pose);
      if (v.group.visible) creatureShadows.put('boss', b.id, v.sockets, size * 3, v.group.position.x, v.group.position.y, v.group.position.z, sp.yaw, cam.position); // CREATURE-SHADOWS
      if (v.group.visible) eyeshineLayer.put('boss', b.id, b.uid, v.sockets.eyes, v.group.position.y, sp.yaw, cam.position); // EYESHINE
      const fs = this.fin.step(b.uid, b.mode, b.t);
      if (fs.banner && (b.mode === 'calmed' || b.mode === 'defeated')) this.finishWait.set(b.uid, finishLine(b.id, getLocale() === 'ru', b.mode) + helpLine(state, b.uid, getLocale() === 'ru') + this.dizzyHits.line(b.uid, getLocale() === 'ru')); // SQ3 squire help count; S-13a1ddc hits while dizzy
      const wait = this.finishWait.get(b.uid);
      if (wait && !this.banner.blocks(2)) {
        // the finish line waits while a dungeon line is up ("cleared" carries the dungeon's name) — never replaces it
        this.finishWait.delete(b.uid);
        this.banner.say(wait, 4.5);
        if (b.mode === 'calmed') this.banner.arc(1); // S-5ca9817: a full calm ring on Calmed
        finishStats.banners++;
        finishStats.last = wait;
      }
      if (fs.burst) this.finishBurst(fs.burst, b.mode === 'calmed', sp.x, sp.z, size);
      if (fs.scale < 1) {
        finishStats.fading++;
        v.group.scale.multiplyScalar(Math.max(0.001, fs.scale));
        v.group.position.y -= (1 - fs.scale) * 0.6 * size;
      }
      v.group.visible = fs.scale > 0.01;
      v.setMode(gentle(state) ? 'family' : 'hardcore');
      v.setPhase(b.phase);
      v.setState(CLIP[b.mode] ?? 'idle');
      v.setMeter(b.barMax > 0 ? b.bar / b.barMax : 0);
      v.update(combatFeel.frozen(b.uid) ? 0 : dt, cam); // B1 K3 / K5: hit-stop (40–90 ms by weapon) on the struck creature
      (this.dizzyStars ??= new DizzyStars(this.root)).update(b.uid, v.group, dz, Math.max(1, size * 1.6), bdef?.height ?? 3, this.dizzyHits.spell(b.uid)); // S-581f045; S-a94c516 a small star per dizzy hit
      this.tierPips.update(b.uid, b.id, v.group, b.tier, cam); // S-79ec6c1 rematch tier pips in the meter ring
      { const mk = meterScale(gfx.p); const meter = findMeter(v.group.children); if (meter) { meter.scale.setScalar(mk); meterBoostStats.found++; } meterBoostStats.low = mk > 1; meterBoostStats.scale = mk; } // S-05f4d6a thicker meter ring on Low
    }
    this.dizzyStars?.keep(alive);
    this.dizzy.sweep(alive);
    this.dizzyCalls.keep(alive); // S-42f44e9
    this.dizzyHits.keep(alive); // S-13a1ddc
    this.tierPips.keep(alive); // S-79ec6c1
    this.motion.sweep();
    this.motion.tick(dt);
    this.breath.sweep(); // BEAST-BREATH
    creatureShadows.flush(); // CREATURE-SHADOWS
    eyeshineLayer.flush(); // EYESHINE
    this.enc.keep(alive);
    this.fin.keep(alive);
    for (const uid of this.finishWait.keys()) if (!alive.has(uid)) this.finishWait.delete(uid);
    // B1 K11: boss music by phase — only on a change (BossMusic.sync prepares and layers the tracks itself)
    const pick = pickMusic(bosses, state.player.position, this.musicUid);
    const key = pick ? `${pick.id}:${pick.phase}` : '';
    { const rb = pick ? bosses.find((x) => x.uid === pick.uid) : null; this.bossRing.onTap ??= () => { this.turnAsk = true; }; if (this.turnAsk && rb) { const p = state.player.position; this.bossTurn.start(state.player.yaw, yawToward(p.x, p.z, rb.x, rb.z)); bossRingStats.turns++; } this.turnAsk = false; const ty = this.bossTurn.step(dt); if (ty !== null) state.player.yaw = ty; this.bossRing.update(ringModel(rb as never, gentle(state), getLocale() === 'ru', !!state.panel || !!state.dialog), pick?.uid ?? ''); } // S-bc7fcfe
    { const rb = pick ? bosses.find((x) => x.uid === pick.uid) : null; this.pulseClock += dt; const inView = !rb || bossInView(state.player.position, state.player.yaw, rb); bossRingStats.inView = inView; if (this.ringPulse.tick(bossRingStats.shown, inView, () => this.bossRing.tapped(), this.pulseClock)) this.bossRing.pulse(); } // S-53cbdc9 teach the tap
    // BossMusic remembers the boss/phase even when nothing could play: wait until audio is unlocked (first tap)
    const audible = audioEngine.ctx?.state === 'running';
    if (key !== this.musicKey && (audible || !pick)) {
      this.musicKey = key;
      this.musicUid = pick?.uid ?? null;
      if (pick) void this.music.sync(pick.id, pick.phase, state.seed);
      else this.music.stop();
      encounterStats.music = key;
      encounterStats.musicChanges++;
    }
    this.smooth.keep(alive);
    for (const [uid, v] of this.views) {
      if (alive.has(uid)) continue;
      v.dispose();
      this.views.delete(uid);
    }
    this.stations.update(state, dt);
    this.banner.update(dt);
    if (this.timeQ && !this.banner.blocks(1)) { this.banner.say(this.timeQ, 3.2, 1); this.timeQ = null; } // CQ4-7
    if (this.introQ && !this.banner.blocks(1)) { this.banner.say(this.introQ, 6, 1); encounterStats.intros++; encounterStats.lastIntro = this.introQ; this.introQ = null; } // S-317cbf1
    this.strike.update(state, dt);
    this.fireRing.update(state, slingStats); // S-a6f7513 the sling spin power on the Fire orb
    if (this.fireRing.span.takeReady()) { spanStats.clicks++; spanStats.heard += audioEngine.play(LATCH_SOUND, state.player.position, LATCH_GAIN, 'effects', LATCH_PITCH) ? 1 : 0; } // S-29dc472 the crossbow latch click
    this.sling.update(state, cam, dt);
    this.lairArt.update(state, cam); // LAIR-ART
    this.doorArt.update(state, cam); // DUNGEON-DOORS
    this.bossMarks.update(state, dt, cam); // BOSS-GROUND-MARKS
    this.landMarker?.update(state, dt, slingStats); // S-1c8c657 where the sling stone / arrow lands; S-b3df4bc white in the perfect window
    markFullDraw(slingStats, state); // S-37225f5 / S-f72b4e2 (blowpipe / net reloaded): the aim arc brightens when the throw is ready
    this.weaponChip.update(state, (text, sec) => this.banner.say(text, sec, 0), this.banner.blocks(1));
    this.amberHint.update(state, getLocale() === 'ru', (t, sec) => this.banner.say(t, sec, 1), this.banner.blocks(0)); // S-3eb4dd5; S-1f4a94a waits for the controls card too
    this.straw.update(state, dt); // S-fbd6b06
    this.quiver.update(state); // S-2ea8414
    { const kbm = typeof document !== 'undefined' && document.documentElement.dataset.input === 'kbm'; const l = kbm ? this.pcHint.next(state, true, getLocale() === 'ru') : (this.pcHint.next(state, false, false), null); if (l) this.banner.say(l, 7, 1); } // S-1bf19c5
    this.squire.update(state, dt, this.heightAt, getLocale() === 'ru', (t, sec) => this.banner.say(t, sec, 1), this.banner.blocks(1)); // SQ1
    this.squireChip.update(state); // SQ3
    this.poise.update(state, getLocale() === 'ru');
    this.cues.frame(state, getLocale() === 'ru', (t, sec) => this.banner.say(t, sec, 1), this.banner.blocks(1));
    this.dodge.tick(dt);
    this.cues.tick(dt);
    this.turnTip.tick(state.combat?.mobs ?? [], state.activeId, gentle(state), getLocale() === 'ru', dt, (text, sec) => this.banner.say(text, sec, 1), this.banner.blocks(1));
    this.duskTip.tick(state, getLocale() === 'ru', (text, sec) => this.banner.say(text, sec, 1), this.banner.blocks(1)); // S-ff70957
    this.boldZones.tick(state, feelStats.telegraphs, getLocale() === 'ru', i18nT, (text, sec) => this.banner.say(text, sec, 1), this.banner.blocks(1) || firstFightAid.on); // S-be00b74; S-a9f217c waits for the end of the first fight
    this.hcCard.tick(firstAidStats, getLocale() === 'ru', (text, sec) => this.banner.say(text, sec, 1), this.banner.blocks(1)); // S-d7450bf first Hardcore fight
    this.legend.tick(firstFightAid.on, feelStats.telegraphs, getLocale() === 'ru', (text, sec) => this.banner.say(text, sec, 1), this.banner.blocks(1)); // S-ed05fea what the white line means
    this.aimRank.tick(state, rangedRank(state, state.activeId, 'sling'), getLocale() === 'ru', (text, sec) => this.banner.say(text, sec, 1), this.banner.blocks(1)); // S-3f80030
    for (const f of heavySteps.drain()) { // S-5260b51: big beasts' footfalls, the boss hoof hook at half volume
      const gy = this.heightAt(f.x, f.z);
      const wl = this.waterLevel();
      const slope = Math.max(Math.abs(this.heightAt(f.x + 1, f.z) - gy), Math.abs(this.heightAt(f.x, f.z + 1) - gy));
      const surf = clientSurface({ x: f.x, z: f.z, inWater: gy < wl, height: gy, waterLevel: wl, slope, weather: state.weather ?? 'clear', builds: state.builds ?? [] });
      if (audioEngine.play(`hoof-${surf}` as Parameters<typeof audioEngine.play>[0], { x: f.x, y: gy, z: f.z }, HEAVY_GAIN)) heavyStepStats.played++;
    }
    const mf = mobFinishes.drain(); // S-c95c690: big mobs calmed in a gentle world
    this.calmClock += dt; const nowS = this.calmClock; for (const l of mf.lines) this.calmLines.push(l, nowS); // S-4dcd58c a busy banner = wait, not drop
    { const l = this.calmLines.take(nowS, this.banner.blocks(1)); if (l) { this.banner.say(l, 3.2, 1); this.banner.arc(1); mobFinishStats.banners++; mobFinishStats.last = l; this.jacCheer.onCalmed(state); } } // S-a43e2ca: the full calm ring on a big mob's Calmed line too (gentle worlds only make these lines)
    for (const b of mf.bursts) { this.finishBurst(b.stage, true, b.x, b.z, b.size); mobFinishStats.bursts++; }
    { const jc = this.jacCheer.tick(state, dt, getLocale() === 'ru', this.banner.blocks(1)); if (jc) this.banner.say(jc, 3.2, 1); } // S-cefbbfb
    this.tele.update(dt);
    this.aid.update(dt, teleAidOn(state.a11y) || firstFightAid.tick(state, dt)); // S-a9f217c: bold in the first fight
  }

  /** LEAD P0-1: calmed → stars and fireflies; defeated → dust and smoke (the shared particle pool). */
  private finishBurst(stage: FinishBurst, calm: boolean, x: number, z: number, size: number): void {
    if (!this.dustFn) return;
    finishStats.bursts++;
    const y = this.heightAt(x, z) + 0.1;
    const k = Math.min(2.8, 1 + size * 0.5);
    const n = stage === 'end' ? 14 : 26;
    if (calm) {
      this.dustFn('star', x, y + 1.2 * size, z, n, k);
      this.dustFn('firefly', x, y + 0.6 * size, z, Math.ceil(n / 2), k);
    } else {
      this.dustFn('dust', x, y, z, n, k * 1.3);
      this.dustFn('smoke', x, y + 0.5 * size, z, Math.ceil(n / 2), k);
      if (stage === 'start') this.dustFn('stone', x, y, z, 8, 1.2);
    }
  }

  get count(): number {
    return this.views.size;
  }

  dispose(): void {
    this.music.stop();
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    this.stations.dispose();
    this.banner.dispose();
    this.strike.dispose();
    this.fireRing.dispose();
    this.sling.dispose();
    this.landMarker?.dispose(); // S-1c8c657
    this.weaponChip.dispose();
    this.poise.dispose();
    this.tele.dispose();
    this.aid.dispose();
    this.root.removeFromParent();
  }
}
