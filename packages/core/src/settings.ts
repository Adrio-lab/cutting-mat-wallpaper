import { type ContrastLevel, contrast, type Pick, parseHex, pickForeground, toHex } from './color';
import type { Content } from './defaults';
import { deviceOf, PHONES } from './devices';
import { evenSize, FORMATS, wholeSize, type Reserve, ratioLabel, reserveFor } from './screens';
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
  /** kept for old saves: false means no logo */
  showLogo: boolean;
  unit: Unit;
  /** screen format id (see FORMATS) and, for the presets, the resolution as "WxH" */
  format: string;
  resolution: string;
  customWidth: number;
  customHeight: number;
  /** no longer chosen by hand: the device decides (kept so old saves still load) */
  profile: string;
  reserveTop: number;
  reserveBottom: number;
  /** logo position in the title box */
  logoSide: 'right' | 'left';
  /** 'boo' = default logo; 'custom' = the logo saved in this browser */
  logo: 'boo' | 'custom';
  /** the device chosen first: mac, windows, ipad, iphone. `format` is then a model or ratio of that device */
  device: string;
  /** iPad only */
  orientation: 'landscape' | 'portrait';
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
  format: '16:9',
  resolution: '2560x1440',
  customWidth: 2560,
  customHeight: 1440,
  profile: 'windows',
  reserveTop: 0,
  reserveBottom: 0,
  logoSide: 'right',
  logo: 'boo',
  device: 'windows',
  orientation: 'landscape',
};

export interface Screen { width: number; height: number; reserve: Reserve; ratio: string }

/** Turns the saved choices into a valid size; unknown formats or sizes fall back to the first preset. */
export function resolveScreen(s: Settings): Screen {
  const device = deviceOf(s.device);
  let width: number;
  let height: number;
  let label = '';
  if (s.format === 'custom') {
    const phone = PHONES.includes(device.id);
    const size = phone ? wholeSize : evenSize;
    width = size(s.customWidth);
    height = size(s.customHeight);
    if (phone) label = device.id.toUpperCase(); // a phone's ratio ("9 X 19.5") says little
  } else {
    const option = device.options.find((o) => o.id === s.format) ?? device.options[0];
    const size = option.sizes.find((z) => `${z.w}x${z.h}` === s.resolution) ?? option.sizes[0];
    width = size.w;
    height = size.h;
    label = option.label;
  }
  // a custom size is taken as typed: no turning
  if (device.rotatable && s.format !== 'custom' && (s.orientation === 'portrait') !== height > width) [width, height] = [height, width];
  const reserve = reserveFor(device.profile, width, height);
  // a known monitor size gets its usual name ("21 X 9"), not the exact fraction ("43 X 18")
  const known = FORMATS.find((f) => !f.id.startsWith('ipad') && f.sizes.some((z) => z.w === width && z.h === height));
  return { width, height, reserve, ratio: label || known?.ratio || ratioLabel(width, height) };
}

export interface Resolved { theme: Theme; content: Content; pick: Pick; screen: Screen }

export function resolveSettings(s: Settings, year = new Date().getFullYear()): Resolved {
  const background = toHex(parseHex(s.background) ?? parseHex(DEFAULT_SETTINGS.background)!);
  const manual = parseHex(s.foreground);
  let pick = pickForeground(background, s.level);
  if (manual) {
    const ratio = contrast(manual, parseHex(background)!);
    const reached = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'graphic' : 'none';
    pick = { color: toHex(manual), ratio, reached, reachable: pick.reachable };
  }
  const screen = resolveScreen(s);
  const title = s.title.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3);
  return {
    theme: { background, foreground: pick.color },
    pick,
    screen,
    content: {
      title: title.length ? title : [' '],
      caption: splitLines(s.caption, 5),
      label: [s.labelTitle.trim().toUpperCase(), `${screen.ratio} - ${year}`],
      logo: !s.showLogo ? 'none' : s.logoSide === 'left' ? 'left' : 'right',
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
