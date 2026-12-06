/**
 * G172: World / Party chat tabs (offline + online-ready).
 * World = all · Party = family/party channel.
 */
export type ChatTab = 'world' | 'party';

export interface ChatLine {
  from: string;
  text: string;
  t: number;
  ch?: ChatTab;
}

export function normalizeChatTab(ch: string | null | undefined): ChatTab {
  return ch === 'party' ? 'party' : 'world';
}

/** Lines for the active tab (legacy lines without ch count as world). */
export function filterChatLog(log: readonly ChatLine[], tab: ChatTab): ChatLine[] {
  return log.filter((m) => normalizeChatTab(m.ch) === tab);
}

export function chatTabLabel(tab: ChatTab, ru: boolean): string {
  if (tab === 'party') return ru ? 'Отряд' : 'Party';
  return ru ? 'Мир' : 'World';
}
