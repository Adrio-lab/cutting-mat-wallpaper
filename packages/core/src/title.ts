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
      const d = z.h - 2 * m; // height of the text block = logo size
      const n = Math.max(1, o.lines.length);
      ctx.letterSpacing = `${-2 * s}px`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = t.foreground;
      // measure at 100px, then pick the largest size that fits width and height
      ctx.font = '400 100px Newsreader';
      const capR = ctx.measureText('H').actualBoundingBoxAscent / 100;
      const w100 = Math.max(1, ...o.lines.map((ln) => ctx.measureText(ln).width));
      const avail = z.w - 2 * m - (o.showLogo ? d + m : 0);
      const f = Math.min(92 * s, (avail * 100) / w100, d / (capR + (n - 1) * 1.02));
      ctx.font = `400 ${f}px Newsreader`;
      const cap = capR * f;
      const lead = n > 1 ? Math.min((d - cap) / (n - 1), 1.15 * f) : 0;
      const top = z.y + m + (d - (cap + (n - 1) * lead)) / 2; // centred if the block is shorter
      o.lines.forEach((line, i) => ctx.fillText(line, Math.round(z.x + m), Math.round(top + cap + i * lead)));
      if (o.showLogo) drawBoo(ctx, z.x + z.w - m - d, z.y + m, d, t);
    },
  };
}
