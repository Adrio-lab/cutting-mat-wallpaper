/**
 * Turns a colour picture into a one-colour shape (a mask), before it is vectorised.
 * Background comes from transparency; the shape from brightness, with a threshold (Otsu by default).
 * Pure functions on RGBA pixels: they run in the browser and in the tests alike.
 */

export interface Pixels { data: Uint8ClampedArray | Uint8Array; width: number; height: number }

/** Pixels with less alpha than this are background, whatever their colour. */
export const ALPHA_CUT = 128;

const lum = (r: number, g: number, b: number) => Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);

/** Brightness histogram (0-255) of the visible pixels only. */
export function histogram(p: Pixels): number[] {
  const h = new Array<number>(256).fill(0);
  const d = p.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= ALPHA_CUT) h[lum(d[i], d[i + 1], d[i + 2])]++;
  return h;
}

/** Otsu's method: the threshold that best splits the histogram into two groups. Pixels below it are "dark". */
export function otsu(h: number[]): number {
  const total = h.reduce((a, b) => a + b, 0);
  if (!total) return 128;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * h[i];
  let sumB = 0;
  let wB = 0;
  let best = -1;
  let t = 128;
  for (let i = 0; i < 256; i++) {
    wB += h[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * h[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      t = i + 1;
    }
  }
  return t;
}

/** true where the pixel belongs to the shape. Default shape = dark pixels; invert = light pixels. */
export function buildMask(p: Pixels, threshold: number, invert: boolean): Uint8Array {
  const out = new Uint8Array(p.width * p.height);
  const d = p.data;
  for (let k = 0, i = 0; k < out.length; k++, i += 4) {
    if (d[i + 3] < ALPHA_CUT) continue;
    const dark = lum(d[i], d[i + 1], d[i + 2]) < threshold;
    out[k] = dark !== invert ? 1 : 0;
  }
  return out;
}

/**
 * A sensible first guess for "invert". With a transparent background, the shape is the larger group
 * of visible pixels (a yellow ball with black eyes → the ball). On an opaque picture, the background is
 * whatever touches the border most, and the shape is the other group.
 */
export function guessInvert(p: Pixels, threshold: number): boolean {
  const { width: w, height: h, data: d } = p;
  let transparent = 0;
  let dark = 0;
  let light = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < ALPHA_CUT) transparent++;
    else if (lum(d[i], d[i + 1], d[i + 2]) < threshold) dark++;
    else light++;
  }
  if (transparent > (w * h) / 10) return light > dark;
  let edgeDark = 0;
  let edge = 0;
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) {
    const i = (y * w + x) * 4;
    edge++;
    if (lum(d[i], d[i + 1], d[i + 2]) < threshold) edgeDark++;
  }
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) {
    const i = (y * w + x) * 4;
    edge++;
    if (lum(d[i], d[i + 1], d[i + 2]) < threshold) edgeDark++;
  }
  // border mostly dark → background is dark → the shape is light
  return edgeDark > edge / 2;
}

/** Mask as an opaque black-on-white RGBA picture, the input the vectoriser expects. */
export function maskToRgba(mask: Uint8Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(mask.length * 4);
  for (let k = 0; k < mask.length; k++) {
    const v = mask[k] ? 0 : 255;
    out[k * 4] = v;
    out[k * 4 + 1] = v;
    out[k * 4 + 2] = v;
    out[k * 4 + 3] = 255;
  }
  return out;
}

/** Cuts the empty space around the shape (keeping `pad` pixels), so the logo fills its box. */
export function cropMask(mask: Uint8Array, width: number, height: number, pad = 1): { mask: Uint8Array; width: number; height: number } {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!mask[y * width + x]) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 < 0) return { mask, width, height };
  const w = x1 - x0 + 1 + 2 * pad;
  const h = y1 - y0 + 1 + 2 * pad;
  const out = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    out[(y - y0 + pad) * w + (x - x0 + pad)] = mask[y * width + x];
  }
  return { mask: out, width: w, height: h };
}
