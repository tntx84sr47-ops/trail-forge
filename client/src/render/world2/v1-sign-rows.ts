/**
 * WORLD W144 V1-SIGN-TEXT — the sign atlas's rows (pure, no three). The family world's wooden signs (W135 trail signs,
 * W136 fingerposts, W141 giant plaques) share one canvas atlas, a row per board. Each row takes its board's own shape:
 * its pixel height is the atlas width times the board text area's height over its width, so a letter painted round is
 * round on the board (before, every row was 8:1 and boards are ~4.5:1, so letters came out ~1.7x too tall). Very many rows
 * shrink the whole atlas evenly (width and heights) to stay within a phone's texture size.
 */
export const SIGN_ROWS = {
  /** the atlas width (px) when it fits */
  width: 512,
  /** a row's height is kept within these (px, before any shrink) */
  minRow: 24,
  maxRow: 192,
  /** the tallest atlas a phone gets (px) */
  maxH: 4096,
} as const;

export interface SignRows {
  /** atlas width and height (px) */
  W: number;
  H: number;
  /** each row's top and height (px) */
  rows: { y: number; h: number }[];
}

/** Rows for boards whose text areas are these sizes (m): each row as tall as its board's shape asks. */
export function signRows(areas: readonly { w: number; h: number }[]): SignRows {
  const S = SIGN_ROWS;
  let hs = areas.map((a) => Math.max(S.minRow, Math.min(S.maxRow, Math.round((S.width * a.h) / Math.max(1e-6, a.w)))));
  let W: number = S.width;
  const sum = hs.reduce((n, h) => n + h, 0);
  if (sum > S.maxH) { // shrink evenly: same shapes, fewer pixels
    const k = S.maxH / sum;
    W = Math.max(64, Math.floor(W * k));
    hs = hs.map((h) => Math.max(8, Math.floor(h * k)));
  }
  const rows: SignRows['rows'] = [];
  let y = 0;
  for (const h of hs) { rows.push({ y, h }); y += h; }
  return { W, H: Math.max(1, y), rows };
}

/** How far a row's pixel shape is from its board's (0 = letters true to shape). */
export function rowStretch(row: { h: number }, W: number, area: { w: number; h: number }): number {
  return Math.abs((W / row.h) / (area.w / area.h) - 1);
}

/**
 * W145: paint the rows: each row's text centred, sized to fill its row (shrunk to fit the width), on a weathered board
 * colour with a little grain, or (bg null) on nothing, for letters painted straight onto a board that is drawn already
 * (then `edge` gives them a thin dark outline).
 */
export function paintSignAtlas(ctx: CanvasRenderingContext2D, texts: readonly string[], lay: SignRows, look: { bg: string | null; ink: string; edge?: string } = { bg: '#b89366', ink: '#3a2412' }): void {
  const { W, H } = lay;
  ctx.clearRect(0, 0, W, H);
  if (look.bg) {
    ctx.fillStyle = look.bg;
    ctx.fillRect(0, 0, W, H);
  }
  texts.forEach((text, i) => {
    const { y: y0, h: rh } = lay.rows[i]!;
    if (look.bg) { // grain: a few darker streaks along the board
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = `rgba(90,62,34,${0.08 + 0.05 * ((k * 7 + i) % 3)})`;
        ctx.fillRect(0, y0 + rh * (0.09 + k * 0.14) + ((k * 13 + i * 5) % 5) * (rh / 64), W, Math.max(1, rh / 32));
      }
    }
    let fs = Math.round(rh * 0.62);
    const font = (n: number) => `700 ${n}px Georgia, "Source Serif 4", serif`;
    ctx.font = font(fs);
    while (ctx.measureText(text).width > W * 0.93 && fs > 8) ctx.font = font(--fs);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (look.edge) { // painted letters: a thin dark edge keeps them readable on any wood
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1, rh * 0.06);
      ctx.strokeStyle = look.edge;
      ctx.strokeText(text, W / 2, y0 + rh / 2 + rh / 32);
    }
    ctx.fillStyle = look.ink;
    ctx.fillText(text, W / 2, y0 + rh / 2 + rh / 32);
  });
}
