/**
 * G216: haul approach near/ready → pack-near / pack-ready stings.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS } from '../client/src/audio/bank';
import { packApproachSound } from '../shared/pack-dest-guide.ts';

describe('G216 pack approach audio', () => {
  it('registers pack-near and pack-ready in the bank', () => {
    expect('pack-near' in SOUNDS).toBe(true);
    expect('pack-ready' in SOUNDS).toBe(true);
  });

  it('fires pack-near on travel→near and pack-ready on *→ready', () => {
    expect(packApproachSound('travel', 'near')).toBe('pack-near');
    expect(packApproachSound(null, 'near')).toBe('pack-near');
    expect(packApproachSound('near', 'ready')).toBe('pack-ready');
    expect(packApproachSound('travel', 'ready')).toBe('pack-ready');
    expect(packApproachSound(null, 'ready')).toBe('pack-ready');
  });

  it('stays silent on hold, leave, or travel', () => {
    expect(packApproachSound('near', 'near')).toBeNull();
    expect(packApproachSound('ready', 'ready')).toBeNull();
    expect(packApproachSound('ready', 'near')).toBeNull();
    expect(packApproachSound('near', 'travel')).toBeNull();
    expect(packApproachSound('ready', null)).toBeNull();
    expect(packApproachSound(null, 'travel')).toBeNull();
    expect(packApproachSound('ready', 'travel')).toBeNull();
  });
});
