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

export type LogoSide = 'right' | 'left' | 'none';

/** A logo given by the user: any image whose alpha is the shape (it is recoloured with the foreground). */
export interface LogoImage {
  source: CanvasImageSource;
  /** width / height */
  aspect: number;
}

/** Widest a logo may be, in multiples of its height, so the title always keeps room for text. */
export const MAX_LOGO_ASPECT = 2.5;

export const logoAspect = (logo?: LogoImage): number =>
  logo ? Math.min(MAX_LOGO_ASPECT, Math.max(0.2, logo.aspect)) : 1;

/** Size in pixels at which a logo is drawn in a box `h` pixels tall (fitted, proportions kept). */
export function maskSize(aspect: number, h: number): { boxW: number; boxH: number; w: number; h: number } {
  const boxW = Math.round(h * Math.min(MAX_LOGO_ASPECT, Math.max(0.2, aspect)));
  const boxH = Math.round(h);
  const k = Math.min(boxW / aspect, boxH);
  return { boxW, boxH, w: Math.max(1, Math.round(k * aspect)), h: Math.max(1, Math.round(k)) };
}

/** Draws the image as a single-colour shape: its alpha, filled with the foreground. */
export function drawMask(ctx: CanvasRenderingContext2D, img: LogoImage, x: number, y: number, h: number, t: Theme): void {
  const { boxW, boxH, w, h: hh } = maskSize(img.aspect, h);
  const tmp = new OffscreenCanvas(w, hh);
  const c = tmp.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(img.source, 0, 0, w, hh);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = t.foreground;
  c.fillRect(0, 0, w, hh);
  ctx.drawImage(tmp, Math.round(x + (boxW - w) / 2), Math.round(y + (boxH - hh) / 2));
}
