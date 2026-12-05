/**
 * T-23 W1 client: landmark plates (✨ name over the hall / hearth / shrine), the "why is the ghost red" chip and the
 * footprint of the picked blueprint kit drawn on the ground (green fits, red does not) with a Place / Rotate bar.
 */
import type { Game } from '@shared/types.ts';
import { previewKit, type KitPreview, type KitReason } from '@shared/kit-preview.ts';
import { LANDMARK_CLEAR_R, nearLandmark } from '@shared/rights.ts';
import { armedAge, armedKit, costText, disarmKit, kitName } from './build-ext.ts';
import type { Projector } from './quest-ui.ts';
import { L, esc } from './text.ts';

export interface LandmarkUi {
  update(game: Game): void;
}

const PLATE_R = 48;
const CONFIRM_MS = 8000;
const RELIEF_WARN = 1.2;

const REASON_TEXT: Record<Exclude<KitReason, 'cost' | 'landmark'>, [string, string]> = {
  unknown: ['Неизвестный набор', 'Unknown kit'],
  overlap: ['Занято: рядом уже стоит постройка', 'Blocked: another piece is already here'],
  water: ['Вода или слишком низкий берег', 'Water or a bank that is too low'],
  no_support: ['Нужна опора: ровная земля или соседний блок', 'Needs support: level ground or a neighbouring block'],
};

export function reasonText(pv: KitPreview, landmarkR: number): string {
  if (!pv.reason) return pv.relief > RELIEF_WARN ? L(`Склон: перепад ${pv.relief.toFixed(1)} м, но поставить можно`, `Slope: ${pv.relief.toFixed(1)} m of relief, but it fits`) : '';
  if (pv.reason === 'cost') return L(`Не хватает: ${costText(pv.missing)}`, `Missing: ${costText(pv.missing)}`);
  if (pv.reason === 'landmark') return L(`✨ Рядом памятное место: в ${landmarkR} м строить нельзя`, `✨ A landmark is near: no building within ${landmarkR} m`);
  const t = REASON_TEXT[pv.reason];
  return L(t[0], t[1]);
}
const MAX_PLATES = 4;

export function mountLandmarkUi(root: HTMLElement, getProjector: () => Projector | null): LandmarkUi {
  const layer = document.createElement('div');
  layer.id = 'w1-landmarks';
  layer.className = 'w1-landmarks';
  layer.innerHTML = `
    <canvas id="w1-foot" class="w1-footprint" hidden></canvas>
    <div id="w1-reason" class="w1-reason" hidden></div>
    <div id="tf-kitbar-tip" class="tf-kitbar-tip" hidden data-g145="1"></div>
    <div id="w1-kitbar" class="w1-kitbar" hidden>
      <b></b>
      <small class="w1-kitcost"></small>
      <button type="button" data-w1k="place"></button>
      <button type="button" data-w1k="back" hidden></button>
      <button type="button" data-w1k="rot"></button>
      <button type="button" data-w1k="off" aria-label="x">✕</button>
    </div>`;
  root.appendChild(layer);
  const canvas = layer.querySelector('#w1-foot') as HTMLCanvasElement;
  const reason = layer.querySelector('#w1-reason') as HTMLElement;
  const bar = layer.querySelector('#w1-kitbar') as HTMLElement;
  const kitTip = layer.querySelector('#tf-kitbar-tip') as HTMLElement;
  const barName = bar.querySelector('b') as HTMLElement;
  const barCost = bar.querySelector('.w1-kitcost') as HTMLElement;
  const [bPlace, bBack, bRot] = Array.from(bar.querySelectorAll('button')) as HTMLButtonElement[];
  const plates: HTMLElement[] = [];
  let getG: (() => Game) | null = null;
  let lastPreview: KitPreview | null = null;
  let lastKey = '';
  let confirmKey = '';
  let confirmUntil = 0;
  let cw = 0;
  let ch = 0;
  let kitTipShown = false;
  try {
    kitTipShown = sessionStorage.getItem('tf.kitbarTip') === '1';
  } catch {
    /* ignore */
  }

  bar.addEventListener('click', (e) => {
    const k = (e.target as HTMLElement).closest('[data-w1k]') as HTMLElement | null;
    const g = getG?.();
    if (!k || !g) return;
    const act = k.dataset.w1k;
    const kit = armedKit();
    if (act === 'place' && kit) {
      const pv = lastPreview;
      if (!pv?.ok) return;
      if (confirmKey === lastKey && Date.now() < confirmUntil) {
        confirmKey = '';
        g.command({ type: 'buildKit', id: kit });
      } else {
        confirmKey = lastKey;
        confirmUntil = Date.now() + CONFIRM_MS;
      }
    } else if (act === 'back') confirmKey = '';
    else if (act === 'rot') {
      confirmKey = '';
      g.command({ type: 'buildRotate' });
    }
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

  function drawFootprint(g: Game, pr: Projector, pv: KitPreview): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (cw !== W || ch !== H) {
      canvas.width = cw = W;
      canvas.height = ch = H;
    }
    const c = canvas.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, W, H);
    c.lineWidth = 2;
    const uneven = pv.relief > RELIEF_WARN;
    for (const p of pv.pieces) {
      const bad = !!p.reason || pv.reason === 'cost';
      c.fillStyle = bad ? 'rgba(220,70,60,.42)' : uneven ? 'rgba(235,200,80,.42)' : 'rgba(110,200,110,.42)';
      c.strokeStyle = bad ? 'rgba(255,150,140,.95)' : uneven ? 'rgba(255,230,140,.95)' : 'rgba(190,255,170,.95)';
      const corner = (dx: number, dz: number) => pr(p.x + dx, g.heightAt(p.x + dx, p.z + dz) + 0.15, p.z + dz);
      const q = [corner(-0.9, -0.9), corner(0.9, -0.9), corner(0.9, 0.9), corner(-0.9, 0.9)];
      if (q.some((s) => s.behind)) continue;
      c.beginPath();
      q.forEach((s, i) => (i ? c.lineTo(s.sx, s.sy) : c.moveTo(s.sx, s.sy)));
      c.closePath();
      c.fill();
      c.stroke();
      if (p.reason) {
        const m = pr(p.x, g.heightAt(p.x, p.z) + 0.6, p.z);
        c.fillStyle = 'rgba(255,255,255,.95)';
        c.font = 'bold 15px sans-serif';
        c.textAlign = 'center';
        c.fillText('✕', m.sx, m.sy + 5);
      }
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
      let pv: KitPreview | null = null;
      if (building && panelOk) {
        const b = st.build;
        if (kit) {
          pv = previewKit(st, kit, b.ghostX, b.ghostZ, b.rot, b.mat, { heightAt: g.heightAt, waterLevel: g.waterLevel });
          why = reasonText(pv, LANDMARK_CLEAR_R);
        } else {
          const lm = nearLandmark(st, b.ghostX, b.ghostZ);
          if (lm) why = L(`✨ Рядом памятное место: в ${LANDMARK_CLEAR_R} м строить нельзя`, `✨ A landmark is near: no building within ${LANDMARK_CLEAR_R} m`);
          else if (!b.canPlace) why = L('Здесь поставить нельзя: занято, склон или вода', 'Cannot place here: blocked, steep or water');
        }
      }
      lastPreview = pv;
      lastKey = pv ? `${kit}|${Math.round(st.build.ghostX / 2)}|${Math.round(st.build.ghostZ / 2)}|${Math.round(st.build.rot * 10)}` : '';
      if (confirmKey && (confirmKey !== lastKey || Date.now() > confirmUntil || !pv?.ok)) confirmKey = '';
      const failing = !!pv && !pv.ok;
      reason.classList.toggle('bad', failing);
      reason.classList.toggle('warn', !!pv && pv.ok && !!why);
      if (why !== reason.textContent) reason.textContent = why;
      reason.hidden = !why;

      if (kit && panelOk && pr && pv) {
        canvas.hidden = false;
        drawFootprint(g, pr, pv);
      } else if (!canvas.hidden) {
        canvas.hidden = true;
      }

      const showBar = !!kit && !st.panel;
      bar.hidden = !showBar;
      // G145: one-session tip above the kit bar so Place→Confirm is obvious
      if (showBar && !kitTipShown) {
        kitTip.hidden = false;
        kitTip.textContent = L(
          'Зелёный контур — можно. «Поставить», затем «Подтвердить». ✕ отменяет.',
          'Green outline — OK. Place, then Confirm. ✕ cancels.',
        );
        kitTipShown = true;
        try {
          sessionStorage.setItem('tf.kitbarTip', '1');
        } catch {
          /* ignore */
        }
      } else if (!showBar) {
        kitTip.hidden = true;
      }
      if (showBar) {
        const confirming = !!confirmKey;
        barName.innerHTML = esc(kitName(kit!));
        barCost.textContent = pv ? (confirming ? L('Спишется: ', 'You pay: ') : L('Цена: ', 'Cost: ')) + costText(pv.cost) : '';
        bPlace!.textContent = confirming ? `✔ ${L('Подтвердить', 'Confirm')}` : L('Поставить', 'Place');
        bPlace!.classList.toggle('lack', !pv?.ok);
        bBack!.hidden = !confirming;
        bBack!.textContent = L('Назад', 'Back');
        bRot!.textContent = `⟳ ${L('Повернуть', 'Rotate')}`;
      }
    },
  };
}
