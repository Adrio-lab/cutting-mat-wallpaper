import { type Layer, scaleOf } from './layer';
import { clipToMat } from './zones';

/** Angle lines and protractor arcs, all starting from the bottom-left corner. */
export const anglesLayer: Layer = {
  id: 'angles',
  render(ctx, l, t, zones) {
    const s = scaleOf(l);
    const ox = l.left;
    const oy = l.top + l.rows * l.cell;
    ctx.save();
    clipToMat(ctx, l, zones);
    ctx.strokeStyle = t.foreground;
    ctx.fillStyle = t.foreground;
    for (const a of [15, 30, 45, 60, 75]) {
      const r = (a * Math.PI) / 180;
      ctx.lineWidth = (a === 45 ? 2.4 : 1.6) * s;
      ctx.setLineDash(a === 45 ? [] : [8 * s, 8 * s]);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(r) * 5000, oy - Math.sin(r) * 5000);
      ctx.stroke();
    }
    ctx.lineWidth = 1.3 * s;
    ctx.setLineDash([9 * s, 9 * s]);
    for (const c of [3, 5, 8, 11, 17, 24]) {
      ctx.beginPath();
      ctx.arc(ox, oy, c * l.cell, -Math.PI / 2, 0);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.font = `400 ${14 * s}px Inter`;
    ctx.textAlign = 'left';
    ctx.letterSpacing = '0px';
    for (const a of [15, 30, 45, 60, 75]) {
      const r = (a * Math.PI) / 180;
      ctx.fillText(`${a}°`, ox + 270 * s * Math.cos(r) + 10 * s, oy - 270 * s * Math.sin(r) + 4 * s);
    }
    ctx.restore();
  },
};
