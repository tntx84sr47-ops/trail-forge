/**
 * G178: when to show the trail lantern in the off-hand.
 * Night / murk hours, and not while a two-handed firearm fills both hands.
 * G189: lantern_week soft-extends dusk/dawn so the calendar event is visible.
 */
export function shouldHoldOffhandLantern(opts: {
  timeOfDay: number;
  rightTool: string | null | undefined;
  lanternWeek?: boolean;
}): boolean {
  const dusk = opts.lanternWeek ? 0.68 : 0.78;
  const dawn = opts.lanternWeek ? 0.28 : 0.22;
  const night = opts.timeOfDay < dawn || opts.timeOfDay > dusk;
  if (!night) return false;
  const t = opts.rightTool ?? '';
  if (t.includes('rifle') || t.includes('gun')) return false;
  return true;
}

export const OFFHAND_LANTERN = 'lantern' as const;
