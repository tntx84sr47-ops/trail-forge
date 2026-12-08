import { renderForCapture } from './render/capture.ts'; // LEAD perf
/**
 * P8 — phone-friendly bug report packs (no PII).
 * Produces a compressed base64 text code (target ≤6KB) + raw error log + optional PNG.
 */

export type ConsoleLine = { t: number; level: string; msg: string };

const consoleRing: ConsoleLine[] = [];
const MAX_LINES = 200;
let installOnce = false;

export function installConsoleCapture() {
  if (installOnce || typeof window === 'undefined') return;
  installOnce = true;
  const wrap = (level: string, orig: (...a: unknown[]) => void) =>
    (...args: unknown[]) => {
      const msg = args.map((a) => {
        try {
          return typeof a === 'string' ? a : JSON.stringify(a);
        } catch {
          return String(a);
        }
      }).join(' ');
      consoleRing.push({ t: Date.now(), level, msg: msg.slice(0, 500) });
      if (consoleRing.length > MAX_LINES) consoleRing.shift();
      orig.apply(console, args as never);
    };
  console.log = wrap('log', console.log.bind(console));
  console.warn = wrap('warn', console.warn.bind(console));
  console.error = wrap('error', console.error.bind(console));
}

export function getConsoleRing(): ConsoleLine[] {
  return consoleRing.slice(-MAX_LINES);
}

export function getErrorLogText(): string {
  return getConsoleRing()
    .filter((l) => l.level === 'error' || l.level === 'warn')
    .map((l) => `[${new Date(l.t).toISOString()}] ${l.level}: ${l.msg}`)
    .join('\n');
}

/** Strip anything that could be personal from game state. */
export function sanitizeTfState(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return {};
  const s = raw as Record<string, unknown>;
  const player = (s.player as Record<string, unknown>) || {};
  const vitals = (s.vitals as Record<string, unknown>) || {};
  return {
    mapId: s.mapId,
    quality: s.quality,
    timeOfDay: typeof s.timeOfDay === 'number' ? Number(s.timeOfDay.toFixed(3)) : s.timeOfDay,
    weather: s.weather,
    familyMode: s.familyMode,
    panel: s.panel,
    hotbarIndex: s.hotbarIndex,
    captureScore: s.captureScore,
    workbenchTier: s.workbenchTier,
    season: s.season,
    player: {
      id: player.id,
      x: round(player.position as { x?: number } | undefined, 'x'),
      z: round(player.position as { z?: number } | undefined, 'z'),
      anim: player.anim,
      inWater: player.inWater,
      mounted: player.mounted,
    },
    vitals: {
      hp: vitals.hp,
      stamina: vitals.stamina,
      hunger: vitals.hunger,
      thirst: vitals.thirst,
      warmth: vitals.warmth,
      fatigue: vitals.fatigue,
      level: vitals.level,
    },
    builds: Array.isArray(s.builds) ? (s.builds as unknown[]).length : 0,
    animals: Array.isArray(s.animals) ? (s.animals as unknown[]).length : 0,
    farms: Array.isArray(s.farms) ? (s.farms as unknown[]).length : 0,
    inventoryCount: Array.isArray(s.inventory) ? (s.inventory as unknown[]).length : 0,
  };
}

function round(pos: { x?: number; z?: number } | undefined, key: 'x' | 'z') {
  const v = pos?.[key];
  return typeof v === 'number' ? Math.round(v * 10) / 10 : null;
}

export interface BugReportInput {
  buildSha: string;
  version: string;
  quality: string;
  screen: { w: number; h: number; dpr: number };
  state: unknown;
  note?: string;
  /** Optional tiny JPEG data-URL (already downscaled). */
  shotDataUrl?: string;
}

function utf8ToB64(s: string): string {
  const g = globalThis as typeof globalThis & { Buffer?: { from(s: string, enc: string): { toString(enc: string): string } }; btoa?: (s: string) => string };
  if (g.Buffer) return g.Buffer.from(s, 'utf8').toString('base64');
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  return (g.btoa ?? ((x: string) => x))(bin);
}

/** Simple RLE-ish shrink: drop whitespace from JSON then base64. */
export function buildReportCode(input: BugReportInput): { code: string; bytes: number; json: string } {
  const payload = {
    v: 1,
    sha: input.buildSha.slice(0, 12),
    ver: input.version,
    q: input.quality,
    scr: `${input.screen.w}x${input.screen.h}@${input.screen.dpr}`,
    note: (input.note || '').slice(0, 120),
    state: sanitizeTfState(input.state),
    log: getConsoleRing()
      .slice(-40)
      .map((l) => `${l.level[0]}${l.msg.slice(0, 80)}`),
    // Keep screenshot out of the text code (too large); separate save button
  };
  let json = JSON.stringify(payload);
  // Trim until under ~6KB base64 (~4500 raw)
  while (json.length > 4200 && payload.log.length > 5) {
    payload.log.pop();
    json = JSON.stringify(payload);
  }
  const code = `TFREPORT1.${utf8ToB64(json)}`;
  return { code, bytes: code.length, json };
}

export async function captureCanvasShot(
  canvas: HTMLCanvasElement,
  maxW = 420,
): Promise<{ dataUrl: string; blob: Blob } | null> {
  try {
    const scale = Math.min(1, maxW / Math.max(1, canvas.width));
    const w = Math.max(64, Math.floor(canvas.width * scale));
    const h = Math.max(36, Math.floor(canvas.height * scale));
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    if (!ctx) return null;
    renderForCapture(); // LEAD perf: the canvas does not keep frames any more
    ctx.drawImage(canvas, 0, 0, w, h);
    const dataUrl = off.toDataURL('image/jpeg', 0.55);
    const blob = await new Promise<Blob | null>((res) => off.toBlob((b) => res(b), 'image/jpeg', 0.7));
    if (!blob) return null;
    return { dataUrl, blob };
  } catch {
    return null;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
