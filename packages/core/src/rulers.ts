import { type Layer, scaleOf } from './layer';

export interface RulersOptions { unit: 'cm' | 'in' }

/** Numbers outside the frame and ticks under it. The unit is written in the top-left corner. */
export const rulersLayer = (o: RulersOptions): Layer => ({
  id: 'rulers',
  render(ctx, l, t) {
    const s = scaleOf(l);
    const { left, top, cell, cols, rows } = l;
    const w = cols * cell;
    const bottomY = top + rows * cell;
    ctx.fillStyle = t.foreground;
    ctx.font = `500 ${14 * s}px Inter`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.letterSpacing = '0px';
    const tickW = cell >= 60 ? 2 : 1;
    for (let i = 0; i <= cols; i++) {
      const x = left + i * cell;
      const major = i > 0 && i < cols && (i - l.majorCol) % 5 === 0;
      ctx.fillText(String(i), x, top - 26 * s);
      ctx.fillText(String(i), x, bottomY + 62 * s);
      const len = Math.round((major ? 20 : 10) * s);
      ctx.fillRect(x - Math.floor(tickW / 2), Math.round(bottomY + 14 * s), tickW, len);
    }
    ctx.font = `500 ${11 * s}px Inter`;
    ctx.fillText(o.unit, left - 28 * s, top - 26 * s);
    ctx.font = `500 ${14 * s}px Inter`;
    for (let j = 0; j <= rows; j++) {
      const y = bottomY - j * cell + 5 * s;
      ctx.fillText(String(j), left - 28 * s, y);
      ctx.fillText(String(j), left + w + 28 * s, y);
    }
  },
});
