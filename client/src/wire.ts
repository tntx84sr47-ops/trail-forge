import * as THREE from 'three';
import { kindForState, parseWeatherOverride } from './wire-model';
import { setWeather, weatherModel, type WeatherKind } from './g6/weather-model';
import type { WeatherView } from './g6/weather-view';
import { createSeasonUniforms, installSeasonCover, type SeasonMaterial } from './g6/season-material';

/** Everything from G5/G6/U1 that is wired into the live game. Each stage lives in its own try/catch so one
 * failing module can never take the main loop down. main.ts only calls wireWorld() once and update() per frame. */
export interface WireCtx {
  game: { state: { weather: string; quality: string; batterySaver?: boolean } };
  parent: HTMLElement;
  scene: THREE.Object3D;
}

export interface WorldWire {
  update(dt: number): void;
  setWeather(kind: WeatherKind | null, intensity?: number): void;
  readonly errors: string[];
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

  const api: WorldWire = {
    errors,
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
    },
    dispose() {
      view?.dispose();
      view = null;
      for (const u of undo.splice(0)) u();
    },
  };
  (window as unknown as { __tfWire?: WorldWire }).__tfWire = api;
  return api;
}
