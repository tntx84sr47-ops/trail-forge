import { describe, it, expect } from 'vitest';
import { fromNetChat, toNetChat } from '../client/src/net/chat-channel.ts';

describe('G181 chat World/Party ↔ net all/family', () => {
  it('maps HUD tabs to net channels and back', () => {
    expect(toNetChat('world')).toBe('all');
    expect(toNetChat('party')).toBe('family');
    expect(toNetChat('whisper')).toBe('whisper');
    expect(toNetChat('all')).toBe('all');
    expect(toNetChat('family')).toBe('family');
    expect(fromNetChat('all')).toBe('world');
    expect(fromNetChat('family')).toBe('party');
    expect(fromNetChat('whisper')).toBe('whisper');
  });
});
