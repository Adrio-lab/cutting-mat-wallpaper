import type { Layer } from './layer';
import type { Layout } from './layout';
import type { Zone } from './zones';

export interface CaptionOptions { lines: string[] }

/** Caption box: 12x5 cells in the bottom-right corner. */
export function captionZone(l: Layout): Zone {
  const bottomY = l.top + l.rows * l.cell;
  return {
    id: 'caption',
    rect: { x: l.left + 37 * l.cell, y: bottomY - 5 * l.cell, w: 12 * l.cell, h: 5 * l.cell },
    inset: { l: 2, t: 2, r: 3, b: 3 },
  };
}

/** Fully justified text: every line spans the box, equal margin (1 cell) on all four sides. */
export function captionLayer(o: CaptionOptions): Layer {
  return {
    id: 'caption',
    zones: (l) => [captionZone(l)],
    render(ctx, l, t) {
      const z = captionZone(l).rect;
      const m = l.cell;
      const inner = z.w - 2 * m;
      ctx.letterSpacing = '0px';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = t.foreground;
      const widths = (font: number, words: string[]) => {
        ctx.font = `400 ${font}px Inter`;
        return words.map((w) => ctx.measureText(w).width);
      };
      const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
      // 1) find the font size at which the longest line fills the box
      ctx.font = '400 20px Inter';
      const space = ctx.measureText('x x').width - ctx.measureText('xx').width;
      const natural = o.lines.map((ln) => {
        const w = ln.split(' ');
        return sum(widths(20, w)) + (w.length - 1) * space;
      });
      const H = z.h - 2 * m;
      const n = Math.max(1, o.lines.length);
      ctx.font = '400 100px Inter';
      const capR = ctx.measureText('H').actualBoundingBoxAscent / 100;
      const byWidth = (20 * inner) / Math.max(1, ...natural);
      const byHeight = H / (capR + (n - 1) * 1.0);
      const size = Math.min(byWidth, byHeight);
      // justify only when the width decides the size; otherwise short lines would get huge gaps
      const justify = byWidth <= byHeight;
      ctx.font = `400 ${size}px Inter`;
      const cap = capR * size;
      const lead = n > 1 ? Math.min((H - cap) / (n - 1), 1.6 * size) : 0;
      const top = z.y + m + (H - (cap + (n - 1) * lead)) / 2;
      o.lines.forEach((ln, i) => {
        const words = ln.split(' ');
        const ww = widths(size, words);
        const gap = justify && words.length > 1 ? Math.max(0, (inner - sum(ww)) / (words.length - 1)) : space * (size / 20);
        let x = z.x + m;
        const y = Math.round(top + cap + i * lead);
        ctx.font = `400 ${size}px Inter`;
        words.forEach((w, j) => {
          ctx.fillText(w, x, y);
          x += ww[j] + gap;
        });
      });
    },
  };
}
