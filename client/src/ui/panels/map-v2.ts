/**
 * T-36 A3 — world v2 map screen. In a v2 world a tap on the minimap opens the whole map:
 * region polygons, rivers and the lake, every trail (coloured by surface), villages, places, the camp,
 * all members of the family (you = arrow) and the current quest goal. v1 worlds keep the old minimap tap.
 * Self-contained overlay (no hud.ts changes); the map is drawn from the same shared v2 model the rules use.
 */
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { mainTarget } from './q1-data';
import { regionList, type World2Model } from '@shared/world/index.ts';
import { getLocale } from '../../i18n';

const L = (ru: string, en: string): string => (getLocale() === 'ru' ? ru : en);

const REGION_NAME: Record<string, [string, string]> = {
  lake: ['Озеро', 'Lake'],
  forest: ['Лес', 'Forest'],
  meadow: ['Луга', 'Meadows'],
  ridge: ['Хребет', 'Ridge'],
  lighthouse: ['Побережье', 'Coast'],
};
const REGION_FILL: Record<string, string> = {
  lake: '#b9d3b0',
  forest: '#8fb27f',
  meadow: '#d7d79a',
  ridge: '#bdb6a6',
  lighthouse: '#e6d6a6',
};
const ROAD_COLOR: Record<string, string> = {
  stone: '#7d776d',
  stone_steps: '#6b655c',
  gravel: '#9a8f7c',
  sand: '#c8a46a',
  boardwalk: '#8a6440',
  bridge: '#8a6440',
  bridge_or_ferry: '#8a6440',
  karst: '#a49d8d',
  grass: '#7f8f4f',
};
const VILLAGE_NAME: Record<string, [string, string]> = {
  lakeside: ['Приозёрная', 'Lakeside'],
  forest: ['Лесная', 'Forest village'],
  meadow: ['Луговая', 'Meadow village'],
  ridge: ['Горная', 'Ridge village'],
  'florida-coast': ['Береговая', 'Coast village'],
};

export interface MapV2 {
  open(): void;
  close(): void;
  readonly isOpen: boolean;
}

export function createMapV2(root: HTMLElement, getGame: () => Game): MapV2 {
  const layer = document.createElement('div');
  layer.id = 'mapV2';
  layer.hidden = true;
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '850',
    pointerEvents: 'auto', // #ui-root is pointer-events:none
    background: 'rgba(20,16,10,.72)',
    display: 'none', // toggled in open/close (an inline display would override the hidden attribute)
    alignItems: 'center',
    justifyContent: 'center',
    touchAction: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  const frame = document.createElement('div');
  Object.assign(frame.style, {
    position: 'relative',
    background: '#efe3c4',
    border: '3px solid #7a5a32',
    borderRadius: '12px',
    boxShadow: '0 6px 24px rgba(0,0,0,.5)',
    padding: '6px',
  } satisfies Partial<CSSStyleDeclaration>);
  const canvas = document.createElement('canvas');
  canvas.id = 'mapV2Canvas';
  canvas.style.display = 'block';
  const title = document.createElement('div');
  Object.assign(title.style, {
    position: 'absolute',
    left: '14px',
    top: '10px',
    font: '700 15px system-ui',
    color: '#4a3418',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  const close = document.createElement('button');
  close.type = 'button';
  close.id = 'mapV2Close';
  close.textContent = '✕';
  Object.assign(close.style, {
    position: 'absolute',
    right: '6px',
    top: '6px',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    border: '2px solid #7a5a32',
    background: '#f6ecd2',
    font: '700 18px system-ui',
    color: '#4a3418',
  } satisfies Partial<CSSStyleDeclaration>);
  frame.append(canvas, title, close);
  layer.append(frame);
  root.append(layer);

  let timer = 0;
  let model: World2Model | null = null;
  let modelKey = '';

  let lakeR = 90;
  const getModel = (g: Game): World2Model | null => {
    const key = `${g.state.seed}|${g.state.mapId}`;
    if (key !== modelKey) {
      modelKey = key;
      const c = createHeightContext(g.state.seed, g.state.mapId, 2);
      model = c.world2 ?? null;
      lakeR = c.lakeRadius;
    }
    return model;
  };

  function draw(): void {
    const g = getGame();
    const w = getModel(g);
    if (!w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    canvas.style.width = canvas.style.height = `${side}px`;
    canvas.width = canvas.height = Math.round(side * dpr);
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = w.bounds;
    const half = Math.max(b.maxX, -b.minX, b.maxZ, -b.minZ);
    const k = side / (2 * half);
    const X = (x: number) => (x + half) * k;
    const Z = (z: number) => (z + half) * k;
    title.textContent = L('Карта мира', 'World map');

    // ground and regions
    ctx.fillStyle = '#e9dcb8';
    ctx.fillRect(0, 0, side, side);
    for (const r of regionList()) {
      ctx.beginPath();
      r.polygon.forEach(([x, z], i) => (i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z))));
      ctx.closePath();
      ctx.fillStyle = REGION_FILL[r.id] ?? '#d8cfa8';
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,70,40,.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // lake and rivers
    const st = g.state;
    ctx.fillStyle = '#6fa8c8';
    ctx.beginPath();
    ctx.arc(X(st.lake.x), Z(st.lake.z), Math.max(3, lakeR * k), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6fa8c8';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of w.rivers) {
      ctx.lineWidth = Math.max(1.5, r.width * k * 1.6);
      ctx.beginPath();
      r.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
      ctx.stroke();
    }
    // trails
    for (const r of w.roads) {
      ctx.strokeStyle = ROAD_COLOR[r.surface] ?? '#9b7448';
      ctx.lineWidth = r.surface === 'bridge_or_ferry' ? 2.5 : 2;
      if (r.gate) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      r.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // region names
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 600 ${Math.round(side / 34)}px Georgia, serif`;
    ctx.fillStyle = 'rgba(70,50,25,.55)';
    for (const r of regionList()) {
      const n = REGION_NAME[r.id];
      if (n) ctx.fillText(L(n[0], n[1]), X(r.centre[0]), Z(r.centre[1]) - side / 40);
    }
    // places
    ctx.font = `600 ${Math.round(side / 48)}px system-ui`;
    for (const p of w.poi) {
      ctx.fillStyle = '#6b4a24';
      ctx.beginPath();
      ctx.arc(X(p.x), Z(p.z), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const v of w.villages) {
      const x = X(v.x);
      const z = Z(v.z);
      ctx.fillStyle = '#a2552e';
      ctx.beginPath();
      ctx.moveTo(x - 6, z + 1);
      ctx.lineTo(x, z - 6);
      ctx.lineTo(x + 6, z + 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f1e2c0';
      ctx.fillRect(x - 4, z + 1, 8, 5);
      ctx.strokeStyle = '#6b3a1e';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 4, z + 1, 8, 5);
      const n = VILLAGE_NAME[v.id];
      ctx.fillStyle = '#3d2a14';
      ctx.fillText(n ? L(n[0], n[1]) : v.id, x, z + 14);
    }
    // camp
    ctx.fillStyle = '#e07b2a';
    star(ctx, X(st.camp.x), Z(st.camp.z), 7);
    ctx.fillStyle = '#3d2a14';
    ctx.fillText(L('Лагерь', 'Camp'), X(st.camp.x), Z(st.camp.z) + 14);

    // quest goal: the same target the quest bar points to (site, village to enter, or the chapter village)
    const t = performance.now() / 1000;
    const goal = mainTarget(st)?.target;
    canvas.dataset.goal = goal ? `${Math.round(goal.x)},${Math.round(goal.z)}` : '';
    if (goal) {
      const x = X(goal.x);
      const z = Z(goal.z);
      ctx.strokeStyle = '#d9a400';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, z, 9 + 3 * Math.sin(t * 4), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#b38600';
      ctx.font = `700 ${Math.round(side / 40)}px system-ui`;
      ctx.fillText(`${goal.icon} ${L('Цель', 'Goal')}`, x, z - 18);
    }

    // members: others as dots, you as an arrow
    ctx.font = `600 ${Math.round(side / 50)}px system-ui`;
    let n = 1;
    for (const [id, m] of Object.entries(st.players ?? {})) {
      if (id === st.activeId) continue;
      const p = st.slices[id]?.player.position;
      if (!p) continue;
      n++;
      ctx.fillStyle = m.online ? '#2f6fd0' : '#8a8a8a';
      ctx.beginPath();
      ctx.arc(X(p.x), Z(p.z), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d3a6a';
      ctx.fillText(L(`Игрок ${n}`, `Player ${n}`), X(p.x), Z(p.z) - 11);
    }
    const me = st.player;
    const px = X(me.position.x);
    const pz = Z(me.position.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(Math.PI - me.yaw);
    ctx.fillStyle = '#c0281e';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#7a1610';
    ctx.font = `700 ${Math.round(side / 46)}px system-ui`;
    ctx.fillText(L('Вы', 'You'), px, pz + 16);
  }

  const api: MapV2 = {
    get isOpen() {
      return !layer.hidden;
    },
    open() {
      layer.hidden = false;
      layer.style.display = 'flex';
      draw();
      window.clearInterval(timer);
      timer = window.setInterval(draw, 250);
    },
    close() {
      layer.hidden = true;
      layer.style.display = 'none';
      window.clearInterval(timer);
    },
  };
  close.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    api.close();
  });
  layer.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === layer) api.close();
  });
  // v2 only: a transparent button laid exactly over the minimap opens this map. The minimap itself is
  // pointer-events:none (the look pad owns the right side), so this is the one tappable spot; v1 never shows it.
  const opener = document.createElement('button');
  opener.type = 'button';
  opener.id = 'mapV2Open';
  opener.setAttribute('aria-label', L('Карта мира', 'World map'));
  Object.assign(opener.style, {
    position: 'fixed',
    zIndex: '4', // same stacking context as the minimap (3) and the look pad (2)
    pointerEvents: 'auto', // #hud is pointer-events:none
    background: 'transparent',
    border: '0',
    borderRadius: '50%',
    padding: '0',
    display: 'none',
    touchAction: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  (document.getElementById('minimapWrap')?.parentElement ?? root).append(opener);
  opener.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    api.open();
  });
  const place = () => {
    const mm = document.getElementById('minimapWrap');
    const hud = document.getElementById('hud');
    const g = getGame();
    const show = !!mm && g.state.worldV === 2 && !!hud?.classList.contains('playing') && !g.state.panel && layer.hidden;
    opener.style.display = show ? 'block' : 'none';
    if (!show || !mm) return;
    const r = mm.getBoundingClientRect();
    Object.assign(opener.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  };
  window.setInterval(place, 400);
  window.addEventListener('resize', place);
  place();
  return api;
}

function star(ctx: CanvasRenderingContext2D, x: number, z: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, z + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}
