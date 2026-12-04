import * as THREE from 'three';
import { kindForState, musicFor, parseWeatherOverride } from './wire-model';
import { audioEngine } from './audio/engine';
import type { WorldMusic } from './g6/world-music';
import { setWeather, weatherModel, type WeatherKind } from './g6/weather-model';
import type { WeatherView } from './g6/weather-view';
import { createSeasonUniforms, installSeasonCover, type SeasonMaterial } from './g6/season-material';

/** Everything from G5/G6/U1 that is wired into the live game. Each stage lives in its own try/catch so one
 * failing module can never take the main loop down. main.ts only calls wireWorld() once and update() per frame. */
export interface WireCtx {
  game: {
    state: {
      weather: string;
      quality: string;
      batterySaver?: boolean;
      mapId: string;
      timeOfDay: number;
      player: { position: { x: number; z: number } };
      camp: { x: number; z: number };
      audio: { muted: boolean };
    };
    heightAt(x: number, z: number): number;
    waterLevel: number;
  };
  parent: HTMLElement;
  scene: THREE.Object3D;
  ambience?: { setWorldMusic(on: boolean): void };
}

export interface WorldWire {
  update(dt: number): void;
  setWeather(kind: WeatherKind | null, intensity?: number): void;
  readonly errors: string[];
  probe(): { music: { on: boolean; theme: string; part: string; intensity: number; voices: number } };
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
        if (errors.length < 8) errors.push(`music: ${String(e)}`);
      })
      .finally(() => {
        musicBusy = false;
      });
  };

  const api: WorldWire = {
    errors,
    probe() {
      return { music: { on: musicOn, theme: cur.theme, part: cur.part, intensity: cur.intensity, voices: musicVoices } };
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
    },
    dispose() {
      if (musicOn) stopMusic();
      view?.dispose();
      view = null;
      for (const u of undo.splice(0)) u();
    },
  };
  (window as unknown as { __tfWire?: WorldWire }).__tfWire = api;
  return api;
}
