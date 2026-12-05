/**
 * G21/G21b: nearby P2P exchange chip — exchangeCandidates / Open / Offer (plain + uid) / Confirm / Cancel.
 */
import type { Game, InvStack } from '@shared/types.ts';
import { exchangeCandidates, exchangeOf, partnerOf, EXCHANGE_R } from '@shared/market.ts';
import { gi } from '../gicon';
import { ensureItemsCss, gradeChip, gradeName } from './items-art.ts';
import { L, esc, localToast, nameOf, memberName, txId } from './text.ts';

export interface ExchangeUi {
  update(game: Game): void;
}

function bagPlain(g: Game): { id: string; qty: number }[] {
  const m = new Map<string, number>();
  for (const r of g.state.inventory) {
    if (r.uid) continue;
    m.set(r.id, (m.get(r.id) ?? 0) + r.qty);
  }
  return [...m.entries()].map(([id, qty]) => ({ id, qty })).sort((a, b) => a.id.localeCompare(b.id));
}

function rowLabel(r: InvStack): string {
  const g = r.g ?? 0;
  const dur = r.dur !== undefined ? ` · ${r.dur}` : '';
  return `${nameOf(r.id)} · ${gradeName(g)}${dur}`;
}

function memberDist(g: Game, id: string): number | null {
  const me = g.state.player.position;
  const pos = id === g.state.activeId ? me : g.state.slices[id]?.player.position;
  if (!pos) return null;
  return Math.hypot(pos.x - me.x, pos.z - me.z);
}

export function mountExchangeUi(root: HTMLElement, getGame: () => Game): ExchangeUi {
  ensureItemsCss();
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-exch-chip';
  chip.className = 'tf-exch-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-exch';
  sheet.className = 'tf-exch';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let open = false;
  let sig = '';

  const close = () => {
    open = false;
    sheet.hidden = true;
    sig = '';
  };

  chip.addEventListener('click', () => {
    open = true;
    sheet.hidden = false;
    sig = '';
    render(getGame());
  });

  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-ex]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const act = el.dataset.ex!;
    if (act === 'x') return close();
    if (act === 'invite') {
      const ok = g.command({ type: 'exchangeOpen', with: el.dataset.id!, txId: txId(g.state.activeId) });
      if (!ok) localToast(L('Обмен не открыт', 'Could not open exchange'));
      sig = '';
      return render(g);
    }
    if (act === 'cancel') {
      g.command({ type: 'exchangeCancel', id: el.dataset.id! });
      sig = '';
      return render(g);
    }
    if (act === 'ok') {
      const ok = g.command({ type: 'exchangeConfirm', id: el.dataset.id!, rev: Number(el.dataset.rev) || 0 });
      if (!ok) localToast(L('Не подтверждено', 'Confirm failed'));
      sig = '';
      return render(g);
    }
    if (act === 'add' || act === 'sub') {
      const x = exchangeOf(g.state, g.state.activeId);
      if (!x) return;
      const me = g.state.activeId;
      const mine = { ...(x.offer[me] ?? { coins: 0, items: {} }) };
      const items = { ...mine.items };
      const id = el.dataset.item!;
      const d = act === 'add' ? 1 : -1;
      const n = Math.max(0, (items[id] ?? 0) + d);
      if (n) items[id] = n;
      else delete items[id];
      g.command({ type: 'exchangeOffer', id: x.id, items, coins: mine.coins, uids: mine.uids } as never);
      sig = '';
      return render(g);
    }
    if (act === 'coin') {
      const x = exchangeOf(g.state, g.state.activeId);
      if (!x) return;
      const me = g.state.activeId;
      const mine = x.offer[me] ?? { coins: 0, items: {} };
      const coins = Math.max(0, Math.min(g.state.coins, mine.coins + Number(el.dataset.d || 0)));
      g.command({ type: 'exchangeOffer', id: x.id, items: { ...mine.items }, coins, uids: mine.uids } as never);
      sig = '';
      return render(g);
    }
    if (act === 'uid') {
      const x = exchangeOf(g.state, g.state.activeId);
      if (!x) return;
      const me = g.state.activeId;
      const mine = x.offer[me] ?? { coins: 0, items: {} };
      const uid = el.dataset.id!;
      const on = Number(el.dataset.d) > 0;
      let uids = [...(mine.uids ?? [])].filter((u) => u !== uid);
      if (on) uids.push(uid);
      g.command({ type: 'exchangeOffer', id: x.id, items: { ...mine.items }, coins: mine.coins, uids } as never);
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    if (!open) return;
    const s = g.state;
    const x = exchangeOf(s, s.activeId);
    const cands = exchangeCandidates(s);
    if (!x && cands.length === 0) return close();

    const bagU = s.inventory.filter((r) => !!r.uid);
    const next = JSON.stringify({
      x: x
        ? {
            id: x.id,
            rev: x.rev,
            ok: x.ok,
            offer: x.offer,
            a: x.a,
            b: x.b,
          }
        : null,
      cands,
      coins: s.coins,
      bag: bagPlain(g),
      bagU: bagU.map((r) => [r.uid, r.g, r.dur]),
    });
    if (next === sig) return;
    sig = next;

    if (!x) {
      const rows = cands
        .map((id) => {
          const d = memberDist(g, id);
          const m = d === null ? null : Math.round(d * 10) / 10;
          return `<div class="tf-exch-row" data-cand="${esc(id)}" data-dist="${m ?? ''}">
            <span><b>${esc(memberName(s, id))}</b> · ${m !== null ? `${m} ${L('м', 'm')}` : `≤${EXCHANGE_R} ${L('м', 'm')}`}</span>
            <button type="button" data-ex="invite" data-id="${esc(id)}">${L('Пригласить', 'Invite')}</button>
          </div>`;
        })
        .join('');
      sheet.innerHTML = `
        <div class="tf-exch-head">
          <h3>🤝 ${L('Обмен', 'Exchange')}</h3>
          <span>${L('рядом', 'nearby')}</span>
          <button type="button" class="tf-exch-x" data-ex="x" aria-label="close">✕</button>
        </div>
        <div class="tf-exch-scroll">
          <p class="tf-exch-note">${L('Предложите обмен игроку рядом.', 'Invite a nearby player to trade.')}</p>
          ${rows}
        </div>`;
      return;
    }

    const me = s.activeId;
    const other = partnerOf(x, me);
    const mine = x.offer[me] ?? { coins: 0, items: {} };
    const theirs = x.offer[other] ?? { coins: 0, items: {} };
    const mineUids = mine.uids ?? [];
    const kinds = bagPlain(g)
      .map((k) => {
        const cur = mine.items[k.id] ?? 0;
        return `<div class="tf-exch-row">
          <span>${gi(k.id)} <b>${esc(nameOf(k.id))}</b> · ${k.qty}</span>
          <button type="button" data-ex="sub" data-item="${esc(k.id)}" ${cur > 0 ? '' : 'disabled'}>−</button>
          <b>${cur}</b>
          <button type="button" data-ex="add" data-item="${esc(k.id)}" ${cur < k.qty ? '' : 'disabled'}>+</button>
        </div>`;
      })
      .join('');
    const uniqRows = bagU
      .map((r) => {
        const on = mineUids.includes(r.uid!);
        return `<div class="tf-exch-row uid" data-bag-uid="${esc(r.uid!)}">
          <span>${gi(r.id)} <b>${esc(rowLabel(r))}</b> ${gradeChip(r)}</span>
          <button type="button" data-ex="uid" data-id="${esc(r.uid!)}" data-d="${on ? -1 : 1}">${on ? '−' : '+'}</button>
        </div>`;
      })
      .join('');

    const offerChip = (o: { items: Record<string, number>; coins: number; view?: Array<{ uid: string; id: string; g?: number; dur?: number }> }) => {
      const parts = Object.entries(o.items)
        .filter(([, q]) => q > 0)
        .map(([id, q]) => `${nameOf(id)}×${q}`);
      for (const r of o.view ?? []) {
        parts.push(`${nameOf(r.id)}·g${r.g ?? 0}${r.dur !== undefined ? `/${r.dur}` : ''}`);
      }
      if (o.coins > 0) parts.push(`${o.coins}🪙`);
      return parts.length ? esc(parts.join(', ')) : L('ничего', 'nothing');
    };
    const iOk = !!x.ok[me];
    const theyOk = !!x.ok[other];

    sheet.innerHTML = `
      <div class="tf-exch-head">
        <h3>🤝 ${L('Обмен с', 'Trade with')} ${esc(memberName(s, other))}</h3>
        <span>rev ${x.rev}</span>
        <button type="button" class="tf-exch-x" data-ex="x" aria-label="close">✕</button>
      </div>
      <div class="tf-exch-scroll">
        <div class="tf-exch-cols">
          <div>
            <h4>${L('Вы отдаёте', 'You give')}</h4>
            <p class="tf-exch-offer" data-side="mine">${offerChip(mine)}</p>
            <div class="tf-exch-row">
              <span>${gi('coins') || '🪙'} ${s.coins}</span>
              <button type="button" data-ex="coin" data-d="-5" ${mine.coins > 0 ? '' : 'disabled'}>−5</button>
              <b>${mine.coins}</b>
              <button type="button" data-ex="coin" data-d="5" ${mine.coins + 5 <= s.coins ? '' : 'disabled'}>+5</button>
            </div>
            ${kinds}
            ${uniqRows ? `<h4>${L('Уникальные', 'Uniques')}</h4>${uniqRows}` : ''}
          </div>
          <div>
            <h4>${esc(memberName(s, other))}</h4>
            <p class="tf-exch-offer" data-side="theirs">${offerChip(theirs)}</p>
            <p class="tf-exch-status ${theyOk ? 'ok' : ''}">${
              iOk
                ? L('Ждём их…', 'Waiting for them…')
                : theyOk
                  ? L('Они готовы', 'They are ready')
                  : L('Оба подтверждают', 'Both confirm')
            }</p>
            <button type="button" class="tf-exch-ok" data-ex="ok" data-id="${esc(x.id)}" data-rev="${x.rev}" ${iOk ? 'disabled' : ''}>
              ${L('Подтвердить', 'Confirm')}
            </button>
            <button type="button" data-ex="cancel" data-id="${esc(x.id)}">${L('Отмена', 'Cancel')}</button>
          </div>
        </div>
      </div>`;
  }

  return {
    update(g) {
      const x = exchangeOf(g.state, g.state.activeId);
      const cands = exchangeCandidates(g.state);
      const n = cands.length;
      const show = !!x || n > 0;
      let nearM = 0;
      if (!x && n > 0) {
        const dists = cands.map((id) => memberDist(g, id)).filter((d): d is number => d !== null);
        nearM = dists.length ? Math.round(Math.min(...dists) * 10) / 10 : 0;
      }
      chip.dataset.n = show && !x ? String(n) : '';
      chip.dataset.dist = nearM > 0 ? String(nearM) : '';
      chip.textContent = x
        ? L('Обмен…', 'Trading…')
        : nearM > 0
          ? L(`Обмен (${n}) · ${nearM} м`, `Trade (${n}) · ${nearM} m`)
          : L(`Обмен (${n})`, `Trade (${n})`);
      chip.classList.toggle('live', !!x);
      chip.hidden = !(show && sheet.hidden);
      if (open) {
        if (!show) close();
        else render(g);
      }
    },
  };
}
