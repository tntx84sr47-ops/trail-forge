/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test';

/**
 * W23 (WORLD owns the frame draw-call budget): exact draw calls per system for one rendered frame, in the real client.
 * Wraps `renderer.renderBufferDirect` (every three.js draw, main and shadow pass, goes through it) for one frame and
 * files each real call (the renderer's own counter moved; empty draws do not count) under the object's system: the first ancestor with a name, else the top-level child of the scene.
 * Measurement only, nothing in the game changes.
 */
export interface DrawCensus {
  total: number;
  main: number;
  shadow: number;
  info: number;
  shadowsOn: boolean;
  /** sample: up to 4 `type:name:material:geometry:vertices` tags, to find the code that draws an unnamed group. */
  groups: Record<string, { main: number; shadow: number; sample: string[] }>;
}

export async function drawCensus(page: Page): Promise<DrawCensus> {
  return page.evaluate(
    () =>
      new Promise<any>((resolve) => {
        const tf = (window as any).__tf;
        const scene = tf.scene;
        const prev = scene.onBeforeRender;
        let armed = false;
        scene.onBeforeRender = function (renderer: any, sc: any, camera: any, ...rest: any[]) {
          prev?.call(this, renderer, sc, camera, ...rest);
          if (armed) return;
          armed = true;
          const groups: Record<string, { main: number; shadow: number; sample: string[] }> = {};
          let main = 0;
          let shadow = 0;
          const firstNamedCache = new Map<any, string>();
          const firstNamed = (g: any): string => {
            let n = firstNamedCache.get(g);
            if (n === undefined) {
              n = '';
              const q = [...g.children];
              while (q.length && !n) { const c = q.shift(); if (c.name) n = c.name.split(':')[0]; else q.push(...c.children); }
              firstNamedCache.set(g, n || '?');
            }
            return n || '?';
          };
          const sysOf = (o: any): string => {
            let named = '';
            let top = o;
            for (let x = o; x && x !== sc; x = x.parent) {
              if (!named && x.name) named = x.name;
              top = x;
            }
            // an unnamed top-level group: label it by its first named descendant (stable across builds, unlike an index)
            const t = top.name || `${top.type}[${firstNamed(top)}]`;
            return named && named !== top.name ? `${t}/${named}` : t;
          };
          const orig = renderer.renderBufferDirect;
          const shadowRender = renderer.shadowMap.render;
          let inShadow = false;
          renderer.shadowMap.render = function (...a: any[]) {
            inShadow = true;
            try { return shadowRender.apply(this, a); } finally { inShadow = false; }
          };
          renderer.renderBufferDirect = function (cam: any, s: any, geo: any, mat: any, obj: any, group: any) {
            const before = this.info.render.calls;
            const r = orig.call(this, cam, s, geo, mat, obj, group);
            const d = this.info.render.calls - before; // 0 for empty draws (an InstancedMesh with count 0, drawRange 0)
            if (d > 0) {
              const k = sysOf(obj);
              const e = (groups[k] ??= { main: 0, shadow: 0, sample: [] as string[] });
              const tag = `${obj.type}:${obj.name || '-'}:${(Array.isArray(mat) ? mat[0] : mat)?.name || (Array.isArray(mat) ? mat[0] : mat)?.type}:${geo?.type}:${geo?.attributes?.position?.count ?? 0}`;
              if (e.sample.length < 4 && !e.sample.includes(tag)) e.sample.push(tag);
              if (inShadow) { e.shadow += d; shadow += d; } else { e.main += d; main += d; }
            }
            return r;
          };
          const prevAfter = scene.onAfterRender;
          scene.onAfterRender = function (...a: any[]) {
            prevAfter?.apply(this, a);
            renderer.renderBufferDirect = orig;
            renderer.shadowMap.render = shadowRender;
            scene.onBeforeRender = prev;
            scene.onAfterRender = prevAfter;
            resolve({ total: main + shadow, main, shadow, info: renderer.info.render.calls, shadowsOn: !!renderer.shadowMap.enabled, groups });
          };
        };
      }),
  );
}

/** Groups sorted by calls, as short lines for logs. */
export function censusLines(c: DrawCensus, n = 20): string[] {
  return Object.entries(c.groups)
    .map(([k, v]) => ({ k, t: v.main + v.shadow, ...v }))
    .sort((a, b) => b.t - a.t)
    .slice(0, n)
    .map((r) => `${r.k}: ${r.t} (main ${r.main}, shadow ${r.shadow})`);
}
