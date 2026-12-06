/** Screen formats and system profiles. Pure data plus small helpers: no UI here. */

export interface Resolution { w: number; h: number }

export interface Format {
  id: string;
  /** what the menu shows */
  name: string;
  /** what the vertical label says before " - <year>", e.g. "21 X 9 ASPECT RATIO" ('' = computed from the size) */
  ratio: string;
  sizes: Resolution[];
}

const ipad = (portrait: boolean): Resolution[] =>
  [[2360, 1640], [2388, 1668], [2752, 2064]].map(([a, b]) => (portrait ? { w: b, h: a } : { w: a, h: b }));

/** Phones are left out on purpose, for now. */
export const FORMATS: Format[] = [
  { id: '16:9', name: '16:9', ratio: '16 X 9 ASPECT RATIO', sizes: [{ w: 1920, h: 1080 }, { w: 2560, h: 1440 }, { w: 3840, h: 2160 }] },
  { id: '16:10', name: '16:10', ratio: '16 X 10 ASPECT RATIO', sizes: [{ w: 1920, h: 1200 }, { w: 2560, h: 1600 }, { w: 2880, h: 1800 }] },
  { id: '21:9', name: '21:9 ultrawide', ratio: '21 X 9 ASPECT RATIO', sizes: [{ w: 2560, h: 1080 }, { w: 3440, h: 1440 }] },
  { id: '32:9', name: '32:9 super ultrawide', ratio: '32 X 9 ASPECT RATIO', sizes: [{ w: 3840, h: 1080 }, { w: 5120, h: 1440 }] },
  { id: '3:2', name: '3:2', ratio: '3 X 2 ASPECT RATIO', sizes: [{ w: 2256, h: 1504 }, { w: 3000, h: 2000 }] },
  { id: 'ipad-landscape', name: 'iPad orizzontale', ratio: 'IPAD LANDSCAPE', sizes: ipad(false) },
  { id: 'ipad-portrait', name: 'iPad verticale', ratio: 'IPAD PORTRAIT', sizes: ipad(true) },
  { id: 'custom', name: 'Personalizzato', ratio: '', sizes: [] },
];

export const MIN_SIDE = 720;
export const MAX_SIDE = 7680;

/** Custom sizes: whole, even, within limits. */
export function evenSize(v: number): number {
  const n = Math.round(Number.isFinite(v) ? v : MIN_SIDE);
  const c = Math.min(MAX_SIDE, Math.max(MIN_SIDE, n));
  return c - (c % 2);
}

/** Custom phone sizes: whole and within limits, odd allowed (many phones have odd widths). */
export function wholeSize(v: number): number {
  const n = Math.round(Number.isFinite(v) ? v : MIN_SIDE);
  return Math.min(MAX_SIDE, Math.max(MIN_SIDE, n));
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** "W X H ASPECT RATIO" when the ratio is short and readable, otherwise the size in pixels. */
export function ratioLabel(w: number, h: number): string {
  const g = gcd(w, h);
  return w / g <= 32 && h / g <= 32 ? `${w / g} X ${h / g} ASPECT RATIO` : `${w} X ${h} PX`;
}

/** Space the system covers (menu bars, docks, taskbars), in pixels at the final size. */
export interface Reserve { id: string; top: number; bottom: number }

export interface Profile {
  id: string;
  name: string;
  /** fraction of the short side of the screen */
  top: number;
  bottom: number;
}

export const PROFILES: Profile[] = [
  { id: 'windows', name: 'Windows (barra sotto)', top: 0, bottom: 0.045 },
  { id: 'macos', name: 'macOS (barra sopra, dock sotto)', top: 0.035, bottom: 0.08 },
  { id: 'ipad', name: 'iPad (orologio sopra, dock sotto)', top: 0.035, bottom: 0.12 },
  { id: 'iphone', name: 'iPhone (orologio grande sopra, dock sotto)', top: 0.55, bottom: 0.25 },
  { id: 'android', name: 'Android (orologio sopra, dock sotto)', top: 0.55, bottom: 0.25 },
  { id: 'none', name: 'Nessuno', top: 0, bottom: 0 },
  { id: 'custom', name: 'Personalizzato', top: 0, bottom: 0 },
];

export function reserveFor(profileId: string, w: number, h: number, custom = { top: 0, bottom: 0 }): Reserve {
  const clamp = (v: number) => Math.round(Math.min(h / 3, Math.max(0, Number.isFinite(v) ? v : 0)));
  if (profileId === 'custom') return { id: 'custom', top: clamp(custom.top), bottom: clamp(custom.bottom) };
  const p = PROFILES.find((x) => x.id === profileId) ?? PROFILES[0];
  const short = Math.min(w, h);
  return { id: p.id, top: Math.ceil(p.top * short), bottom: Math.ceil(p.bottom * short) };
}
