/** LEAD P0 S-af6846e — the "safe in the Family world" shield on a name plate. Pure.
 *  Child / toddler in a Family room: a shield. A toddler (cannot read): a BIG shield and no level number — the picture is the whole message, no words. */
export type SafePlate = 'none' | 'shield' | 'big';
export function safePlate(mode: string | undefined, kind: string | undefined): SafePlate {
  if (mode !== 'family') return 'none';
  if (kind === 'toddler') return 'big';
  if (kind === 'child') return 'shield';
  return 'none';
}
