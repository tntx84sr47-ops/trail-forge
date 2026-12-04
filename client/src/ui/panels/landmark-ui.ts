/**
 * T-23 W1 client: landmark plates (✨ name over the hall / hearth / shrine), the "why is the ghost red" chip and the
 * footprint of the picked blueprint kit drawn on the ground (green fits, red does not) with a Place / Rotate bar.
 */
import type { Game } from '@shared/types.ts';
import { piecesAt } from '@shared/blueprints.ts';
import { LANDMARK_CLEAR_R, nearLandmark } from '@shared/rights.ts';
import { armedAge, armedKit, disarmKit, kitName } from './build-ext.ts';
import type { Projector } from './quest-ui.ts';
import { L, esc } from './text.ts';

export interface LandmarkUi {
  update(game: Game): void;
}

const PLATE_R = 48;
const MAX_PLATES = 4;

export function mountLandmarkUi(root: HTMLElement, getProjector: () => Projector | null): LandmarkUi {
  const layer = document.createElement('div');
  layer.id = 'w1-landmarks';
  layer.className = 'w1-landmarks';
  layer.innerHTML = `
    <canvas id="w1-foot" class="w1-footprint" hidden></canvas>
    <div id="w1-reason" class="w1-reason" hidden></div>
    <div id="w1-kitbar" class="w1-kitbar" hidden>
      <b></b>
      <button type="button" data-w1k="place"></button>
      <button type="button" data-w1k="rot"></button>
      <button type="button" data-w1k="off" aria-label="x">✕</button>
    </div>`;
  root.appendChild(layer);
  const canvas = layer.querySelector('#w1-foot') as HTMLCanvasElement;
  const reason = layer.querySelector('#w1-reason') as HTMLElement;
  const bar = layer.querySelector('#w1-kitbar') as HTMLElement;
  const barName = bar.querySelector('b') as HTMLElement;
  const [bPlace, bRot] = Array.from(bar.querySelectorAll('button')) as HTMLButtonElement[];
  const plates: HTMLElement[] = [];
  let getG: (() => Game) | null = null;
  let cw = 0;
  let ch = 0;

  bar.addEventListener('click', (e) => {
    const k = (e.target as HTMLElement).closest('[data-w1k]') as HTMLElement | null;
    const g = getG?.();
    if (!k || !g) return;
    const act = k.dataset.w1k;
    const kit = armedKit();
    if (act === 'place' && kit) g.command({ type: 'buildKit', id: kit });
    else if (act === 'rot') g.command({ type: 'buildRotate' });
    else if (act === 'off') {
      disarmKit();
      g.command({ type: 'buildCancel' });
    }
  });

  function plate(i: number): HTMLElement {
    let el = plates[i];
    if (!el) {
      el = document.createElement('div');
      el.className = 'w1-plate';
      el.hidden = true;
      layer.appendChild(el);
      plates[i] = el;
    }
    return el;
  }

  function drawFootprint(g: Game, pr: Projector, kit: string, bad: boolean): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (cw !== W || ch !== H) {
      canvas.width = cw = W;
      canvas.height = ch = H;
    }
    const c = canvas.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, W, H);
    const b = g.state.build;
    const sx = Math.round(b.ghostX / 2) * 2;
    const sz = Math.round(b.ghostZ / 2) * 2;
    c.fillStyle = bad ? 'rgba(220,70,60,.42)' : 'rgba(110,200,110,.42)';
    c.strokeStyle = bad ? 'rgba(255,150,140,.95)' : 'rgba(190,255,170,.95)';
    c.lineWidth = 2;
    for (const p of piecesAt(kit, sx, sz, b.rot)) {
      const y = g.heightAt(p.x, p.z) + 0.15;
      const q = [pr(p.x - 0.9, y, p.z - 0.9), pr(p.x + 0.9, y, p.z - 0.9), pr(p.x + 0.9, y, p.z + 0.9), pr(p.x - 0.9, y, p.z + 0.9)];
      if (q.some((s) => s.behind)) continue;
      c.beginPath();
      q.forEach((s, i) => (i ? c.lineTo(s.sx, s.sy) : c.moveTo(s.sx, s.sy)));
      c.closePath();
      c.fill();
      c.stroke();
    }
  }

  return {
    update(g) {
      getG = () => g;
      const st = g.state;
      const pr = getProjector();
      const p = st.player.position;

      let n = 0;
      if (pr && !st.panel) {
        const lms: { x: number; z: number; name: string; d: number }[] = [];
        for (const v of st.villages)
          for (const b of v.buildings)
            if (b.landmark) {
              const d = Math.hypot(b.x - p.x, b.z - p.z);
              if (d < PLATE_R) lms.push({ x: b.x, z: b.z, name: kitName(b.type), d });
            }
        for (const b of st.builds)
          if (b.landmark) {
            const d = Math.hypot(b.x - p.x, b.z - p.z);
            if (d < PLATE_R) lms.push({ x: b.x, z: b.z, name: kitName(b.id), d });
          }
        lms.sort((a, b) => a.d - b.d);
        for (const lm of lms) {
          if (n >= MAX_PLATES) break;
          const s = pr(lm.x, g.heightAt(lm.x, lm.z) + 6, lm.z);
          if (s.behind || s.sx < 0 || s.sx > window.innerWidth || s.sy < 40 || s.sy > window.innerHeight - 20) continue;
          const el = plate(n++);
          const txt = `✨ ${lm.name}`;
          if (el.textContent !== txt) el.textContent = txt;
          el.hidden = false;
          el.style.left = `${s.sx}px`;
          el.style.top = `${s.sy}px`;
        }
      }
      for (let i = n; i < plates.length; i++) plates[i]!.hidden = true;

      if (armedKit() && !st.build.selected && armedAge() > 1500) disarmKit();
      const kit = armedKit();
      const building = !!kit || !!st.build.selected;
      const panelOk = !st.panel || st.panel === 'build';
      let why = '';
      let bad = false;
      if (building && panelOk) {
        const b = st.build;
        const spots = kit ? piecesAt(kit, Math.round(b.ghostX / 2) * 2, Math.round(b.ghostZ / 2) * 2, b.rot) : [{ x: b.ghostX, z: b.ghostZ }];
        const lm = spots.some((s) => nearLandmark(st, s.x, s.z));
        bad = lm || !b.canPlace;
        if (lm) why = L(`✨ Рядом памятное место: в ${LANDMARK_CLEAR_R} м строить нельзя`, `✨ A landmark is near: no building within ${LANDMARK_CLEAR_R} m`);
        else if (!b.canPlace) why = L('Здесь поставить нельзя: занято, склон или вода', 'Cannot place here: blocked, steep or water');
      }
      if (why !== reason.textContent) reason.textContent = why;
      reason.hidden = !why;

      if (kit && panelOk && pr) {
        canvas.hidden = false;
        drawFootprint(g, pr, kit, bad);
      } else if (!canvas.hidden) {
        canvas.hidden = true;
      }

      const showBar = !!kit && !st.panel;
      bar.hidden = !showBar;
      if (showBar) {
        barName.innerHTML = esc(kitName(kit!));
        bPlace!.textContent = L('Поставить', 'Place');
        bRot!.textContent = `⟳ ${L('Повернуть', 'Rotate')}`;
      }
    },
  };
}
