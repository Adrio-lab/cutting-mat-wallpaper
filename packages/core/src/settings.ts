import { type ContrastLevel, contrast, type Pick, parseHex, pickForeground, toHex } from './color';
import type { Content } from './defaults';
import { splitLines } from './text';
import type { Theme } from './theme';

export type Unit = 'cm' | 'in';

/**
 * Everything the user can change. Saved as JSON in the browser.
 * Rule for the future: only ever ADD fields, always with a default here.
 */
export interface Settings {
  background: string;
  level: ContrastLevel;
  /** '' = automatic (from background and level); a hex colour = chosen by hand */
  foreground: string;
  title: string;
  caption: string;
  labelTitle: string;
  showLogo: boolean;
  unit: Unit;
}

export const DEFAULT_SETTINGS: Settings = {
  background: '#C9540F',
  level: 'graphic',
  foreground: '',
  title: 'It’s time\nto show up.',
  caption:
    'Don’t wait until you feel ready.\nStart before the plan is perfect,\nshow up when it’s inconvenient,\nand let momentum do the rest.\nProgress beats polish, every time.',
  labelTitle: 'Cutting mat wallpaper pack V2',
  showLogo: true,
  unit: 'cm',
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export interface Resolved { theme: Theme; content: Content; pick: Pick }

export function resolveSettings(s: Settings, width: number, height: number, year = new Date().getFullYear()): Resolved {
  const background = toHex(parseHex(s.background) ?? parseHex(DEFAULT_SETTINGS.background)!);
  const manual = parseHex(s.foreground);
  let pick = pickForeground(background, s.level);
  if (manual) {
    const ratio = contrast(manual, parseHex(background)!);
    const reached = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'graphic' : 'none';
    pick = { color: toHex(manual), ratio, reached, reachable: pick.reachable };
  }
  const g = gcd(width, height);
  const title = s.title.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3);
  return {
    theme: { background, foreground: pick.color },
    pick,
    content: {
      title: title.length ? title : [' '],
      caption: splitLines(s.caption, 5),
      label: [s.labelTitle.trim().toUpperCase(), `${width / g} X ${height / g} ASPECT RATIO - ${year}`],
      showLogo: s.showLogo,
      unit: s.unit,
    },
  };
}

/** Merges saved data over the defaults, so old saves keep working when new fields appear. */
export function loadSettings(raw: unknown): Settings {
  const base: Settings = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    for (const k of Object.keys(base) as (keyof Settings)[]) {
      const v = (raw as Record<string, unknown>)[k];
      if (typeof v === typeof base[k]) (base as unknown as Record<string, unknown>)[k] = v;
    }
  }
  return base;
}
