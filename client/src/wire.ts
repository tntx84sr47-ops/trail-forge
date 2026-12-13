import * as THREE from 'three';
import { CUTSCENE_IDS, cutsceneForScene, kindForState, mobToast, musicFor, parseCutsceneParam, parseWeatherOverride, type MobBeat, type ToastOut } from './wire-model';
import { nameOf } from './ui/panels/text';
import { g6SfxErrors, playG6Sfx } from './g6-sfx';
import { getLocale } from './i18n';
import { audioEngine } from './audio/engine';
import type { WorldMusic } from './g6/world-music';
import { setWeather, weatherModel, type WeatherKind } from './g6/weather-model';
import type { WeatherView } from './g6/weather-view';
import { createSeasonUniforms, installSeasonCover, type SeasonMaterial } from './g6/season-material';
import type { LiteFactory } from './wire-village';
import { resolveSceneAnchor } from './g6/cutscene-anchor';
import type { Vec } from './g6/cutscene';
import { createFlowerField } from './render/flower-field.ts'; // ==== GROK ==== GFX-FLOWERS
import { createCoverField } from './render/cover-field.ts'; // ==== GROK ==== GFX-COVER

/** Everything from G5/G6/U1 that is wired into the live game. Each stage lives in its own try/catch so one
 * failing module can never take the main loop down. main.ts only calls wireWorld() once and update() per frame. */
export interface WireCtx {
  game: {
    state: {
      weather: string;
      quality: string;
      batterySaver?: boolean;
      mapId: string;
      seed?: number;
      worldV?: 1 | 2;
      story?: { lanternLit?: boolean; sites?: { lantern?: { x: number; z: number }; marta?: { x: number; z: number }; bridge?: { x: number; z: number }; shore?: { x: number; z: number } } };
      timeOfDay: number;
      activeId: string;
      player: { position: { x: number; z: number } };
      camp: { x: number; z: number };
      lake: { x: number; z: number };
      audio: { muted: boolean };
      quests?: { scenes?: string[]; flags?: Record<string, unknown> };
      villages: import('@shared/villages/types.ts').VillageState[];
    };
    heightAt(x: number, z: number): number;
    waterLevel: number;
  };
  parent: HTMLElement;
  scene: THREE.Object3D;
  ambience?: { setWorldMusic(on: boolean): void };
  camera?: THREE.PerspectiveCamera;
  drawCalls?: () => number;
}

export interface WorldWire {
  update(dt: number): void;
  /** A toast for a B1 thief/digger beat, or null; call once per drained event. */
  toastFor(ev: MobBeat): ToastOut | null;
  setWeather(kind: WeatherKind | null, intensity?: number): void;
  readonly errors: string[];
  playCutscene(id: string): Promise<void>;
  skipCutscene(): void;
  readonly cutsceneActive: boolean;
  probe(): { sfxErrors: string[]; music: { on: boolean; theme: string; part: string; intensity: number; voices: number }; village: { sounds?: number; village: string | null; shown: number; total: number; calls: number; sig: number; free: number; prev: number; at: { x: number; z: number }[] } };
  dispose(): void;
}

const MAX_SEASON_MATERIALS = 80;

export function wireWorld(ctx: WireCtx): WorldWire {
  const errors: string[] = [];
  const guard = (name: string, f: () => void) => {
    try {
      f();
    } catch (e) {
      if (errors.length < 8) errors.push(`${name}: ${String(e)}`);
    }
  };

  let override = parseWeatherOverride(location.search);
  let lastBase = '';
  let view: WeatherView | null = null;
  let loading = false;
  const season = createSeasonUniforms();
  const seen = new WeakSet<THREE.Material>();
  const undo: Array<() => void> = [];
  let seasonOn = false;
  let scanT = 0;

  const scanSeason = () => {
    let n = undo.length;
    ctx.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!(m.isMesh) || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (!mat || seen.has(mat) || n >= MAX_SEASON_MATERIALS) continue;
        seen.add(mat);
        if (!(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
        const sm = mat as unknown as SeasonMaterial;
        undo.push(installSeasonCover(sm, season, !!(mat as THREE.MeshStandardMaterial).vertexColors));
        n++;
      }
    });
  };

  const mountView = () => {
    if (view || loading) return;
    loading = true;
    void import('./g6/weather-view')
      .then((m) => {
        view = new m.WeatherView(ctx.parent, {
          // The legacy WeatherFx/sky/fog still follow game.state.weather in main.ts; do not drive them twice.
          setLegacy() {},
          setSeasonCover(snow, autumn, wet) {
            season.snow.value = snow;
            season.autumn.value = autumn;
            season.wet.value = wet;
          },
          setBoards() {},
          setEye() {},
        });
        const c = ctx.parent.querySelector<HTMLCanvasElement>('canvas:last-child');
        if (c) c.style.zIndex = '1';
      })
      .catch((e) => {
        loading = false;
        errors.push(`weather-view: ${String(e)}`);
      });
  };

  // ---- stage 2: G6 stem music (replaces the procedural pads while it plays) ----
  let music: WorldMusic | null = null;
  let musicLoading = false;
  let musicOn = false;
  let musicBusy = false;
  let musicVoices = 0;
  let musicTimer = 0;
  let musicChangedAt = -999;
  let clock = 0;
  let cur = { theme: '', part: '', intensity: 0 };
  let nearWater = false;
  /** G174: themes that failed to load recorded stems — keep procedural pads. */
  const stemFailed = new Set<string>();
  const stopMusic = () => {
    music?.stop();
    musicOn = false;
    cur = { theme: '', part: '', intensity: 0 };
    ctx.ambience?.setWorldMusic(false);
  };
  const musicStep = (dt: number) => {
    clock += dt;
    musicTimer -= dt;
    if (musicTimer > 0) return;
    musicTimer = 1;
    const c = audioEngine.ctx;
    const st = ctx.game.state;
    const bus = audioEngine.ambience;
    const blocked = !c || !bus || c.state !== 'running' || st.audio.muted || !!st.batterySaver || new URLSearchParams(location.search).has('nog6music');
    if (blocked) {
      if (musicOn) stopMusic();
      return;
    }
    if (!music) {
      if (musicLoading) return;
      musicLoading = true;
      const out = c.createGain();
      out.gain.value = 0.9;
      out.connect(bus);
      void import('./g6/world-music')
        .then((m) => {
          music = new m.WorldMusic({
            context: c,
            bus: out,
            asset: (p) => `${import.meta.env.BASE_URL ?? './'}assets/${p}`,
            reserve: (n) => (musicVoices + n <= 4 ? ((musicVoices += n), true) : false),
            release: (n) => {
              musicVoices = Math.max(0, musicVoices - n);
            },
          });
        })
        .catch((e) => {
          musicLoading = false;
          errors.push(`world-music: ${String(e)}`);
        });
      return;
    }
    const p = st.player.position;
    const h = ctx.game.heightAt(p.x, p.z);
    nearWater = h < ctx.game.waterLevel + (nearWater ? 4 : 2.5);
    const want = musicFor({
      mapId: st.mapId,
      timeOfDay: st.timeOfDay,
      weather: st.weather,
      nearWater,
      nearCamp: (st.camp.x - p.x) ** 2 + (st.camp.z - p.z) ** 2 < 14 * 14,
    });
    // G174: recorded stems failed for this theme → procedural MusicDirector stays on
    if (stemFailed.has(want.theme)) {
      if (musicOn) stopMusic();
      return;
    }
    if (musicBusy) return;
    const themeChanged = want.theme !== cur.theme;
    if (themeChanged && cur.theme && clock - musicChangedAt < 20) return;
    cur = want;
    if (themeChanged) musicChangedAt = clock;
    musicBusy = true;
    void music
      .setTheme(want.theme, want.part, want.intensity)
      .then(() => {
        if (musicVoices > 0 && !musicOn) {
          musicOn = true;
          ctx.ambience?.setWorldMusic(true);
        }
      })
      .catch((e) => {
        stemFailed.add(want.theme);
        if (musicOn) stopMusic();
        else ctx.ambience?.setWorldMusic(false);
        if (errors.length < 8) errors.push(`music: ${String(e)}`);
      })
      .finally(() => {
        musicBusy = false;
      });
  };

  // ---- stage 3: G6 cutscene player (camera taken over only while a scene plays; input is blocked, sim keeps running) ----
  const SEEN_KEY = 'tf.cutscenes.seen';
  const cutSeen = new Set<string>(
    (() => {
      try {
        return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[];
      } catch {
        return [];
      }
    })(),
  );
  let csPlaying = false;
  let csCam: { p: [number, number, number]; t: [number, number, number] } | null = null;
  let csBlock: HTMLElement | null = null;
  const stopKeys = (e: Event) => e.stopPropagation();
  const csStart = async (id: string) => {
    if (csPlaying || !ctx.camera) return;
    csPlaying = true;
    try {
      const m = await import('./g6/cutscene');
      const sceneGame = ctx.game;
      const st = sceneGame.state;
      const ax = st.player.position.x;
      const az = st.player.position.z;
      const ay = ctx.game.heightAt(ax, az);
      const authored = ['pro_arrive', 'pro_mist', 'lake_lantern_framed', 'crossroads_lantern_framed', 'ch1_marta_meet', 'ch1_night', 'ch2_lantern_bottom'].includes(id);
      let toWorld = (v: Vec): Vec => [ax + v[0], ay + v[1], az + v[2]];
      let subject: (()=>{x:number;z:number}|undefined)|undefined;
      if (authored) {
        const worldV = st.worldV ?? 1;
        const seed = st.seed, mapId = st.mapId;
        let lakeSite: { x: number; z: number } | undefined;
        let lakeForward: { x: number; z: number } | undefined;
        if (id === 'lake_lantern_framed') {
          if (mapId !== 'moontrail') return;
          const { questSites, questSitesV2 } = await import('@shared/quest-sites.ts');
          if (worldV === 2) {
            if (typeof seed !== 'number' || !Number.isFinite(seed)) return;
            const { world2Spaces } = await import('@shared/world/spaces.ts');
            const shrine = world2Spaces(seed, 'moontrail').dungeons.find(d => d.id === 'flooded_shrine');
            if (!shrine) return;
            lakeForward = { x: shrine.fx, z: shrine.fz };
            lakeSite = questSitesV2(seed, 'moontrail').find(s => s.signal === 'lantern:lake');
          } else lakeSite = questSites(1).find(s => s.signal === 'lantern:lake');
        }
        if (ctx.game !== sceneGame || sceneGame.state !== st || st.seed !== seed || st.mapId !== mapId || (st.worldV ?? 1) !== worldV) return;
        const frame = resolveSceneAnchor(id, { player: st.player.position, camp: st.camp, mapId,
          worldV, lakeSite, lakeForward, storySites: st.story?.sites, heightAt: (x, z) => sceneGame.heightAt(x, z) });
        if (!frame) return; // explicit preview is off-site; no overlay or seen flag
        toWorld = frame.toWorld;
        if (id === 'crossroads_lantern_framed' || id === 'lake_lantern_framed') {
          // The camera anchor and the story prop share the same canonical site.
          // Never direct attention to an unlit/disabled lantern or a stale world.
          subject = () => {
            if (ctx.game !== sceneGame || sceneGame.state !== st || st.seed !== seed || st.mapId !== mapId || (st.worldV ?? 1) !== worldV) return;
            const [x,,z] = frame.origin;
            if (id === 'crossroads_lantern_framed') {
              const site=st.story?.sites?.lantern;
              if (!st.story?.lanternLit || site?.x !== x || site.z !== z) return;
            } else if (!st.quests?.flags?.['unlock:lake_lantern'] || new URLSearchParams(location.search).get('lanterns') === '0') return;
            return {x,z};
          };
        }
      }
      m.bindCutscenes({
        root: document.body,
        asset: (p) => `${import.meta.env.BASE_URL ?? './'}assets/${p}`,
        language: getLocale() === 'ru' ? 'ru' : 'en',
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        snapshot: () => ({}),
        restore: () => {
          csCam = null;
        },
        toWorld,
        subject,
        camera: (p, t) => {
          const floor = ctx.game.heightAt(p[0], p[2]) + 0.8;
          csCam = { p: [p[0], Math.max(p[1], floor), p[2]], t: [t[0], t[1], t[2]] };
        },
        cue: (cue) => {
          if (cue === 'lantern' || cue === 'journal' || cue === 'heal' || cue === 'calm_victory' || cue === 'festival') void music?.playCue(cue).catch(() => {});
        },
        stopCues: () => {},
      });
      document.body.classList.add('tf-cutscene');
      csBlock = document.createElement('div');
      Object.assign(csBlock.style, { position: 'fixed', inset: '0', zIndex: '899', touchAction: 'none' });
      document.body.append(csBlock);
      for (const ev of ['keydown', 'keyup']) window.addEventListener(ev, stopKeys, true);
      if (!authored) {
        cutSeen.add(id);
        try {
          localStorage.setItem(SEEN_KEY, JSON.stringify([...cutSeen]));
        } catch {
          /* private mode */
        }
      }
      await m.playCutscene(id);
    } catch (e) {
      if (errors.length < 8) errors.push(`cutscene ${id}: ${String(e)}`);
    } finally {
      csPlaying = false;
      csCam = null;
      csBlock?.remove();
      csBlock = null;
      document.body.classList.remove('tf-cutscene');
      for (const ev of ['keydown', 'keyup']) window.removeEventListener(ev, stopKeys, true);
    }
  };
  const style = document.createElement('style');
  style.textContent = 'body.tf-cutscene #ui-root,body.tf-cutscene #hud{visibility:hidden}';
  document.head.append(style);
  const paramScene = parseCutsceneParam(location.search);
  let paramT = paramScene ? 4 : -1;
  const cutsceneStep = (dt: number) => {
    if (csCam && ctx.camera) {
      ctx.camera.position.set(csCam.p[0], csCam.p[1], csCam.p[2]);
      ctx.camera.lookAt(csCam.t[0], csCam.t[1], csCam.t[2]);
      ctx.camera.updateMatrixWorld(true);
    }
    if (csPlaying) return;
    if (paramT > 0 && (paramT -= dt) <= 0 && paramScene) {
      void csStart(paramScene);
      return;
    }
    const next = cutsceneForScene(ctx.game.state.quests?.scenes?.[0], cutSeen);
    if (next) void csStart(next);
  };

  const villageSound = (id: string, x: number, y: number, z: number, gain: number) => playG6Sfx(ctx.game.state, id, gain, { x, y, z });

  let vlStage: import('./wire-village').VillageStage | null = null;
  let vlLoading = false;
  const villageOff = new URLSearchParams(location.search).has('nog6village');
  const villageStep = (dt: number) => {
    if (villageOff) return;
    if (!vlStage) {
      if (vlLoading) return;
      vlLoading = true;
      void import('./wire-village')
        .then(async (m) => {
          const lite = await loadLiteRig();
          vlStage = m.createVillageStage({ game: ctx.game, scene: ctx.scene, drawCalls: ctx.drawCalls, sound: villageSound, lite });
        })
        .catch((e) => errors.push(`village: ${String(e)}`));
      return;
    }
    vlStage.update(dt);
  };

  /** ?litevillagers=1 uses the T31B light rig when its files are on this branch (glob is empty otherwise, baseline stays). */
  const loadLiteRig = async (): Promise<LiteFactory | undefined> => {
    if (new URLSearchParams(location.search).get('litevillagers') !== '1') return undefined;
    const mods = import.meta.glob<{ createLiteVillager: LiteFactory }>('./render/gfx/villager-lite.ts');
    const load = Object.values(mods)[0];
    if (!load) {
      errors.push('village: ?litevillagers=1 but villager-lite.ts is not on this branch, using the baseline rig');
      return undefined;
    }
    return (await load()).createLiteVillager;
  };

  // ==== GROK begin ==== GFX-FLOWERS: terrain patches on the existing camp flower InstancedMesh
  let flowerField: ReturnType<typeof createFlowerField> | null = null;
  const flowerStep = () => {
    if (!flowerField) flowerField = createFlowerField(ctx.scene, ctx.game);
    flowerField.update();
  };
  // ==== GROK end ====
  // ==== GROK begin ==== GFX-COVER: cheap shrubs/ferns on the undergrowth batches, grass kept by the ground sample
  let coverField: ReturnType<typeof createCoverField> | null = null;
  const coverStep = () => {
    if (!coverField) coverField = createCoverField(ctx.scene, ctx.game);
    coverField.update();
  };
  // ==== GROK end ====
  const toastAt: Record<string, number> = {};
  const api: WorldWire = {
    errors,
    toastFor(ev) {
      let out: ToastOut | null = null;
      guard('toast', () => {
        const st = ctx.game.state;
        out = mobToast(ev, st.activeId, st.player.position.x, st.player.position.z, nameOf);
        if (!out) return;
        const now = performance.now();
        if (now - (toastAt[out.key] ?? -1e9) < 4000) out = null;
        else toastAt[out.key] = now;
      });
      return out;
    },
    playCutscene: (id) => (CUTSCENE_IDS as readonly string[]).includes(id) ? csStart(id) : Promise.resolve(),
    skipCutscene: () => void import('./g6/cutscene').then((m) => m.skipCutscene()),
    get cutsceneActive() {
      return csPlaying;
    },
    probe() {
      return { sfxErrors: g6SfxErrors, music: { on: musicOn, theme: cur.theme, part: cur.part, intensity: cur.intensity, voices: musicVoices }, village: vlStage?.probe() ?? { village: null, shown: 0, total: 0, calls: 0, sig: 0, free: 0, prev: 0, at: [] } };
    },
    setWeather(kind, intensity = 1) {
      override = kind ? { kind, intensity } : null;
      lastBase = '';
    },
    update(dt) {
      guard('weather', () => {
        const base = ctx.game.state.weather;
        if (override) {
          if (lastBase !== 'ov') {
            lastBase = 'ov';
            setWeather(override.kind, override.intensity, 2);
          }
        } else if (base !== lastBase) {
          lastBase = base;
          const k = kindForState(base);
          setWeather(k.kind, k.intensity, 4);
        }
        const needView = override !== null || base === 'fog' || base === 'storm';
        if (needView) mountView();
        const s = weatherModel.sample;
        if (view) view.update(dt, ctx.game.state.quality === 'low' || !!ctx.game.state.batterySaver);
        if (!seasonOn && (s.winter > 0.01 || s.autumn > 0.01)) {
          seasonOn = true;
          scanSeason();
        }
        if (seasonOn && (scanT -= dt) <= 0) {
          scanT = 3;
          scanSeason();
        }
      });
      guard('music', () => musicStep(dt));
      guard('cutscene', () => cutsceneStep(dt));
      guard('village', () => villageStep(dt));
      guard('flowers', () => flowerStep()); // ==== GROK ==== GFX-FLOWERS: 6-tri blossoms on the camp flower batch (?flowers=0 off)
      guard('cover', () => coverStep()); // ==== GROK ==== GFX-COVER: shrubs, ferns, meadow grass (?plants=0 ?grassdensity=0)
    },
    dispose() {
      style.remove();
      if (musicOn) stopMusic();
      view?.dispose();
      view = null;
      vlStage?.dispose();
      for (const u of undo.splice(0)) u();
    },
  };
  (window as unknown as { __tfWire?: WorldWire }).__tfWire = api;
  return api;
}
