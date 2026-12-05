import type { Theme } from './theme';

/** Boo: ball in the foreground colour, two eyes cut out in the background colour. */
export function drawBoo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: Theme): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 692, size / 692);
  ctx.fillStyle = t.foreground;
  ctx.beginPath();
  ctx.arc(346, 346, 346, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = t.background;
  ctx.beginPath();
  ctx.ellipse(421, 281, 48, 73, (13 * Math.PI) / 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(583, 325, 43, 72.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
