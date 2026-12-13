/**
 * GX-BUDGET: adaptive shed of FLOW…LIFE layers by draw/FPS priority.
 * Protects sun shadows — DrawGovernor must not kill the shadow map for GX overage.
 * `?budget=0` = old behaviour (shadow trip still owns the frame).
 */
import {
  BUDGET_LAYERS,
  BUDGET_MAX_LEVEL,
  PHONE_DRAW_CAP,
  PHONE_DRAW_RESTORE,
  PHONE_DRAW_SOFT,
  PHONE_FPS_RESTORE,
  PHONE_FPS_SOFT,
  budgetEnabled,
  layersOffAt,
  protectSunShadows,
  shouldRestore,
  shouldShed,
  type BudgetLayerId,
} from './phone-budget-model.ts';
import { setAtmoBudgetOff } from './phone-atmo.ts';
import { setFlowMirrorBudgetOff, setFlowRapidsBudgetOff } from './phone-flow.ts';
import { setLandwetBudgetOff } from './phone-landwet.ts';
import { setLifeBudgetOff } from './phone-life.ts';
import { setNightFliesBudgetOff } from './phone-night.ts';
import { setWetBudgetOff } from './phone-wet.ts';
import { setSkyCloudsBudgetOff } from './sky.ts';

let level = 0;
let overSince = 0;
let softSince = 0;
let lastCalls = 0;
let lastFps: number | null = null;
let active = false;
let searchCache = '';
let force: 'auto' | 'off' = 'auto';

const applyLayer = (id: BudgetLayerId, off: boolean): void => {
  switch (id) {
    case 'life':
      setLifeBudgetOff(off);
      break;
    case 'night-flies':
      setNightFliesBudgetOff(off);
      break;
    case 'atmo':
      setAtmoBudgetOff(off);
      break;
    case 'landwet':
      setLandwetBudgetOff(off);
      break;
    case 'flow-rapids':
      setFlowRapidsBudgetOff(off);
      break;
    case 'flow-mirror':
      setFlowMirrorBudgetOff(off);
      break;
    case 'wet':
      setWetBudgetOff(off);
      break;
    case 'fauna-thin': {
      const tf = (window as unknown as { __tf?: { setFaunaPressure?: (n: number) => void } }).__tf;
      tf?.setFaunaPressure?.(off ? 3 : 0);
      break;
    }
    case 'decor-thin': {
      setSkyCloudsBudgetOff(off);
      const scene = (
        window as unknown as {
          __tf?: { scene?: { getObjectByName: (n: string) => { visible: boolean } | undefined } };
        }
      ).__tf?.scene;
      if (scene) {
        for (const n of ['undergrowth', 'reeds']) {
          const o = scene.getObjectByName(n);
          if (o) o.visible = !off;
        }
      }
      break;
    }
    case 'quality-medium': {
      const tf = (window as unknown as { __tf?: { setBudgetQuality?: (q: 'medium' | 'high') => void } }).__tf;
      tf?.setBudgetQuality?.(off ? 'medium' : 'high');
      break;
    }
  }
};

const applyLevel = (n: number): void => {
  const off = layersOffAt(n);
  for (const layer of BUDGET_LAYERS) applyLayer(layer.id, off.has(layer.id));
};

export function syncPhoneBudget(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  opts: { now: number; calls: number; fps: number | null },
): { level: number; protectShadows: boolean; active: boolean } {
  searchCache = search;
  const on = force !== 'off' && budgetEnabled(q, soft, search);
  active = on;
  lastCalls = opts.calls;
  // SwiftShader / stalled meters read ~2–3 FPS — do not shed on that.
  lastFps = opts.fps != null && opts.fps >= 8 ? opts.fps : null;

  if (!on) {
    if (level !== 0) {
      level = 0;
      applyLevel(0);
    }
    overSince = 0;
    softSince = 0;
    return { level: 0, protectShadows: false, active: false };
  }

  const shed = shouldShed(opts.calls, opts.fps, level);
  const restore = shouldRestore(opts.calls, opts.fps, level);

  if (shed) {
    softSince = 0;
    if (!overSince) overSince = opts.now;
    // Draws over soft: shed after 400 ms. FPS soft: after 800 ms. Cap: after 250 ms.
    const wait =
      opts.calls > PHONE_DRAW_CAP ? 250 : opts.calls > PHONE_DRAW_SOFT ? 400 : 800;
    if (opts.now - overSince >= wait && level < BUDGET_MAX_LEVEL) {
      level++;
      applyLevel(level);
      overSince = opts.now;
    }
  } else if (restore) {
    overSince = 0;
    if (!softSince) softSince = opts.now;
    if (opts.now - softSince >= 5000 && level > 0) {
      level--;
      applyLevel(level);
      softSince = opts.now;
    }
  } else {
    overSince = 0;
    softSince = 0;
  }

  return {
    level,
    protectShadows: protectSunShadows(true),
    active: true,
  };
}

export function phoneBudgetProtectsShadows(): boolean {
  return active && force !== 'off' && budgetEnabled('high', false, searchCache || location.search);
}

export function phoneBudgetLevel(): number {
  return level;
}

export function phoneBudgetRead(): {
  level: number;
  max: number;
  calls: number;
  fps: number | null;
  cap: number;
  soft: number;
  restore: number;
  fpsSoft: number;
  fpsRestore: number;
  off: BudgetLayerId[];
  active: boolean;
} {
  return {
    level,
    max: BUDGET_MAX_LEVEL,
    calls: lastCalls,
    fps: lastFps,
    cap: PHONE_DRAW_CAP,
    soft: PHONE_DRAW_SOFT,
    restore: PHONE_DRAW_RESTORE,
    fpsSoft: PHONE_FPS_SOFT,
    fpsRestore: PHONE_FPS_RESTORE,
    off: [...layersOffAt(level)],
    active,
  };
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneBudget?: unknown }).__tfPhoneBudget = {
    read: phoneBudgetRead,
    force: (mode: 'auto' | 'off') => {
      force = mode;
      if (mode === 'off') {
        level = 0;
        applyLevel(0);
        active = false;
      }
    },
    setLevel: (n: number) => {
      level = Math.max(0, Math.min(BUDGET_MAX_LEVEL, Math.floor(n)));
      applyLevel(level);
      active = true;
    },
    layers: () => BUDGET_LAYERS.map((l) => ({ ...l })),
  };
}
