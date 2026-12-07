/** WQ3 H7 — load sanitizer for hitching rails and ties (no imports beyond types: horse-life loads it without a cycle). */
import type { RailRec } from './horse-hitch.ts';

/** Load: keep well-formed rails and ties. */
export function sanitizeHitch(raw: unknown): { rails?: RailRec[]; hitched?: Record<string, string> } {
  const out: { rails?: RailRec[]; hitched?: Record<string, string> } = {};
  const o = raw as { rails?: unknown; hitched?: unknown } | null;
  if (!o || typeof o !== 'object') return out;
  if (Array.isArray(o.rails)) {
    const rs: RailRec[] = [];
    for (const q of o.rails) {
      const r = q as Partial<RailRec>;
      if (!r || typeof r.id !== 'string' || r.id.length > 80 || rs.some((x) => x.id === r.id)) continue;
      if (![r.x, r.z, r.yaw].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
      rs.push({ id: r.id, x: r.x!, z: r.z!, yaw: r.yaw!, ...(typeof r.y === 'number' && Number.isFinite(r.y) ? { y: r.y } : {}) });
    }
    if (rs.length) out.rails = rs;
  }
  if (o.hitched && typeof o.hitched === 'object') {
    const h: Record<string, string> = {};
    for (const [k, v] of Object.entries(o.hitched as Record<string, unknown>)) if (k.length <= 80 && typeof v === 'string' && v.length <= 80) h[k] = v;
    if (Object.keys(h).length) out.hitched = h;
  }
  return out;
}
