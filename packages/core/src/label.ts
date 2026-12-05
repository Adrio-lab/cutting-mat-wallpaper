import { type Layer, scaleOf } from './layer';
import type { Layout } from './layout';
import type { Zone } from './zones';

export interface LabelOptions { lines: string[] }

/** Label box: 2x10 cells, top-left corner, text runs vertically. */
export function labelZone(l: Layout): Zone {
  return {
    id: 'label',
    rect: { x: l.left, y: l.top, w: 2 * l.cell, h: 10 * l.cell },
    inset: { l: 3, t: 3, r: 2, b: 2 },
  };
}

export function labelLayer(o: LabelOptions): Layer {
  return {
    id: 'label',
    zones: (l) => [labelZone(l)],
    render(ctx, l, t) {
      const z = labelZone(l).rect;
      const s = scaleOf(l);
      const gap = 22 * s;
      const block = gap * (o.lines.length - 1) + 12.4 * s; // ink width of the whole block
      const m = (z.w - block) / 2; // same margin left, right and top
      ctx.save();
      ctx.fillStyle = t.foreground;
      ctx.font = `400 ${17 * s}px Inter`;
      ctx.letterSpacing = `${1 * s}px`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.translate(Math.round(z.x + m + gap * (o.lines.length - 1)), Math.round(z.y + m));
      ctx.rotate(Math.PI / 2);
      o.lines.forEach((ln, i) => ctx.fillText(ln, 0, i * gap));
      ctx.restore();
    },
  };
}
