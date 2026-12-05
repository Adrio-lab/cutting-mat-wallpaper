import { type Layer, scaleOf } from './layer';
import { drawBoo, drawMask, type LogoImage, type LogoSide, logoAspect } from './logo';
import type { Layout } from './layout';
import { cellsToPx, type Zone } from './zones';

export interface TitleOptions {
  lines: string[];
  /** where the logo goes inside the title box */
  logo: LogoSide;
  /** the user's logo (only its proportions matter here: the logo layer draws it) */
  image?: LogoImage;
}

/** Title box: 15x5 cells, centred (columns 17-32, rows 10-15 at 49x25). Text on the left, logo on the right. */
export function titleZone(l: Layout): Zone {
  return {
    id: 'title',
    rect: cellsToPx(l, l.boxes.title),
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
      const logoW = o.logo === 'none' ? 0 : Math.round(d * logoAspect(o.image));
      const avail = z.w - 2 * m - (logoW ? logoW + m : 0);
      const textX = z.x + m + (o.logo === 'left' ? logoW + m : 0);
      const f = Math.min(92 * s, (avail * 100) / w100, d / (capR + (n - 1) * 1.02));
      ctx.font = `400 ${f}px Newsreader`;
      const cap = capR * f;
      const lead = n > 1 ? Math.min((d - cap) / (n - 1), 1.15 * f) : 0;
      const top = z.y + m + (d - (cap + (n - 1) * lead)) / 2; // centred if the block is shorter
      o.lines.forEach((line, i) => ctx.fillText(line, Math.round(textX), Math.round(top + cap + i * lead)));
    },
  };
}

/** Where the logo sits in the title box: 1 cell from the edges, as tall as the text block. */
export function logoBox(l: Layout, side: LogoSide, image?: LogoImage): { x: number; y: number; w: number; h: number } | null {
  if (side === 'none') return null;
  const z = titleZone(l).rect;
  const m = l.cell;
  const h = z.h - 2 * m;
  const w = Math.round(h * logoAspect(image));
  return { x: side === 'left' ? z.x + m : z.x + z.w - m - w, y: z.y + m, w, h };
}

/** The logo is its own layer: Boo by default, or the user's logo recoloured with the foreground. */
export function logoLayer(o: { side: LogoSide; image?: LogoImage }): Layer {
  return {
    id: 'logo',
    render(ctx, l, t) {
      const b = logoBox(l, o.side, o.image);
      if (!b) return;
      if (o.image) drawMask(ctx, o.image, b.x, b.y, b.h, t);
      else drawBoo(ctx, b.x, b.y, b.h, t);
    },
  };
}
