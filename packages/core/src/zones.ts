import type { CellRect, Layout } from './layout';

export interface Rect { x: number; y: number; w: number; h: number }

/** A zone is an area where nothing else may be drawn: no grid, no future stickers. */
export interface Zone {
  id: string;
  rect: Rect;
  /** how many pixels the grid cut-out stays away from each side, so the border lines survive */
  inset: { l: number; t: number; r: number; b: number };
}

export const gridRect = (l: Layout): Rect => ({
  x: l.left, y: l.top, w: l.cols * l.cell, h: l.rows * l.cell,
});

/** Converts a box measured in cells (row 0 at the bottom) to pixels. */
export const cellsToPx = (l: Layout, c: CellRect): Rect => ({
  x: l.left + c.col * l.cell,
  y: l.top + (l.rows - c.row - c.h) * l.cell,
  w: c.w * l.cell,
  h: c.h * l.cell,
});

/** Clips drawing to the grid area minus every zone. Edges sit on whole pixels, so nothing blurs. */
export function clipToMat(ctx: CanvasRenderingContext2D, l: Layout, zones: Zone[]): void {
  const g = gridRect(l);
  ctx.beginPath();
  ctx.rect(g.x, g.y, g.w, g.h);
  for (const z of zones) {
    const { x, y, w, h } = z.rect;
    const i = z.inset;
    ctx.rect(x + i.l, y + i.t, w - i.l - i.r, h - i.t - i.b);
  }
  ctx.clip('evenodd');
}
