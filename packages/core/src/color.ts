export type Rgb = [number, number, number];
export type ContrastLevel = 'graphic' | 'AA' | 'AAA';

/** Minimum contrast ratio for each level (WCAG: 3:1 graphics/large text, 4.5:1 text, 7:1 enhanced). */
export const LEVEL_RATIO: Record<ContrastLevel, number> = { graphic: 3, AA: 4.5, AAA: 7 };

export function parseHex(hex: string): Rgb | null {
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

export const toHex = (rgb: Rgb): string =>
  '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (x: number) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

export const luminance = (c: Rgb): number => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);

export function contrast(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function toOklch(c: Rgb): [number, number, number] {
  const [r, g, b] = c.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(a, bb), Math.atan2(bb, a)];
}

/** OKLCH → sRGB; if the colour falls outside sRGB, chroma is reduced until it fits. */
function fromOklch(L: number, C: number, h: number): Rgb {
  for (let i = 0; i < 40; i++) {
    const a = C * Math.cos(h);
    const b = C * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (rgb.every((v) => v >= -0.0005 && v <= 1.0005))
      return rgb.map(gam).map((v) => Math.min(255, Math.max(0, v))) as Rgb;
    C *= 0.85;
  }
  const v = Math.min(255, Math.max(0, gam(L)));
  return [v, v, v];
}

export interface Pick {
  color: string;
  ratio: number;
  /** highest level actually reached */
  reached: ContrastLevel | 'none';
  /** false when no colour can reach the requested level on this background */
  reachable: boolean;
}

const reachedLevel = (r: number): Pick['reached'] =>
  r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'graphic' : 'none';

/**
 * Secondary colour: same hue as the background, low chroma, lightness moved away
 * from the background just enough to reach the requested contrast.
 * A light tint is preferred; a dark one is used only when light cannot reach the target.
 */
export function pickForeground(bgHex: string, level: ContrastLevel): Pick {
  const bg = parseHex(bgHex) ?? [0, 0, 0];
  const target = LEVEL_RATIO[level];
  const [L0, C0, h0] = toOklch(bg);
  const chroma = Math.min(C0 * 0.35, 0.08);
  const make = (L: number) => fromOklch(L, chroma, h0).map(Math.round) as Rgb;
  const ok = (L: number) => contrast(make(L), bg) >= target;

  const search = (towards: 0 | 1): Rgb | null => {
    if (!ok(towards)) return null;
    let lo = L0;
    let hi: number = towards;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (ok(mid)) hi = mid; else lo = mid;
    }
    return make(hi);
  };

  const found = search(1) ?? search(0);
  if (found) {
    const ratio = contrast(found, bg);
    return { color: toHex(found), ratio, reached: reachedLevel(ratio), reachable: true };
  }
  const white: Rgb = [255, 255, 255];
  const black: Rgb = [0, 0, 0];
  const best = contrast(white, bg) >= contrast(black, bg) ? white : black;
  const ratio = contrast(best, bg);
  return { color: toHex(best), ratio, reached: reachedLevel(ratio), reachable: false };
}
