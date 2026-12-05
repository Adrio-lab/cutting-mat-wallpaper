import { type Layer, scaleOf } from './layer';
import { drawBoo } from './logo';
import type { Layout } from './layout';
import type { Zone } from './zones';

export interface TitleOptions { lines: string[]; showLogo: boolean }

/** Title box: 15x5 cells, columns 17-32, rows 10-15. Text on the left, logo on the right. */
export function titleZone(l: Layout): Zone {
  const bottomY = l.top + l.rows * l.cell;
  return {
    id: 'title',
    rect: { x: l.left + 17 * l.cell, y: bottomY - 15 * l.cell, w: 15 * l.cell, h: 5 * l.cell },
    inset: { l: 2, t: 2, r: 2, b: 2 },
  };
}

export function titleLayer(o: TitleOptions): Layer {
  return {
    id: 'title',
    zones: (l) => [titleZone(l)],
    render(ctx, l, t) {
      const z = titleZone(l).rect;
      const s = scaleOf(l);
      const m = l.cell; // equal margin on every side: 1 cell
      const d = z.h - 2 * m;
      ctx.font = `400 ${92 * s}px Newsreader`;
      ctx.letterSpacing = `${-2 * s}px`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = t.foreground;
      const cap = ctx.measureText('H').actualBoundingBoxAscent;
      const n = o.lines.length;
      const lead = n > 1 ? (d - cap) / (n - 1) : 0;
      o.lines.forEach((line, i) => ctx.fillText(line, Math.round(z.x + m), Math.round(z.y + m + cap + i * lead)));
      if (o.showLogo) drawBoo(ctx, z.x + z.w - m - d, z.y + m, d, t);
    },
  };
}
