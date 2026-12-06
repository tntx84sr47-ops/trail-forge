/**
 * G178: when to show the trail lantern in the off-hand.
 * Night / murk hours, and not while a two-handed firearm fills both hands.
 */
export function shouldHoldOffhandLantern(opts: {
  timeOfDay: number;
  rightTool: string | null | undefined;
}): boolean {
  const night = opts.timeOfDay < 0.22 || opts.timeOfDay > 0.78;
  if (!night) return false;
  const t = opts.rightTool ?? '';
  if (t.includes('rifle') || t.includes('gun')) return false;
  return true;
}

export const OFFHAND_LANTERN = 'lantern' as const;
