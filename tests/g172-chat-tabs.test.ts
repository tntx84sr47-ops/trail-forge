import { describe, it, expect } from 'vitest';
import { filterChatLog, normalizeChatTab, chatTabLabel } from '../client/src/ui/panels/chat-tabs.ts';
import { createGame } from '../shared/create-game.ts';
import { listPhrases } from '../shared/chat.ts';

describe('G172 chat World/Party tabs', () => {
  it('filters world vs party; legacy lines are world', () => {
    const log = [
      { from: 'A', text: 'hi', t: 1 },
      { from: 'B', text: 'party', t: 2, ch: 'party' as const },
      { from: 'C', text: 'all', t: 3, ch: 'world' as const },
    ];
    expect(filterChatLog(log, 'world').map((m) => m.from)).toEqual(['A', 'C']);
    expect(filterChatLog(log, 'party').map((m) => m.from)).toEqual(['B']);
    expect(normalizeChatTab(undefined)).toBe('world');
    expect(chatTabLabel('party', true)).toBe('Отряд');
  });

  it('chatSend stores channel on the log line', () => {
    const g = createGame({ seed: 172 });
    const phrase = listPhrases('ru')[0]!;
    g.command({ type: 'chatSend', text: phrase, ch: 'party' });
    const party = g.state.chatLog.filter((m) => m.ch === 'party');
    expect(party.length).toBeGreaterThanOrEqual(1);
    expect(party[0]!.text).toBe(phrase);
    g.command({ type: 'chatSend', text: phrase, ch: 'world' });
    expect(g.state.chatLog.some((m) => m.ch === 'world')).toBe(true);
  });
});
