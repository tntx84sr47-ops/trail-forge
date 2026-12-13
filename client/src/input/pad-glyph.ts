/** A short mark for a standard gamepad button. D-pad is 12–15 (up, down, left, right). */
export function padGlyph(index: number | undefined): string {
  if (index === 12) return '↑';
  if (index === 13) return '↓';
  if (index === 14) return '←';
  if (index === 15) return '→';
  if (index === 0) return 'A';
  if (index === 1) return 'B';
  if (index === 2) return 'X';
  if (index === 3) return 'Y';
  if (index === 4) return 'LB';
  if (index === 5) return 'RB';
  if (index === 6) return 'LT';
  if (index === 7) return 'RT';
  return '';
}
