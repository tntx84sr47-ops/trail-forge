import type { GameState, InvStack } from '@shared/types.ts';
import { itemMax } from '@shared/repair.ts';
import { wearState } from '@shared/quality.ts';
import { getLocale } from '../i18n';
import { itemIco } from './gicon';

const rows = ['axe', 'pick', 'trail_boots', 'ranger_bag'];
const copy = {
  en: { grade: ['Standard', 'Fine', 'Superior', 'Masterwork', 'Legendary'], condition: 'Durability', broken: 'Broken' },
  ru: { grade: ['Обычное', 'Добротное', 'Отличное', 'Мастерское', 'Легендарное'], condition: 'Прочность', broken: 'Сломано' },
};

type EquipmentView = Pick<InvStack, 'id' | 'g' | 'dur'>;

export function equipmentIcon(item: EquipmentView): string {
  const row = rows.indexOf(item.id);
  if (row < 0) return itemIco(item.id);
  const grade = item.g ?? 0;
  const label = copy[getLocale()].grade[grade];
  const sheet = import.meta.env.BASE_URL + 'art/items/equipment-quality.svg';
  return `<span class="gi" role="img" aria-label="${label}" style="background-image:url('${sheet}');background-size:500% 400%;background-repeat:no-repeat;background-position:${grade * 25}% ${row * 100 / 3}%"></span>`;
}

export function equipmentCondition(item: EquipmentView, tools: GameState['toolDurability']): string {
  if (!rows.includes(item.id)) return '';
  const grade = item.g ?? 0;
  const words = copy[getLocale()];
  const isTool = item.id === 'axe' || item.id === 'pick';
  const durability = item.dur ?? (isTool ? tools[item.id] : undefined);
  const label = words.grade[grade];
  if (durability === undefined) return `<p class="muted">${label}</p>`;
  const max = item.dur === undefined && isTool ? 100 : itemMax(item.id, grade);
  const value = Math.max(0, Math.min(max, durability));
  const broken = wearState(value, max) === 'broken' ? ' · ' + words.broken : '';
  return `<p class="muted">${label} · ${words.condition} ${value}/${max}${broken} <meter aria-label="${words.condition}" min="0" max="${max}" value="${value}" low="${max * 0.25}" optimum="${max}"></meter></p>`;
}
