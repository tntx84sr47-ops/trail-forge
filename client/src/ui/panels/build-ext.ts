/**
 * T-23 W1 client: extra blocks inside the hud's build panel — who may use the piece next to you (access toggle),
 * the blueprint kit picker (price, footprint, "place whole structure") and the "who did what" change log.
 * The hud rebuilds the panel on its own clicks, so this is idempotent and re-applied from update().
 */
import type { Game, PlacedBuild } from '@shared/types.ts';
import { isPlayerBuilt } from '@shared/building.ts';
import { BLUEPRINTS, BLUEPRINT_IDS, blueprintCost } from '@shared/blueprints.ts';
import { accessOf, can, type Access } from '@shared/rights.ts';
import { gi } from '../gicon';
import { ACCESS_ICON, accessLabel } from './crate-ui.ts';
import { L, esc, loc, memberName, nameOf } from './text.ts';
import { rightsView } from './rights-view.ts';

const KIT_NAME: Record<string, [string, string]> = {
  house: ['Дом', 'House'],
  warehouse: ['Склад', 'Warehouse'],
  field: ['Поле', 'Field'],
  well: ['Колодец', 'Well'],
  workshop: ['Мастерская', 'Workshop'],
  forge: ['Кузница', 'Forge'],
  palisade: ['Частокол', 'Palisade'],
  gate: ['Ворота', 'Gate'],
  tower: ['Башня', 'Tower'],
  market: ['Рынок', 'Market'],
  hall: ['Ратуша', 'Hall'],
  hearth: ['Очаг', 'Hearth'],
  shrine: ['Святилище', 'Shrine'],
  pier: ['Пирс', 'Pier'],
};
export const kitName = (id: string): string => KIT_NAME[id]?.[loc() === 'ru' ? 0 : 1] ?? id.replace(/_/g, ' ');

let armed: string | null = null;
let armedAt = 0;
/** The blueprint the player picked (the footprint overlay and the "place" bar read it). */
export const armedKit = (): string | null => armed;
export function disarmKit(): void {
  armed = null;
}
export const armedAge = (): number => (armed ? Date.now() - armedAt : 0);

export function costText(cost: Partial<Record<string, number>>): string {
  return Object.entries(cost)
    .map(([k, v]) => `${v} ${nameOf(k)}`)
    .join(', ');
}

function have(g: Game, id: string): number {
  return g.state.inventory.find((s) => s.id === id)?.qty ?? 0;
}

function footprintSvg(id: string): string {
  const bp = BLUEPRINTS[id] ?? [];
  if (!bp.length) return '';
  const xs = bp.map((p) => p.x);
  const zs = bp.map((p) => p.z);
  const minX = Math.min(...xs) - 1;
  const minZ = Math.min(...zs) - 1;
  const w = Math.max(...xs) - minX + 1;
  const h = Math.max(...zs) - minZ + 1;
  const rects = bp.map((p) => `<rect x="${p.x - 0.9 - minX}" y="${p.z - 0.9 - minZ}" width="1.8" height="1.8" rx=".25"/>`).join('');
  return `<svg class="w1-fp" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" aria-hidden="true">${rects}</svg>`;
}

function ago(g: Game, t: number): string {
  const s = Math.max(0, Math.round(g.state.simTime - t));
  if (s < 20) return L('только что', 'just now');
  if (s < 3600) return L(`${Math.max(1, Math.round(s / 60))} мин назад`, `${Math.max(1, Math.round(s / 60))} min ago`);
  return L(`${Math.round(s / 3600)} ч назад`, `${Math.round(s / 3600)} h ago`);
}

function logLine(g: Game, e: { t: number; pid: string; act: string; target: string; detail?: string }): string {
  const who = memberName(g.state, e.pid);
  const what = nameOf(e.target);
  const m = /^(.+)×(\d+)$/.exec(e.detail ?? '');
  const item = m ? `${nameOf(m[1]!)} ×${m[2]}` : (e.detail ?? '');
  let text: string;
  switch (e.act) {
    case 'put':
      text = L(`${who} положил: ${item} → ${what}`, `${who} put ${item} into ${what}`);
      break;
    case 'take':
      text = L(`${who} взял: ${item} ← ${what}`, `${who} took ${item} from ${what}`);
      break;
    case 'access':
      text = L(`${who} сменил доступ: ${what} → ${accessLabel(e.detail as Access)}`, `${who} set ${what} to ${accessLabel(e.detail as Access)}`);
      break;
    case 'kit':
      text = L(`${who} поставил набор: ${kitName(e.target)} (${e.detail ?? ''})`, `${who} placed a ${kitName(e.target)} kit (${e.detail ?? ''})`);
      break;
    case 'demolish':
      text = L(`${who} снёс: ${what}`, `${who} demolished ${what}`);
      break;
    case 'lock':
    case 'unlock':
      text = e.act === 'lock' ? L(`${who} запер: ${what}`, `${who} locked ${what}`) : L(`${who} отпер: ${what}`, `${who} unlocked ${what}`);
      break;
    default:
      text = `${who}: ${e.act} ${what}`;
  }
  return `<li><span>${esc(text)}</span><time>${esc(ago(g, e.t))}</time></li>`;
}

export function nearestOwnPiece(g: Game): PlacedBuild | undefined {
  const me = g.state.player.position;
  return g.state.builds
    .filter((b) => isPlayerBuilt(b) && Math.hypot(b.x - me.x, b.z - me.z) <= 4.5)
    .sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
}

export interface BuildExt {
  update(game: Game): void;
}

export function mountBuildExt(panelEl: HTMLElement, getGame: () => Game): BuildExt {
  let sigAccess = '';
  let sigKits = '';

  panelEl.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const g = getGame();
    const acc = el.closest('[data-w1-acc]') as HTMLElement | null;
    if (acc) {
      const uid = acc.dataset.uid!;
      g.command({ type: 'buildAccess', uid, access: acc.dataset.w1Acc as Access });
      sigAccess = '';
      return;
    }
    const kit = el.closest('[data-w1-kit]') as HTMLElement | null;
    if (kit) {
      const id = kit.dataset.w1Kit!;
      armed = armed === id ? null : id;
      armedAt = Date.now();
      if (armed && !g.state.build.selected) g.command({ type: 'buildSelect', id: 'foundation' });
      sigKits = '';
      return;
    }
    if (el.closest('[data-w1-place]') && armed) {
      g.command({ type: 'buildKit', id: armed });
      return;
    }
    if (el.closest('[data-w1-rot]')) {
      g.command({ type: 'buildRotate' });
      return;
    }
    if (el.closest('[data-ba="cancel"]')) armed = null;
  });

  function accessBlock(g: Game, scroll: HTMLElement): void {
    let box = scroll.querySelector(':scope > #w1-access') as HTMLElement | null;
    if (!box) {
      box = document.createElement('div');
      box.id = 'w1-access';
      box.className = 'w1-accbox';
      const near = scroll.querySelector(':scope > .build-near');
      if (near) near.after(box);
      else scroll.prepend(box);
      sigAccess = '';
    }
    const piece = nearestOwnPiece(g);
    const next = piece ? [piece.uid, accessOf(piece), piece.owner ?? '', can(rightsView(g.state), g.state.activeId, 'setAccess', piece), loc()].join('|') : 'none|' + loc();
    if (next === sigAccess) return;
    sigAccess = next;
    if (!piece) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const cur = accessOf(piece);
    const ok = can(rightsView(g.state), g.state.activeId, 'setAccess', piece);
    const owner = piece.owner ? memberName(g.state, piece.owner) : L('ничей', 'nobody');
    box.innerHTML = `
      <div class="w1-acc-head"><b>${L('Кто может пользоваться', 'Who can use it')}</b><small>${L('Владелец', 'Owner')}: ${esc(owner)}</small></div>
      <div class="w1-seg">${(['personal', 'family', 'public'] as Access[])
        .map((a) => `<button type="button" class="${cur === a ? 'on' : ''}" data-w1-acc="${a}" data-uid="${piece.uid}" ${ok ? '' : 'disabled'}>${ACCESS_ICON[a]} ${esc(accessLabel(a))}</button>`)
        .join('')}</div>
      ${ok ? '' : `<small class="w1-note">${L('Менять доступ может только владелец', 'Only the owner can change access')}</small>`}`;
  }

  function kitBlock(g: Game, scroll: HTMLElement): void {
    let box = scroll.querySelector(':scope > #w1-kits') as HTMLElement | null;
    if (!box) {
      box = document.createElement('div');
      box.id = 'w1-kits';
      box.className = 'w1-kits';
      scroll.appendChild(box);
      sigKits = '';
    }
    const mat = g.state.build.mat;
    const log = (g.state.changeLog ?? []).slice(-20).reverse();
    const next = [
      armed ?? '',
      mat,
      loc(),
      Math.round(g.state.build.rot * 10),
      armed ? Object.keys(blueprintCost(armed, mat)).map((k) => `${k}${have(g, k)}`).join(',') : '',
      log.map((e) => `${e.t}${e.pid}${e.act}${e.detail ?? ''}`).join(','),
      Math.floor(g.state.simTime / 20),
    ].join('|');
    if (next === sigKits) return;
    sigKits = next;
    const keepRow = box.querySelector('.w1-kitrow')?.scrollLeft ?? 0;
    const cost = armed ? blueprintCost(armed, mat) : {};
    const afford = Object.entries(cost).every(([k, v]) => have(g, k) >= (v ?? 0));
    // G145: discoverability tip — pick kit → close sheet → green ghost → Place → Confirm
    box.innerHTML = `
      <p class="w1-note tf-build-tip" id="tf-build-tip" data-g145="1">${L(
        'Как в выживалках: выберите деталь или набор → закройте панель → тяните палец по земле (зелёный/красный контур) → «Поставить». Крафт палатки/хижины тоже открывает этот режим.',
        'Like Rust: pick a piece or kit → close the sheet → drag on the ground (green/red ghost) → Place. Crafting a tent/cabin opens the same aim mode.',
      )}</p>
      <h4>${L('Постройки целиком', 'Whole structures')}</h4>
      <div class="w1-kitrow">${BLUEPRINT_IDS.map((id) => `<button type="button" class="w1-kit${armed === id ? ' on' : ''}" data-w1-kit="${id}"><b>${esc(kitName(id))}</b><small>${BLUEPRINTS[id]!.length} ${L('дет.', 'pcs')}</small></button>`).join('')}</div>
      ${
        armed
          ? `<div class="w1-kitinfo">${footprintSvg(armed)}
              <div class="w1-price">${Object.entries(cost)
                .map(([k, v]) => `<span class="${have(g, k) >= (v ?? 0) ? 'ok' : 'lack'}">${gi(k)}${have(g, k)}/${v}</span>`)
                .join('')}</div>
              <div class="w1-kitbtns"><button type="button" class="w1-place${afford ? '' : ' lack'}" data-w1-place>${L('Поставить', 'Place')} ${esc(kitName(armed))}</button><button type="button" data-w1-rot>⟳ ${L('Повернуть', 'Rotate')}</button></div>
              <small class="w1-note">${L('Закройте панель — снизу появится полоска «Поставить». Контур на земле: зелёный можно, красный нельзя.', 'Close the sheet — a Place bar appears at the bottom. Ground outline: green OK, red no.')}</small>
            </div>`
          : `<small class="w1-note">${L('Выберите набор — потом закройте панель и подойдите к месту.', 'Pick a kit, then close the sheet and walk to the spot.')}</small>`
      }
      <h4>${L('Кто что делал', 'Who did what')}</h4>
      <ul class="w1-log">${log.length ? log.map((e) => logLine(g, e)).join('') : `<li class="none">${L('Пока ничего', 'Nothing yet')}</li>`}</ul>`;
    const row = box.querySelector('.w1-kitrow');
    if (row) row.scrollLeft = keepRow;
  }

  return {
    update(g) {
      if (g.state.panel !== 'build') {
        sigAccess = '';
        sigKits = '';
        return;
      }
      const scroll = panelEl.querySelector('.pn-scroll') as HTMLElement | null;
      if (!scroll) return;
      accessBlock(g, scroll);
      kitBlock(g, scroll);
    },
  };
}
