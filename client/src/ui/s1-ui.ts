/* S1 in the world: free chat (All / Family / whispers, mute, block, report) and the owner's world menu.
   Own DOM layer, independent of the game panels. Texts: data/story/start.json. */
import './s1-ui.css';
import { tx, L } from '../start/start-ui';
import { roomLink, type ChatLine, type ChatReportRow, type NetMember, type TfClient } from '../net/tf-client';
import { toNetChat } from '../net/chat-channel.ts';
import { mountWorldCopies, wireWorldCopies } from './world-copies.ts'; // ==== LEAD ==== SAVE-SAFE-1

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

const ERR: Record<string, () => string> = {
  chat_slow: () => tx('chat.slow'),
  pin_wrong: () => L('Неверный PIN', 'Wrong PIN'),
  pin_format: () => tx('owner.pin_set'),
  pin_needed: () => tx('owner.pin_set'),
  host_only: () => L('Это может только владелец мира', 'Only the world owner can do this'),
  no_such_player: () => L('Игрок не найден', 'Player not found'),
  no_copy: () => L('Этой копии мира больше нет', 'This world copy is gone'), // ==== LIVEOPS ==== W2-05
  copy_unreadable: () => L('Копия повреждена — мир оставлен как есть', 'The copy is damaged — the world is left as it is'), // ==== LIVEOPS ==== W2-05
};

interface Lists {
  muted: string[];
  blocked: string[];
}

export interface S1Ui {
  openChat(): void;
  openWorld(): void;
  /** Unread count, for tests and the badge. */
  unread(): number;
}

export function mountS1Ui(o: { parent: HTMLElement; net: TfClient; store: Pick<Storage, 'getItem' | 'setItem'> }): S1Ui {
  const { net } = o;
  const key = 'tf_chat_lists';
  const lists: Lists = (() => {
    try {
      const j = JSON.parse(o.store.getItem(key) ?? 'null') as Lists | null;
      return { muted: j?.muted ?? [], blocked: j?.blocked ?? [] };
    } catch {
      return { muted: [], blocked: [] };
    }
  })();
  const saveLists = () => o.store.setItem(key, JSON.stringify(lists));
  const hidden = (id: string) => lists.muted.includes(id) || lists.blocked.includes(id);
  const nameOf = (id: string) => net.room?.members.find((m) => m.id === id)?.name ?? '?';
  const me = () => net.playerId ?? '';
  const iAmGuest = () => !!net.room?.members.find((m) => m.id === me())?.guest;

  const toastEl = el('div', 's1-toast');
  toastEl.hidden = true;
  let toastT: ReturnType<typeof setTimeout> | undefined;
  const toast = (text: string) => {
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => (toastEl.hidden = true), 2600);
  };

  /* ---------- chat ---------- */
  const btn = el('button', 's1-fab');
  btn.id = 's1-chat-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label', tx('chat.title'));
  btn.innerHTML = '<span aria-hidden="true">\u{1F4AC}</span><i id="s1-badge" hidden></i>';
  btn.hidden = true;
  const badge = btn.querySelector<HTMLElement>('i')!;

  const chat = el('div', 's1-sheet');
  chat.id = 's1-chat';
  chat.hidden = true;
  const head = el('div', 's1-head');
  head.appendChild(el('h3', '', tx('chat.title')));
  const x = el('button', 's1-x', '\u2715');
  x.type = 'button';
  x.id = 's1-chat-x';
  head.appendChild(x);
  const tabs = el('div', 's1-tabs');
  const tabAll = el('button', 's1-tab on', tx('chat.all'));
  const tabFam = el('button', 's1-tab', tx('chat.family'));
  tabAll.type = tabFam.type = 'button';
  tabAll.id = 's1-tab-all';
  tabFam.id = 's1-tab-family';
  tabs.append(tabAll, tabFam);
  const log = el('div', 's1-log');
  log.id = 's1-log';
  const sheet = el('div', 's1-actions');
  sheet.hidden = true;
  const whisperBar = el('div', 's1-whisper');
  whisperBar.hidden = true;
  const form = el('form', 's1-form');
  const input = el('input', 's1-input');
  input.id = 's1-input';
  input.type = 'text';
  input.maxLength = 200;
  input.placeholder = tx('chat.placeholder');
  input.autocomplete = 'off';
  input.enterKeyHint = 'send';
  const send = el('button', 's1-send', tx('chat.send'));
  send.type = 'submit';
  send.id = 's1-send';
  form.append(input, send);
  chat.append(head, tabs, log, sheet, whisperBar, form);

  let tab: 'all' | 'family' = 'all';
  let whisperTo: string | null = null;
  let unread = 0;
  let open = false;

  const showBadge = () => {
    badge.hidden = unread === 0;
    badge.textContent = String(Math.min(unread, 9));
  };
  const lineVisible = (l: ChatLine) => {
    if (l.ch === 'whisper') return true;
    if (tab === 'family') return l.ch === 'family';
    return l.ch !== 'family';
  };
  const renderLog = () => {
    log.replaceChildren();
    for (const l of net.chatLog) {
      if (!lineVisible(l) || (l.from !== me() && hidden(l.from))) continue;
      const row = el('div', `s1-line ch-${l.ch}${l.from === me() ? ' mine' : ''}`);
      const who = el('button', 's1-who', l.from === me() ? L('Вы', 'You') : nameOf(l.from));
      who.type = 'button';
      who.dataset.id = l.from;
      if (l.from !== me()) who.onclick = () => openActions(l.from);
      if (l.ch === 'whisper') {
        row.appendChild(el('i', 's1-wtag', l.from === me() ? `\u2192 ${nameOf(l.to ?? '')}` : tx('chat.whisper')));
      }
      row.append(who, el('span', 's1-text', ' ' + l.text));
      log.appendChild(row);
    }
    log.scrollTop = log.scrollHeight;
  };

  function openActions(id: string) {
    sheet.replaceChildren();
    sheet.appendChild(el('b', '', nameOf(id)));
    const add = (label: string, id2: string, fn: () => void) => {
      const b = el('button', 's1-act', label);
      b.type = 'button';
      b.dataset.act = id2;
      b.onclick = () => {
        sheet.hidden = true;
        fn();
      };
      sheet.appendChild(b);
    };
    add(tx('chat.whisper'), 'whisper', () => {
      whisperTo = id;
      renderWhisper();
      input.focus();
    });
    add(tx('chat.mute'), 'mute', () => {
      if (!lists.muted.includes(id)) lists.muted.push(id);
      saveLists();
      renderLog();
    });
    add(tx('chat.block'), 'block', () => {
      if (!lists.blocked.includes(id)) lists.blocked.push(id);
      saveLists();
      renderLog();
    });
    add(tx('chat.report'), 'report', () => {
      net.reportPlayer(id, '');
      toast(L('Жалоба отправлена владельцу мира', 'Report sent to the world owner'));
    });
    const close = el('button', 's1-act ghost', '\u2715');
    close.type = 'button';
    close.onclick = () => (sheet.hidden = true);
    sheet.appendChild(close);
    sheet.hidden = false;
  }
  function renderWhisper() {
    whisperBar.hidden = !whisperTo;
    whisperBar.replaceChildren();
    if (whisperTo) {
      whisperBar.append(el('span', '', `${tx('chat.whisper')}: ${nameOf(whisperTo)}`));
      const c = el('button', 's1-act ghost', '\u2715');
      c.type = 'button';
      c.onclick = () => {
        whisperTo = null;
        renderWhisper();
      };
      whisperBar.appendChild(c);
    }
  }
  const setTab = (t: 'all' | 'family') => {
    tab = t;
    tabAll.classList.toggle('on', t === 'all');
    tabFam.classList.toggle('on', t === 'family');
    renderLog();
  };
  tabAll.onclick = () => setTab('all');
  tabFam.onclick = () => setTab('family');
  form.onsubmit = (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    if (whisperTo) net.sendChat(text, 'whisper', whisperTo);
    else {
      // G181: World/Party HUD language → net all/family
      const hud = tab === 'family' && !iAmGuest() ? 'party' : 'world';
      net.sendChat(text, toNetChat(hud));
    }
    input.value = '';
  };
  const openChat = () => {
    open = true;
    chat.hidden = false;
    world.hidden = true;
    unread = 0;
    showBadge();
    tabFam.hidden = iAmGuest();
    renderLog();
  };
  const closeChat = () => {
    open = false;
    chat.hidden = true;
    input.blur();
  };
  btn.onclick = () => (open ? closeChat() : openChat());
  x.onclick = closeChat;

  /* ---------- owner world menu ---------- */
  const world = el('div', 's1-sheet');
  world.id = 's1-world';
  world.hidden = true;
  let reports: ChatReportRow[] | null = null;
  let note = '';
  let confirmDelete = false;

  const isOwner = () => !!net.room && net.room.host === me();
  const renderWorld = () => {
    world.replaceChildren();
    const room = net.room;
    const h = el('div', 's1-head');
    h.appendChild(el('h3', '', room ? room.name || tx('owner.members') : ''));
    const wx = el('button', 's1-x', '\u2715');
    wx.type = 'button';
    wx.id = 's1-world-x';
    wx.onclick = () => (world.hidden = true);
    h.appendChild(wx);
    const body = el('div', 's1-body');
    world.append(h, body);
    if (!room) return;
    const owner = isOwner();
    body.appendChild(el('div', 's1-code', room.code));
    const share = el('button', 's1-act primary', tx('join.share'));
    share.type = 'button';
    share.id = 's1-share';
    share.onclick = () => {
      const url = roomLink(location, room.code);
      const text = L(`Заходи в наш мир! Код: ${room.code}`, `Join our world! Code: ${room.code}`);
      if (typeof navigator.share === 'function') navigator.share({ title: 'Trail Frontier', text, url }).catch(() => {});
      else navigator.clipboard?.writeText(url).then(() => toast(L('Ссылка скопирована', 'Link copied')), () => {});
    };
    body.appendChild(share);
    body.appendChild(el('h4', '', tx('owner.members')));
    const ul = el('ul', 's1-members');
    for (const m of room.members as NetMember[]) {
      const li = el('li', 's1-member');
      li.dataset.id = m.id;
      li.appendChild(el('span', 'dot ' + (m.online ? 'on' : 'off')));
      li.appendChild(el('b', '', m.name + (m.id === room.host ? '  \u2605' : '') + (m.id === me() ? `  (${L('вы', 'you')})` : '')));
      if (owner && m.id !== me()) {
        const k = el('button', 's1-act sm', tx('owner.kick'));
        k.type = 'button';
        k.dataset.kick = m.id;
        k.onclick = () => net.kick(m.id);
        li.appendChild(k);
      }
      ul.appendChild(li);
    }
    body.appendChild(ul);
    if (owner) {
      const pin = el('input', 's1-input');
      pin.id = 's1-pin';
      pin.type = 'password';
      pin.inputMode = 'numeric';
      pin.maxLength = 4;
      pin.placeholder = room.hasPin ? tx('owner.pin_enter') : tx('owner.pin_set');
      pin.oninput = () => (pin.value = pin.value.replace(/\D/g, '').slice(0, 4));
      body.appendChild(pin);
      const row = el('div', 's1-row');
      const setPin = el('button', 's1-act sm', room.hasPin ? L('Сменить PIN (нужен старый)', 'Change PIN (old one needed)') : L('Задать PIN', 'Set PIN'));
      setPin.type = 'button';
      setPin.id = 's1-setpin';
      const newPin = el('input', 's1-input');
      newPin.id = 's1-newpin';
      newPin.type = 'password';
      newPin.inputMode = 'numeric';
      newPin.maxLength = 4;
      newPin.placeholder = L('Новый PIN', 'New PIN');
      newPin.oninput = () => (newPin.value = newPin.value.replace(/\D/g, '').slice(0, 4));
      setPin.onclick = () => {
        if (!/^\d{4}$/.test(newPin.value)) return toast(tx('owner.pin_set'));
        net.setPin(newPin.value, room.hasPin ? pin.value : undefined);
        newPin.value = '';
        pin.value = '';
      };
      row.append(newPin, setPin);
      body.appendChild(row);

      const filt = el('button', `s1-act ${room.filter === false ? '' : 'on'}`, `${tx('chat.filter')}: ${room.filter === false ? L('выкл', 'off') : L('вкл', 'on')}`);
      filt.type = 'button';
      filt.id = 's1-filter';
      filt.onclick = () => net.setFilter(room.filter === false, room.hasPin ? pin.value : undefined);
      body.appendChild(filt);

      const rep = el('button', 's1-act', L('Жалобы игроков', 'Player reports'));
      rep.type = 'button';
      rep.id = 's1-reports-btn';
      rep.onclick = () => net.fetchReports();
      body.appendChild(rep);
      if (reports) {
        const rl = el('ul', 's1-reports');
        if (!reports.length) rl.appendChild(el('li', '', L('Жалоб нет', 'No reports')));
        for (const r of reports) {
          const li = el('li', '', `${nameOf(r.by)} \u2192 ${nameOf(r.about)}: ${r.evidence.slice(-2).join(' / ')}`);
          rl.appendChild(li);
        }
        body.appendChild(rl);
      }

      mountWorldCopies(body, net, room.code, () => (room.hasPin && /^\d{4}$/.test(pin.value) ? pin.value : undefined), toast, renderWorld); // ==== LEAD ==== SAVE-SAFE-1
      const del = el('button', 's1-act danger', confirmDelete ? tx('owner.delete_confirm') : tx('owner.delete_world'));
      del.type = 'button';
      del.id = 's1-delete';
      del.onclick = () => {
        if (!confirmDelete) {
          confirmDelete = true;
          renderWorld();
          return;
        }
        if (room.hasPin && !/^\d{4}$/.test(pin.value)) return toast(tx('owner.pin_enter'));
        net.deleteWorld(room.code, room.hasPin ? pin.value : undefined);
        confirmDelete = false;
      };
      body.appendChild(del);
    }
    if (note) body.appendChild(el('div', 's1-bad', note));
  };
  const openWorld = () => {
    closeChat();
    world.hidden = false;
    confirmDelete = false;
    note = '';
    renderWorld();
  };

  /* ---------- wiring ---------- */
  wireWorldCopies(net, () => net.room?.code ?? null, toast, () => { if (!world.hidden) renderWorld(); }); // ==== LEAD ==== SAVE-SAFE-1
  net.on((e) => {
    if (e.k === 'room') {
      btn.hidden = !e.room;
      if (!world.hidden) renderWorld();
      if (!e.room) {
        closeChat();
        world.hidden = true;
      }
    } else if (e.k === 'chatHistory') {
      if (open) renderLog();
    } else if (e.k === 'chat') {
      if (e.line.from !== me() && !hidden(e.line.from)) {
        if (open) renderLog();
        else {
          unread++;
          showBadge();
          toast(`${nameOf(e.line.from)}: ${e.line.text}`);
        }
      } else if (e.line.from === me() && open) renderLog();
    } else if (e.k === 'reports') {
      reports = e.list;
      if (!world.hidden) renderWorld();
    } else if (e.k === 'reported') {
      toast(L('Жалоба принята', 'Report received'));
    } else if (e.k === 'error' && ERR[e.code]) {
      toast(ERR[e.code]!());
    }
  });
  if (net.room) btn.hidden = false;
  o.parent.append(btn, chat, world, toastEl);

  return { openChat, openWorld, unread: () => unread };
}
