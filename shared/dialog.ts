/** Native RPG dialog + diplomacy helpers. */
import type { GameState, NpcState } from './types.ts';
import type { VillageState, StockKey } from './villages/types.ts';
import { specFor, sellableAmount, unitPrice } from './economy.ts';
import { addItem, takeItem, itemQty } from './inventory.ts';

export type DialogTab =
  | 'root'
  | 'trade'
  | 'hire'
  | 'peace'
  | 'war'
  | 'gift'
  | 'info'
  | 'quests'
  | 'closed';

export interface DialogOffer {
  give: Partial<Record<string, number>>;
  take: Partial<Record<string, number>>;
}

export interface DialogState {
  npcId: string;
  villageId: string;
  tab: DialogTab;
  lineKey: string;
  offer: DialogOffer;
  giftItem: string | null;
  hireDays: number;
  questId: string | null;
}

export interface VillageDiplomacy {
  stance: 'neutral' | 'peace' | 'ally' | 'war';
  relation: number;
}

const LINES = {
  greet: [
    { ru: 'Здравствуй, путник. Чем могу помочь?', en: 'Hello, traveler. How can I help?' },
    { ru: 'Ты на землях нашей деревни. Говори.', en: 'You walk our lands. Speak.' },
    { ru: 'Ходишь тихо — это хорошо. Что нужно?', en: 'You walk quietly — good. What do you need?' },
  ],
  child: [
    { ru: '*машет и убегает*', en: '*waves and runs off*' },
    { ru: 'Я не могу говорить! Спроси взрослых!', en: "I can't talk! Ask the adults!" },
  ],
  elderOnly: [
    { ru: 'Мир и войну решает староста. Он у очага.', en: 'Peace and war are for the elder. By the hearth.' },
    { ru: 'Я не решаю такие дела. Найди старосту.', en: "That's not for me. Find the elder." },
  ],
  trade: [
    { ru: 'Смотри, что есть на складе. Торгуем честно.', en: 'See our stock. We trade fair.' },
  ],
  hire: [
    { ru: 'Работать могу, если заплатите тем, чего нам не хватает.', en: "I'll work if you pay what we lack." },
  ],
  war: [
    { ru: 'Война — серьёзно. Торговля закроется, будут набеги.', en: 'War is grave. Trade closes; raids follow.' },
  ],
  peace: [
    { ru: 'Мир возможен, если сердца не в огне.', en: 'Peace is possible if hearts cool.' },
  ],
};

export function pickLine(
  topic: keyof typeof LINES,
  seed: number,
  locale: 'ru' | 'en' = 'ru',
): string {
  const arr = LINES[topic];
  const row = arr[Math.abs(seed) % arr.length]!;
  return locale === 'en' ? row.en : row.ru;
}

export function relationOf(state: GameState, villageId: string): number {
  const v = state.villages.find((x) => x.id === villageId);
  if (!v) return 0;
  return v.relations['player'] ?? 0;
}

export function setRelation(state: GameState, villageId: string, value: number): void {
  const v = state.villages.find((x) => x.id === villageId);
  if (!v) return;
  v.relations['player'] = Math.max(-100, Math.min(100, value));
}

export function stanceOf(state: GameState, villageId: string): VillageDiplomacy['stance'] {
  const r = relationOf(state, villageId);
  const v = state.villages.find((x) => x.id === villageId);
  if (v && (v as VillageState & { atWar?: boolean }).atWar) return 'war';
  if (r >= 60) return 'ally';
  if (r >= -20) return 'peace';
  if (r < -40) return 'war';
  return 'neutral';
}

export function openDialog(_state: GameState, npc: NpcState): DialogState {
  const child = npc.role === 'child' || npc.profession === 'child';
  return {
    npcId: npc.id,
    villageId: npc.villageId,
    tab: child ? 'closed' : 'root',
    lineKey: child ? 'child' : 'greet',
    offer: { give: {}, take: {} },
    giftItem: null,
    hireDays: 3,
    questId: null,
  };
}

export function isElder(npc: NpcState): boolean {
  return npc.role === 'elder' || npc.profession === 'elder';
}

export function hireCostFor(v: VillageState): { key: StockKey; amount: number; days: number } {
  // Pay with what the village lacks most vs reserve
  const keys: StockKey[] = ['food', 'tools', 'wood', 'stone', 'fiber', 'hide'];
  let best: StockKey = 'food';
  let worst = Infinity;
  for (const k of keys) {
    const sell = sellableAmount(v, k);
    if (sell < worst) {
      worst = sell;
      best = k;
    }
  }
  const amount = best === 'tools' ? 5 : best === 'food' ? 20 : 12;
  return { key: best, amount, days: 3 };
}

export function applyGift(
  state: GameState,
  npc: NpcState,
  itemId: string,
): { ok: boolean; delta: number } {
  const v = state.villages.find((x) => x.id === npc.villageId);
  if (!v) return { ok: false, delta: 0 };
  if (!takeItem(state.inventory, itemId as never, 1)) return { ok: false, delta: 0 };
  const value = unitPrice(v, itemId, relationOf(state, v.id), 'sell');
  // Value to THIS village: profile goods worth more
  const spec = specFor(v.id);
  let mul = 1;
  if (spec && (spec.weak as string[]).includes(itemId)) mul = 2.2;
  else if (spec && (spec.profile as string[]).includes(itemId)) mul = 0.6;
  const delta = Math.min(25, Math.round(value * mul * 2));
  if (itemId in v.stock) (v.stock as unknown as Record<string, number>)[itemId] += 1;
  else v.stock.goods += 1;
  setRelation(state, v.id, relationOf(state, v.id) + delta);
  npc.mood = 'care';
  npc.hostile = false;
  return { ok: true, delta };
}

export function applyPeace(state: GameState, villageId: string): { ok: boolean; reason?: string } {
  const r = relationOf(state, villageId);
  if (r < -20) return { ok: false, reason: 'relation' };
  const v = state.villages.find((x) => x.id === villageId);
  if (v) {
    (v as VillageState & { atWar?: boolean }).atWar = false;
    for (const n of state.npcs) {
      if (n.villageId === villageId) {
        n.hostile = false;
        if (n.mood === 'raid') n.mood = 'idle';
      }
    }
  }
  setRelation(state, villageId, Math.max(r, 0));
  return { ok: true };
}

export function applyAlliance(state: GameState, villageId: string): { ok: boolean; reason?: string } {
  const r = relationOf(state, villageId);
  if (r < 60) return { ok: false, reason: 'relation' };
  const v = state.villages.find((x) => x.id === villageId);
  if (v) (v as VillageState & { allied?: boolean }).allied = true;
  setRelation(state, villageId, Math.max(r, 60));
  return { ok: true };
}

export function declareWar(state: GameState, villageId: string): void {
  const v = state.villages.find((x) => x.id === villageId);
  if (v) {
    (v as VillageState & { atWar?: boolean; allied?: boolean }).atWar = true;
    (v as VillageState & { allied?: boolean }).allied = false;
  }
  setRelation(state, villageId, Math.min(relationOf(state, villageId), -50));
  for (const n of state.npcs) {
    if (n.villageId === villageId && n.role !== 'child') {
      n.hostile = true;
      n.mood = 'raid';
    }
  }
}

export function villageInfoText(state: GameState, villageId: string, locale: 'ru' | 'en'): string {
  const v = state.villages.find((x) => x.id === villageId);
  const spec = specFor(villageId);
  if (!v || !spec) return '';
  const name = locale === 'en' ? v.name.en : v.name.ru;
  const notes = locale === 'en' ? spec.notes.en : spec.notes.ru;
  const need = v.project?.need
    ? Object.entries(v.project.need)
        .map(([k, n]) => `${k}:${n}`)
        .join(', ')
    : '—';
  const neighbors = state.villages
    .filter((x) => x.id !== villageId)
    .map((x) => {
      const s = specFor(x.id);
      const rel = v.relations[x.id] ?? 0;
      return `${locale === 'en' ? x.name.en : x.name.ru} (${s?.profile.join('/') ?? '?'}, rel ${rel})`;
    })
    .join('; ');
  if (locale === 'en') {
    return `${name}: ${notes}. Needs: ${need}. Neighbors: ${neighbors}.`;
  }
  return `${name}: ${notes}. Нужды: ${need}. Соседи: ${neighbors}.`;
}

export function acceptQuest(state: GameState, villageId: string): { ok: boolean; text: string } {
  const v = state.villages.find((x) => x.id === villageId);
  if (!v?.project?.need) return { ok: false, text: 'no-quest' };
  const entries = Object.entries(v.project.need).filter(([, n]) => (n ?? 0) > 0);
  if (!entries.length) return { ok: false, text: 'no-quest' };
  const [key, need] = entries[0]!;
  const delivered = v.project.delivered?.[key as StockKey] ?? 0;
  const remain = Math.max(1, (need ?? 1) - delivered);
  state.dialog = state.dialog
    ? { ...state.dialog, questId: `${villageId}:${key}:${remain}` }
    : null;
  state.activeQuest = { villageId, key, remain };
  return {
    ok: true,
    text: `quest:${key}:${remain}`,
  };
}

export function turnInQuest(state: GameState): { ok: boolean } {
  const d = state.dialog;
  if (!d) return { ok: false };
  const aq = state.activeQuest && state.activeQuest.villageId === d.villageId ? state.activeQuest : null;
  if (!d.questId && aq) d.questId = `${aq.villageId}:${aq.key}:${aq.remain}`;
  if (!d.questId) return { ok: false };
  const [, key, remainStr] = d.questId.split(':');
  const remain = Number(remainStr) || 1;
  const k = key as StockKey;
  if (!takeItem(state.inventory, k as never, remain)) return { ok: false };
  const v = state.villages.find((x) => x.id === d.villageId);
  if (!v?.project) return { ok: false };
  v.project.delivered = { ...v.project.delivered, [k]: (v.project.delivered?.[k] ?? 0) + remain };
  if (k in v.stock) v.stock[k] += remain;
  setRelation(state, d.villageId, relationOf(state, d.villageId) + 12);
  d.questId = null;
  state.activeQuest = null;
  return { ok: true };
}

export { itemQty, addItem };
